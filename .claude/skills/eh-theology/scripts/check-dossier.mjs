#!/usr/bin/env node
// check-dossier.mjs · read-only structural check for eh-theology dossier files (shared artifact #4).
// Usage:   node check-dossier.mjs <dossier.md> [more.md ...]
// Input:   Markdown with rows headed "## D-..." each followed by a "| Field | Value |" table.
// Output:  "OK <n> rows" on stdout and exit 0; otherwise one "<file> <row_id>: <problem>" line per
//          problem on stderr and exit 1. Exit 2 on usage or read errors. No dependencies, writes nothing.
// Checks:  required fields present and non-empty; interpretation/counterreading labeled; PROTOTYPE
//          marked when the row touches the Psyche script; at least one source ID; blame-risk terms
//          require blame_gate to start with PASS; a FAIL gate is always reported; tradition_notes and
//          agency_effect labeled; any cited source whose status is "failed" in a docs/skills/research/
//          Rnn-sources.json file (repo root found from this script) is reported.
import { readFileSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

export function loadFailedSources(dir = fileURLToPath(new URL('../../../../docs/skills/research/', import.meta.url))) {
  const failed = new Set()
  for (const id of ['R05', 'R06']) {
    const p = dir + id + '-sources.json'
    if (!existsSync(p)) continue
    for (const s of JSON.parse(readFileSync(p, 'utf8'))) if (s.status === 'failed') failed.add(s.id)
  }
  return failed
}

export const REQUIRED = ['row_id', 'scene_or_node', 'layer', 'source_passage', 'witness_translation', 'genre_horizon',
  'interpretation', 'counterreading', 'agency_effect', 'tradition_notes', 'character_belief', 'fictional_divergence',
  'playable_consequence', 'blame_gate', 'risk_flags', 'sources', 'phil_work_locator', 'phil_argument', 'status']
const LAYERS = ['scripture', 'doctrine', 'scholarship', 'practice', 'character-belief', 'invented-ritual']
const LABEL = /^(FACT|INTERPRETATION|PROPOSAL|UNKNOWN|CANON|OBSERVATION)\b/
const PROTO_CUE = /Eliora|psyche\.ts|brass-key|\bfides\b|\bvoluntas\b|\bmemoria\b/i
const RISK = /máu|blood|Do[ -]?Thái|Giu-đa|the Jews|deicide|giết Chúa|Ioudaioi/i
const SOURCE_ID = /R\d\d-S\d\d/

export function parseRows(text) {
  const rows = []
  let cur = null
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^##\s+(D-[^\s·]+)/)
    if (h) { cur = { heading: h[1], fields: {} }; rows.push(cur); continue }
    if (/^##?\s/.test(line)) { cur = null; continue }
    const m = cur && line.match(/^\|\s*([a-z_]+)\s*\|\s*(.*?)\s*\|\s*$/)
    if (m && m[1] !== 'field') cur.fields[m[1]] = m[2]
  }
  return rows
}

export function checkRow(row, failed = new Set()) {
  const f = row.fields, problems = []
  for (const k of REQUIRED) if (!f[k] || !f[k].trim()) problems.push(`missing field ${k}`)
  if (f.row_id && f.row_id !== row.heading) problems.push(`row_id ${f.row_id} differs from heading ${row.heading}`)
  if (f.layer && !LAYERS.includes(f.layer.trim())) problems.push(`unknown layer "${f.layer}"`)
  for (const k of ['interpretation', 'counterreading', 'tradition_notes', 'agency_effect']) if (f[k] && !LABEL.test(f[k])) problems.push(`${k} lacks an evidence label`)
  const all = Object.values(f).join(' ')
  if (PROTO_CUE.test(all) && !/PROTOTYPE/.test(all)) problems.push('touches the Psyche script but is not marked PROTOTYPE')
  if (f.sources && !SOURCE_ID.test(f.sources)) problems.push('no source ID (Rnn-Snn)')
  for (const id of (f.sources || '').match(/R\d\d-S\d\d/g) || []) if (failed.has(id)) problems.push(`cites failed source ${id}`)
  const gate = (f.blame_gate || '').trim()
  if (/^FAIL/.test(gate)) problems.push('blame_gate is FAIL')
  else if (RISK.test(all) && !/^PASS/.test(gate)) problems.push('blame-risk term present but blame_gate is not PASS')
  return problems
}

export function checkText(text, failed = new Set()) {
  const rows = parseRows(text)
  const problems = rows.flatMap((r) => checkRow(r, failed).map((p) => `${r.heading}: ${p}`))
  if (rows.length === 0) problems.push('no dossier rows (## D-...) found')
  return { rows: rows.length, problems }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = process.argv.slice(2)
  if (files.length === 0) { console.error('usage: node check-dossier.mjs <dossier.md> [...]'); process.exit(2) }
  let total = 0, bad = 0
  for (const file of files) {
    let text
    try { text = readFileSync(file, 'utf8') } catch (e) { console.error(`${file}: ${e.message}`); process.exit(2) }
    const { rows, problems } = checkText(text, loadFailedSources())
    total += rows
    for (const p of problems) { console.error(`${file} ${p}`); bad++ }
  }
  if (bad) process.exit(1)
  console.log(`OK ${total} rows`)
}
