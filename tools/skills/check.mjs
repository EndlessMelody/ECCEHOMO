#!/usr/bin/env node
// Structural checker for the eh-* skill library. Read-only, dependency-free.
// Usage: node tools/skills/check.mjs [--run-script-tests] [--json]
// Checks: folder/name match, frontmatter keys and YAML shape, description length, required SKILL.md
// sections, relative links in skill and docs/skills Markdown, routing.json ↔ folders, path globs that
// match nothing, mandatory-handoff cycles, shared-artifact single ownership, sources.json integrity,
// frozen kit hashes, user-level name shadowing, and (optionally) each skill script's node --test suite.
// Exit: 0 when no ERROR, 1 when any ERROR. WARN never fails the run.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { join, dirname, resolve, relative } from 'node:path'
import { homedir } from 'node:os'
import { ROOT, globToRegex } from './route.mjs'

const args = new Set(process.argv.slice(2))
const findings = []
const err = (where, msg) => findings.push({ level: 'ERROR', where, msg })
const warn = (where, msg) => findings.push({ level: 'WARN', where, msg })
const rel = (p) => relative(ROOT, p).replace(/\\/g, '/')

const SKILLS_DIR = join(ROOT, '.claude/skills')
const ALLOWED_KEYS = new Set(['name', 'description', 'paths', 'when_to_use'])
const REQUIRED_SECTIONS = ['## When to use', '## Do not use', '## Procedure', '## Verification', '## Related skills', '## References']
const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report', 'design-preview'])

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(e.name)) continue
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

