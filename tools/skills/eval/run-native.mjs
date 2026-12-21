#!/usr/bin/env node
// Native routing evaluation: does Claude Code itself load an eh-* skill for a task?
// Usage:
//   CLAUDE_BIN=<path to claude(.exe)> node tools/skills/eval/run-native.mjs <cases.json> <label>
//     [--ids T01,T05] [--concurrency 3] [--max-turns 3] [--model <alias>] [--explicit]
//
// Each case runs in a fresh, non-persistent, print-mode session started in the repository root, with
// only read-only tools allowed (Skill, Read, Grep, Glob). Everything else is denied by the print-mode
// default (no permission prompts) and by --disallowedTools. The task text is sent verbatim; expected
// skills are never named. --explicit prefixes "/<first required skill>" as a positive control.
// Observations come ONLY from tool_use blocks named "Skill" in the stream-json output.
// Outputs (tools/skills/eval/results/native-<label>/):
//   observed.json  {caseId: [skill names loaded]}      ← feed to score-routing.mjs
//   trials.jsonl   one sanitized line per case: id, exit code, duration, skills, tools used, model,
//                  claude version, error text (no assistant prose, no file contents)
// Exit: 0 when every case produced a parseable stream, 1 otherwise. It does not score.
import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(here, '..', '..', '..')
const argv = process.argv.slice(2)
const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : dflt }
const [casesArg, label] = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && !['--explicit'].includes(argv[i - 1])))
const BIN = process.env.CLAUDE_BIN
if (!casesArg || !label || !BIN) { console.error('usage: CLAUDE_BIN=… run-native.mjs <cases.json> <label> [--ids …] [--concurrency n] [--max-turns n] [--model m] [--explicit]'); process.exit(2) }
let cases = JSON.parse(readFileSync(resolve(casesArg), 'utf8'))
const ids = opt('--ids')
if (ids) { const want = new Set(ids.split(',')); cases = cases.filter((c) => want.has(c.id)) }
const explicit = argv.includes("--explicit")
const appendFile = opt("--append-system-prompt-file")
const conc = Number(opt('--concurrency', 3))
const maxTurns = String(opt('--max-turns', 3))
const model = opt('--model')
const outDir = resolve(here, 'results', `native-${label}`)
mkdirSync(outDir, { recursive: true })
const trialsPath = resolve(outDir, 'trials.jsonl')
writeFileSync(trialsPath, '')
const version = spawnSync(BIN, ['--version'], { encoding: 'utf8' }).stdout.trim()

function runCase(c) {
  return new Promise((done) => {
    const prompt = explicit && c.require?.length ? `/${c.require[0]} ${c.task}` : c.task
    const args = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
      '--max-turns', maxTurns, '--allowedTools', 'Skill,Read,Grep,Glob',
      '--disallowedTools', 'Edit,Write,NotebookEdit,Bash,PowerShell,Agent,WebFetch,WebSearch']
    if (model) args.push('--model', model)
    if (appendFile) args.push('--append-system-prompt', readFileSync(resolve(appendFile), 'utf8'))
    const started = Date.now()
    const child = spawn(BIN, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    let buf = '', errText = ''
    const skills = [], tools = [], skillReads = []
    let usedModel = null, parsed = 0, resultEv = null
    const onLine = (line) => {
      if (!line.trim()) return
      let ev
      try { ev = JSON.parse(line); parsed++ } catch { return }
      if (ev.type === 'system' && ev.model) usedModel = ev.model
      if (ev.type === 'result') resultEv = { subtype: ev.subtype, isError: !!ev.is_error, text: String(ev.result ?? '').slice(0, 160) }
      const content = ev.message?.content
      if (ev.type === 'assistant' && Array.isArray(content)) {
        for (const b of content) if (b.type === 'tool_use') {
          tools.push(b.name)
          if (b.name === 'Skill') skills.push(String(b.input?.skill ?? b.input?.command ?? b.input?.name ?? '').replace(/^\//, '').trim())
          // Weaker, separate signal: a Read of a file inside a skill folder. An explicit /skill prompt is expanded
          // before the stream starts, so its only visible trace is the model following the skill's links.
          const fp = String(b.input?.file_path ?? '')
          const m = fp.match(/[\\/]\.claude[\\/]skills[\\/]([\w.-]+)[\\/]/)
          if (b.name === 'Read' && m) skillReads.push(m[1])
        }
      }
      // A loaded skill's body arrives as a user message "Base directory for this skill: …/.claude/skills/<name>".
      // This catches loads that do not surface as a Skill tool_use (e.g. some slash-command paths).
      if (ev.type === 'user' && Array.isArray(content)) {
        for (const b of content) {
          const text = typeof b.text === 'string' ? b.text : typeof b.content === 'string' ? b.content : ''
          for (const m of text.matchAll(/Base directory for this skill:\s*\S*?[\\/]\.claude[\\/]skills[\\/]([\w.-]+)/g)) skills.push(m[1])
          for (const m of text.matchAll(/^Launching skill:\s*([\w.:-]+)/gm)) skills.push(m[1])
        }
      }
    }
    child.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, i)); buf = buf.slice(i + 1) } })
    child.stderr.on('data', (d) => { errText += d })
    const timer = setTimeout(() => child.kill(), 240_000)
    child.on('close', (code) => {
      clearTimeout(timer); onLine(buf)
      const rec = { id: c.id, exit: code, ms: Date.now() - started, skills: [...new Set(skills.filter(Boolean))], skillReads: [...new Set(skillReads)], tools, model: usedModel, client: version, explicit, parsedEvents: parsed, error: code ? errText.slice(-300) : undefined, result: resultEv }
      appendFileSync(trialsPath, JSON.stringify(rec) + '\n')
      console.log(`${c.id} exit=${code} skills=[${rec.skills}] tools=${tools.length}`)
      done(rec)
    })
  })
}

const results = []
let next = 0
await Promise.all(Array.from({ length: conc }, async () => { while (next < cases.length) results.push(await runCase(cases[next++])) }))
const observed = {}
for (const r of results.sort((a, b) => a.id.localeCompare(b.id))) if (r.parsedEvents > 0 && !(r.result?.isError && r.tools.length === 0)) observed[r.id] = r.skills
writeFileSync(resolve(outDir, 'observed.json'), JSON.stringify(observed, null, 2) + '\n')
const bad = results.filter((r) => r.parsedEvents === 0 || (r.result?.isError && r.tools.length === 0))
console.log(`done: ${results.length} cases, ${bad.length} without a usable session (API error or no stream; recorded as NOT_RUN) → ${outDir}`)
process.exitCode = bad.length ? 1 : 0
