#!/usr/bin/env node
// ECCEHOMO skill router: deterministic, dependency-free, read-only.
//
// Usage:
//   node tools/skills/route.mjs "intent text" [--paths a.ts,b.css] [--json|--explain]
//   node tools/skills/route.mjs --cases <cases.json> --out <observed.json> [--details <details.json>]
//
// Inputs : free-text intent (Vietnamese with or without diacritics, or English) and optional
//          repo-relative file paths the task will touch. Rules come from docs/skills/routing.json.
// Output : selected skills (primary first), supporting skills, matched evidence, collisions and
//          fallback advice. --json prints machine output; --explain prints a readable trace.
// Exit   : 0 on success (including "no skill matched"), 2 on bad usage or unreadable rules.
//
// This is a static advisory router. A name it returns is NOT evidence that Claude Code natively
// loaded that skill; native activation is evaluated separately (tools/skills/eval/run-native.mjs).

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const ROOT = resolve(here, '..', '..')
const RULES_PATH = resolve(ROOT, 'docs/skills/routing.json')

/** Lowercase, NFC, and a second form with Vietnamese diacritics removed (đ → d). */
export function fold(text) {
  return text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

/** Code identifiers (camelCase, snake_case, kebab with digits, backticked, file names) are not prose. */
const IDENT = /`[^`]+`|\b[a-z]+(?:[A-Z][a-z0-9]*)+\b|\b\w+_\w+\b|\b[\w.-]+\.(?:tsx?|mjs|css|json|md)\b/g
export function proseOf(text) {
  const identifiers = text.match(IDENT) ?? []
  return { prose: text.replace(IDENT, ' '), identifiers }
}

function cueRegex(cue) {
  // cue is matched against folded prose on word boundaries; "*" inside a cue = any word chars.
  const body = fold(cue).trim().split(/\s+/).map((w) => w.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '\\w*')).join('[\\s\\-/]+')
  // English inflection on the last word (restore → restores/restored/restoring, gpu → gpus).
  // Only for ASCII words of 4+ letters ending in a letter; Vietnamese syllables do not inflect.
  const last = fold(cue).trim().split(/\s+/).pop()
  let inner = body
  if (/^[a-z]{4,}$/.test(last)) {
    inner = last.endsWith('e')
      ? `(?:${body}(?:s|d|r|rs)?|${body.slice(0, -1)}ing)`
      : `${body}(?:s|es|ed|ing|er|ers)?`
  }
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${inner}(?=$|[^\\p{L}\\p{N}])`, 'u')
}