/** Minimal frontmatter parser for the subset we allow: scalar, folded/literal block, string list. */
export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)
  if (!m) return { error: 'missing frontmatter' }
  const lines = m[1].split(/\r?\n/)
  const data = {}
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim() || line.trim().startsWith('#')) continue
    const kv = line.match(/^([A-Za-z_][\w-]*):(?:\s+(.*))?$/)
    if (!kv) return { error: `cannot parse line ${i + 1}: ${line}` }
    const [, key, raw = ''] = kv
    if (/^[>|][-+]?$/.test(raw.trim())) {
      const block = []
      while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || !lines[i + 1].trim())) block.push(lines[++i].trim())
      data[key] = raw.trim().startsWith('>') ? block.filter(Boolean).join(' ') : block.join('\n')
    } else if (raw.trim() === '') {
      const list = []
      while (i + 1 < lines.length && /^\s+-\s+/.test(lines[i + 1])) list.push(lines[++i].replace(/^\s+-\s+/, '').replace(/^["']|["']$/g, ''))
      data[key] = list
    } else {
      if (/^[^"'].*:\s/.test(raw)) return { error: `unquoted ": " in value of ${key}` }
      data[key] = raw.replace(/^["']|["']$/g, '')
    }
  }
  return { data, body: text.slice(m[0].length) }
}

function checkLinks(file) {
  const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '')
  for (const m of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = m[1]
    if (/^(https?:|mailto:|#)/.test(target)) continue
    const path = decodeURIComponent(target.split('#')[0])
    if (!path) continue
    if (!existsSync(resolve(dirname(file), path))) err(rel(file), `dead link → ${target}`)
  }
}

// 1. Skills
const folders = existsSync(SKILLS_DIR) ? readdirSync(SKILLS_DIR).filter((d) => statSync(join(SKILLS_DIR, d)).isDirectory()) : []
const ehFolders = folders.filter((d) => d.startsWith('eh-'))
if (!ehFolders.length) err('.claude/skills', 'no eh-* skills found')
const userSkills = existsSync(join(homedir(), '.claude/skills')) ? readdirSync(join(homedir(), '.claude/skills')) : []
for (const d of ehFolders) {
  const dir = join(SKILLS_DIR, d)
  const file = join(dir, 'SKILL.md')
  if (!existsSync(file)) { err(rel(dir), 'missing SKILL.md'); continue }
  const fm = parseFrontmatter(readFileSync(file, 'utf8'))
  if (fm.error) { err(rel(file), fm.error); continue }
  const { data, body } = fm
  if (data.name !== d) err(rel(file), `name "${data.name}" does not match folder "${d}"`)
  for (const k of Object.keys(data)) if (!ALLOWED_KEYS.has(k)) err(rel(file), `frontmatter key "${k}" not allowed (D-S02)`)
  const desc = [data.description ?? '', data.when_to_use ?? ''].join(' ').trim()
  if (!desc) err(rel(file), 'empty description')
  else if (desc.length > 1536) err(rel(file), `description+when_to_use ${desc.length} chars > 1536 listing limit`)
  else if (desc.length > 900) warn(rel(file), `description ${desc.length} chars > 900 house budget`)
  if (data.description && !/\bnot for\b/i.test(data.description)) warn(rel(file), 'description has no "Not for" exclusion')
  if (data.paths && !Array.isArray(data.paths)) err(rel(file), 'paths must be a list')
  for (const s of REQUIRED_SECTIONS) if (!body.includes(s)) err(rel(file), `missing section "${s}"`)
  const lines = body.split('\n').length
  if (lines > 500) err(rel(file), `${lines} body lines > 500 (Claude Code guidance)`)
  else if (lines > 200) warn(rel(file), `${lines} body lines; consider moving detail to references`)
  if (userSkills.includes(d)) err(rel(file), `user-level skill "${d}" would shadow this project skill`)
  for (const sub of ['references', 'assets']) if (!existsSync(join(dir, sub))) err(rel(dir), `missing ${sub}/`)
  for (const f of walk(dir)) if (f.endsWith('.md')) checkLinks(f)
  const scriptsDir = join(dir, 'scripts')
  if (existsSync(scriptsDir)) {
    for (const f of readdirSync(scriptsDir).filter((x) => x.endsWith('.mjs') && !x.endsWith('.test.mjs'))) {
      const test = join(scriptsDir, f.replace(/\.mjs$/, '.test.mjs'))
      if (!existsSync(test)) err(rel(join(scriptsDir, f)), 'script without a .test.mjs')
      else if (args.has('--run-script-tests')) {
        const r = spawnSync(process.execPath, ['--test', test], { encoding: 'utf8', cwd: ROOT })
        if (r.status !== 0) err(rel(test), `node --test failed:\n${(r.stdout + r.stderr).slice(-800)}`)
      }
    }
  }
}

// 2. Routing
const repoFiles = walk(ROOT).map(rel)
let routing
try { routing = JSON.parse(readFileSync(join(ROOT, 'docs/skills/routing.json'), 'utf8')) } catch (e) { err('docs/skills/routing.json', e.message) }
if (routing) {
  const ids = routing.skills.map((s) => s.id)
  if (new Set(ids).size !== ids.length) err('routing.json', 'duplicate skill ids')
  for (const id of ids) if (!ehFolders.includes(id)) err('routing.json', `skill ${id} has no folder`)
  for (const d of ehFolders) if (!ids.includes(d)) err('routing.json', `folder ${d} has no routing entry`)
  const future = new Set(routing.futurePaths ?? ['server/**'])
  for (const s of routing.skills) {
    for (const g of [...(s.paths?.primary ?? []), ...(s.paths?.support ?? [])]) {
      if (future.has(g)) continue
      const re = globToRegex(g)
      if (!repoFiles.some((f) => re.test(f))) warn('routing.json', `${s.id}: glob ${g} matches no file`)
    }
  }
  for (const r of routing.coSelect ?? []) for (const k of [r.if, r.add]) if (!ids.includes(k)) err('routing.json', `coSelect names unknown skill ${k}`)
  // Mandatory handoffs must be acyclic.
  const edges = routing.mandatoryHandoffs ?? []
  const adj = new Map(ids.map((i) => [i, []]))
  for (const [a, b] of edges) { if (!adj.has(a) || !adj.has(b)) err('routing.json', `handoff ${a}→${b} unknown`); else adj.get(a).push(b) }
  const state = new Map()
  const visit = (n, stack) => {
    if (state.get(n) === 1) { err('routing.json', `mandatory handoff cycle: ${[...stack, n].join(' → ')}`); return }
    if (state.get(n) === 2) return
    state.set(n, 1); for (const m of adj.get(n) ?? []) visit(m, [...stack, n]); state.set(n, 2)
  }
  for (const i of ids) visit(i, [])
}

// 3. Shared artifacts: exactly one owner each, owner exists, file exists.
const artPath = join(ROOT, 'docs/skills/artifacts.json')
if (!existsSync(artPath)) err('docs/skills/artifacts.json', 'missing')
else {
  const arts = JSON.parse(readFileSync(artPath, 'utf8'))
  const seen = new Set()
  for (const a of arts) {
    if (seen.has(a.id)) err('artifacts.json', `duplicate artifact ${a.id}`)
    seen.add(a.id)
    if (typeof a.owner !== 'string' || !ehFolders.includes(a.owner)) err('artifacts.json', `${a.id}: owner must be one existing skill`)
    for (const c of a.consumers ?? []) if (!ehFolders.includes(c)) err('artifacts.json', `${a.id}: unknown consumer ${c}`)
    for (const p of [a.starter, a.example]) if (p && !existsSync(join(ROOT, p))) err('artifacts.json', `${a.id}: missing file ${p}`)
  }
}

// 4. Sources
const srcPath = join(ROOT, 'docs/skills/sources.json')
if (!existsSync(srcPath)) err('docs/skills/sources.json', 'missing')
else {
  const src = JSON.parse(readFileSync(srcPath, 'utf8'))
  const all = [...(src.checked ?? []), ...(src.pending ?? []), ...(src.failed ?? [])]
  const sids = new Set()
  for (const s of all) {
    if (!s.id) { err('sources.json', 'source without id'); continue }
    if (sids.has(s.id)) err('sources.json', `duplicate source id ${s.id}`)
    sids.add(s.id)
    if (!s.title) err('sources.json', `${s.id}: needs a title`)
    if ((s.status ?? 'pending') === 'checked' && !(s.url || s.localPath)) err('sources.json', `${s.id}: checked source needs url or localPath`)
    for (const k of s.skills ?? []) if (!ehFolders.includes(k)) warn('sources.json', `${s.id}: unknown skill ${k}`)
  }
  for (const s of src.checked ?? []) if (!s.accessed) err('sources.json', `${s.id}: checked source without access date`)
  for (const d of ehFolders) if (!(src.checked ?? []).some((s) => (s.skills ?? []).includes(d))) warn('sources.json', `${d}: no checked source`)
}

// 5. Frozen kit files and docs links
const manifest = JSON.parse(readFileSync(join(ROOT, 'docs/skills/manifest.json'), 'utf8'))
for (const [p, h] of Object.entries(manifest.kit?.frozen ?? {})) {
  const f = join(ROOT, p)
  if (!existsSync(f)) { err(p, 'frozen kit file missing'); continue }
  const got = createHash('sha256').update(readFileSync(f)).digest('hex')
  if (got !== h) err(p, `frozen file changed (sha256 ${got})`)
}
for (const f of walk(join(ROOT, 'docs/skills'))) if (f.endsWith('.md') && !/master-prompt-kit|topics-kit/.test(f)) checkLinks(f)

const errors = findings.filter((f) => f.level === 'ERROR')
if (args.has('--json')) console.log(JSON.stringify({ skills: ehFolders.length, errors: errors.length, warnings: findings.length - errors.length, findings }, null, 2))
else {
  for (const f of findings) console.log(`${f.level.padEnd(5)} ${f.where}: ${f.msg}`)
  console.log(`checked ${ehFolders.length} skills: ${errors.length} error(s), ${findings.length - errors.length} warning(s)`)
}
process.exitCode = errors.length ? 1 : 0
