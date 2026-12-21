#!/usr/bin/env node
// check-scene-brief.mjs · eh-story structural check for a scene brief (Markdown). Read-only.
//
// Usage:   node .claude/skills/eh-story/scripts/check-scene-brief.mjs <brief.md> [--json] [--strict]
// Input:   a scene brief that follows assets/scene-brief.starter.md.
// Checks (errors):
//   E1 a "Beat sheet" table exists with columns Want, Obstacle, Decision, Cost, Observable change
//   E2 every beat cell is filled; a bare "none" is allowed only on a row whose Want is "(merge)",
//      otherwise write "none: <reason>"
//   E3 a "Says / believes / withholds" table exists with Says, Believes, Withholds and at least 2 variants
//   E4 every draft-line row has a non-empty speaker (graph.ts LineNode.speaker is min(1); narration uses NAR)
//   E5 a table cell labelled exactly CANON must cite an approving doc path (docs/....md) in the same row
// Checks (warnings; errors with --strict):
//   W1 a NAR draft line contains an exposition cue (explains memory, motive or a lie)
// Output:  human text, or JSON {file, errors[], warnings[], stats{}} with --json.
// Exit:    0 ok, 1 check failed, 2 usage or read error.
// Limits:  structure only. It cannot judge subtext, voice or ambiguity; a human reviewer does that
//          with references/review-rubric.md.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const BEAT_COLS = ['want', 'obstacle', 'decision', 'cost', 'observable change']
const SBW_COLS = ['says', 'believes', 'withholds']
const EXPOSITION_CUES = [
  /nhớ lại/iu, /\bvì\b/iu, /bởi vì/iu, /nói dối/iu, /cô biết rằng/iu, /thực ra/iu, /hóa ra/iu,
  /\bremember(?:ed|s)?\b/iu, /\bbecause\b/iu, /\brealiz(?:ed|es)\b/iu, /\blying\b|\blied\b/iu,
]

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
const isSep = (line) => /^\|?\s*:?-{2,}/.test(line.trim())

/** Split Markdown into sections keyed by heading text, each with its pipe tables. */
export function parseSections(md) {
  const sections = []
  let current = { heading: '', tables: [] }
  let table = null
  for (const raw of md.split(/\r?\n/u)) {
    const h = /^#{1,6}\s+(.*)$/u.exec(raw)
    if (h) { table = null; current = { heading: h[1].trim(), tables: [] }; sections.push(current); continue }
    if (raw.trim().startsWith('|')) {
      if (!table) { table = { header: cells(raw).map((c) => c.toLowerCase()), rows: [] }; current.tables.push(table); continue }
      if (isSep(raw)) continue
      table.rows.push(cells(raw))
    } else table = null
  }
  return sections
}

/** Column index by prefix, so "Believes (never on screen)" matches "believes". */
const col = (t, name) => t.header.findIndex((h) => h === name || h.startsWith(name + ' '))

const findTable = (sections, headingRe, cols) => {
  for (const s of sections) {
    if (!headingRe.test(s.heading)) continue
    for (const t of s.tables) if (cols.every((c) => col(t, c) >= 0)) return t
  }
  return null
}

export function checkBrief(md) {
  const errors = []
  const warnings = []
  const sections = parseSections(md)

  const beats = findTable(sections, /beat sheet/iu, BEAT_COLS)
  if (!beats) errors.push('E1 no Beat sheet table with columns Want, Obstacle, Decision, Cost, Observable change')
  else {
    if (beats.rows.length === 0) errors.push('E1 Beat sheet has no rows')
    beats.rows.forEach((row, i) => {
      const merge = /^\(merge\)$/iu.test(row[col(beats, 'want')] ?? '')
      for (const name of BEAT_COLS) {
        const v = row[col(beats, name)] ?? ''
        if (v === '' || /^(tbd|\?|—|-)$/iu.test(v)) errors.push(`E2 beat row ${i + 1}: "${name}" is empty`)
        else if (/^none$/iu.test(v) && !merge) errors.push(`E2 beat row ${i + 1}: "${name}" is a bare "none"; give a reason`)
      }
    })
  }

  const sbw = findTable(sections, /says.*believes.*withholds/iu, SBW_COLS)
  if (!sbw) errors.push('E3 no Says / believes / withholds table')
  else {
    const filled = sbw.rows.filter((r) => SBW_COLS.every((c) => (r[col(sbw, c)] ?? '') !== ''))
    if (filled.length < 2) errors.push(`E3 need at least 2 filled variants, found ${filled.length}`)
  }

  let draftRows = 0
  for (const s of sections) {
    if (!/draft lines/iu.test(s.heading)) continue
    for (const t of s.tables) {
      const si = col(t, 'speaker')
      const ti = col(t, 'text')
      if (si < 0 || ti < 0) continue
      t.rows.forEach((row) => {
        draftRows += 1
        const speaker = row[si] ?? ''
        if (speaker === '' && !/choice/iu.test(row[0] ?? '')) errors.push(`E4 draft line ${row[0] || '?'}: empty speaker (use NAR for narration)`)
        if (speaker === 'NAR') {
          const text = row[ti] ?? ''
          const hit = EXPOSITION_CUES.find((re) => re.test(text))
          if (hit) warnings.push(`W1 draft line ${row[0] || '?'}: exposition cue ${hit} in "${text}"`)
        }
      })
    }
  }

  for (const s of sections) for (const t of s.tables) for (const row of t.rows) {
    if (row.some((c) => c === 'CANON') && !row.some((c) => /docs\/\S+\.md/u.test(c))) {
      errors.push(`E5 a row labelled CANON cites no approving docs/*.md path: "${row.join(' | ').slice(0, 80)}"`)
    }
  }

  return { errors, warnings, stats: { beats: beats?.rows.length ?? 0, variants: sbw?.rows.length ?? 0, draftRows } }
}

function main(argv) {
  const args = argv.filter((a) => !a.startsWith('--'))
  const json = argv.includes('--json')
  const strict = argv.includes('--strict')
  if (args.length !== 1) { process.stderr.write('usage: check-scene-brief.mjs <brief.md> [--json] [--strict]\n'); return 2 }
  let md
  try { md = readFileSync(args[0], 'utf8') } catch (e) { process.stderr.write(`cannot read ${args[0]}: ${e.message}\n`); return 2 }
  const result = { file: args[0], ...checkBrief(md) }
  const failed = result.errors.length > 0 || (strict && result.warnings.length > 0)
  if (json) process.stdout.write(JSON.stringify(result, null, 2) + '\n')
  else {
    for (const e of result.errors) process.stdout.write(`ERROR ${e}\n`)
    for (const w of result.warnings) process.stdout.write(`WARN  ${w}\n`)
    process.stdout.write(`${failed ? 'FAIL' : 'OK'} ${args[0]} beats=${result.stats.beats} variants=${result.stats.variants} draftRows=${result.stats.draftRows}\n`)
  }
  return failed ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2))
}