export function globToRegex(glob) {
  let re = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') { re += '.*'; i++; if (glob[i + 1] === '/') i++ }
    else if (c === '*') re += '[^/]*'
    else if (c === '?') re += '[^/]'
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`)
}

export function loadRules(path = RULES_PATH) {
  const rules = JSON.parse(readFileSync(path, 'utf8'))
  const tiers = rules.weights ?? { strong: 3, medium: 2, weak: 1 }
  for (const s of rules.skills) {
    const cues = []
    for (const [tier, w] of Object.entries(tiers)) for (const text of s.cues?.[tier] ?? []) cues.push({ text, weight: w })
    s._cues = cues.map((c) => ({ ...c, re: cueRegex(c.text) }))
    const paths = []
    for (const glob of s.paths?.primary ?? []) paths.push({ glob, weight: rules.pathWeights?.primary ?? 3 })
    for (const glob of s.paths?.support ?? []) paths.push({ glob, weight: rules.pathWeights?.support ?? 1 })
    s._paths = paths.map((p) => ({ ...p, re: globToRegex(p.glob) }))
  }
  rules._suppress = (rules.suppressors ?? []).map((g) => ({ ...g, _re: g.cues.map(cueRegex) }))
  rules._co = (rules.coSelect ?? []).map((r) => ({ ...r, _re: (r.whenCues ?? []).map(cueRegex) }))
  return rules
}

export function route(intent, paths = [], rules = loadRules()) {
  const { prose, identifiers } = proseOf(intent)
  const text = ` ${fold(prose)} `
  const scores = new Map()
  const evidence = new Map()
  const add = (id, w, why) => {
    scores.set(id, (scores.get(id) ?? 0) + w)
    if (!evidence.has(id)) evidence.set(id, [])
    evidence.get(id).push(`${w > 0 ? '+' : ''}${w} ${why}`)
  }

  // 1. Intent cues. Each cue counts once. Weak cues (false friends) need company to pass.
  for (const s of rules.skills) {
    for (const c of s._cues) if (c.re.test(text)) add(s.id, c.weight, `cue "${c.text}"`)
  }
  // 2. Paths: path evidence is weaker than intent evidence unless the intent is vague.
  const normPaths = paths.map((p) => p.replace(/\\/g, '/').replace(/^\.\//, ''))
  for (const s of rules.skills) {
    for (const p of s._paths) {
      const hit = normPaths.find((x) => p.re.test(x))
      if (hit) add(s.id, p.weight, `path ${hit} ~ ${p.glob}`)
    }
  }
  // 3. Suppressors: scope limits such as "CSS only" or "rename, no behavior change".
  const suppressed = []
  for (const g of rules._suppress) {
    if (g._re.some((re) => re.test(text))) {
      for (const id of g.skills) if (scores.has(id)) { add(id, -g.penalty, `suppressed by "${g.name}"`); suppressed.push(id) }
    }
  }
  const threshold = rules.threshold ?? 3
  let selected = [...scores].filter(([, v]) => v >= threshold).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  // 4. Co-selection: a selected skill pulls in a supporting one when the task also has a trigger.
  const chosen = new Set(selected.map(([id]) => id))
  for (const r of rules._co) {
    if (chosen.has(r.if) && !chosen.has(r.add) && (r._re.length === 0 || r._re.some((re) => re.test(text)))) {
      chosen.add(r.add)
      selected.push([r.add, 0])
      if (!evidence.has(r.add)) evidence.set(r.add, [])
      evidence.get(r.add).push(`co-selected with ${r.if}: ${r.reason}`)
    }
  }
  const top = selected[0]?.[1] ?? 0
  const collisions = selected.filter(([, v], i) => i > 0 && top > 0 && v === top).map(([id]) => id)
  const nearMiss = [...scores].filter(([, v]) => v > 0 && v < threshold).map(([id, v]) => ({ id, score: v }))
  const result = {
    intent,
    paths: normPaths,
    identifiersIgnored: identifiers,
    primary: selected[0]?.[0] ?? null,
    supporting: selected.slice(1).map(([id]) => id),
    selected: selected.map(([id]) => id),
    scores: Object.fromEntries([...scores].sort((a, b) => b[1] - a[1])),
    evidence: Object.fromEntries(evidence),
    suppressed: [...new Set(suppressed)],
    collisions: collisions.length ? [selected[0][0], ...collisions] : [],
    nearMiss,
    fallback: null,
  }
  if (!result.primary) {
    result.fallback = nearMiss.length
      ? `No skill passed the threshold (${threshold}). Weak signals: ${nearMiss.map((n) => n.id).join(', ')}. Treat as ordinary work; load one of these by path only if the task really changes its invariants.`
      : 'No eh-* skill applies. Proceed with ordinary work and the repository rules in CLAUDE.md.'
  } else if (result.collisions.length) {
    result.fallback = `Tie between ${result.collisions.join(' and ')}. Read both SKILL.md files; if they would lead to different edits, ask one targeted question.`
  }
  return result
}

function explain(r) {
  const lines = [`intent: ${r.intent}`]
  if (r.paths.length) lines.push(`paths : ${r.paths.join(', ')}`)
  if (r.identifiersIgnored.length) lines.push(`ignored identifiers: ${r.identifiersIgnored.join(', ')}`)
  lines.push(`primary: ${r.primary ?? '(none)'}`, `supporting: ${r.supporting.join(', ') || '(none)'}`)
  for (const [id, ev] of Object.entries(r.evidence)) lines.push(`  ${id} [${r.scores[id] ?? 0}] ${ev.join('; ')}`)
  if (r.collisions.length) lines.push(`collision: ${r.collisions.join(' = ')}`)
  if (r.fallback) lines.push(`fallback: ${r.fallback}`)
  for (const id of r.selected) lines.push(`read: .claude/skills/${id}/SKILL.md`)
  return lines.join('\n')
}

function main(argv) {
  const args = { paths: [], mode: 'explain' }
  const rest = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') args.mode = 'json'
    else if (a === '--explain') args.mode = 'explain'
    else if (a === '--paths') args.paths = (argv[++i] ?? '').split(',').filter(Boolean)
    else if (a === '--cases') args.cases = argv[++i]
    else if (a === '--out') args.out = argv[++i]
    else if (a === '--details') args.details = argv[++i]
    else if (a === '--rules') args.rules = argv[++i]
    else if (a === '-h' || a === '--help') { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 15).join('\n')); return 0 }
    else rest.push(a)
  }
  let rules
  try { rules = loadRules(args.rules ? resolve(args.rules) : RULES_PATH) } catch (e) { console.error(`cannot read rules: ${e.message}`); return 2 }
  if (args.cases) {
    const cases = JSON.parse(readFileSync(resolve(args.cases), 'utf8'))
    const observed = {}
    const details = {}
    for (const c of cases) {
      const r = route(c.task, c.paths ?? [], rules)
      observed[c.id] = r.selected
      details[c.id] = { task: c.task, paths: r.paths, selected: r.selected, scores: r.scores, evidence: r.evidence, fallback: r.fallback }
    }
    if (!args.out) { console.error('--cases needs --out'); return 2 }
    writeFileSync(resolve(args.out), JSON.stringify(observed, null, 2) + '\n')
    if (args.details) writeFileSync(resolve(args.details), JSON.stringify(details, null, 2) + '\n')
    console.log(`routed ${cases.length} cases → ${args.out}`)
    return 0
  }
  const intent = rest.join(' ').trim()
  if (!intent && !args.paths.length) { console.error('usage: route.mjs "intent" [--paths a,b] [--json]'); return 2 }
  const r = route(intent, args.paths, rules)
  console.log(args.mode === 'json' ? JSON.stringify(r, null, 2) : explain(r))
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2))
}
