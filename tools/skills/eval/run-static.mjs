#!/usr/bin/env node
// Static routing evaluation. Read-only apart from the observation files it writes.
// Usage: node tools/skills/eval/run-static.mjs <cases.json> <label>
//   Routes every case with tools/skills/route.mjs, writes
//   tools/skills/eval/results/static-<label>.observed.json and .details.json, then runs the frozen
//   score-routing.mjs on the observations and prints its JSON plus precision/recall computed ONLY on
//   cases that carry a complete `expected` set.
// Exit: the exit code of score-routing.mjs (1 = a required miss, a forbidden hit or an unobserved case).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { route, loadRules } from '../route.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const [casesArg, label] = process.argv.slice(2)
if (!casesArg || !label) { console.error('usage: run-static.mjs <cases.json> <label>'); process.exit(2) }
const casesPath = resolve(casesArg)
const cases = JSON.parse(readFileSync(casesPath, 'utf8'))
const rules = loadRules()
const observed = {}
const details = {}
for (const c of cases) {
  const r = route(c.task, c.paths ?? [], rules)
  observed[c.id] = r.selected
  details[c.id] = { task: c.task, paths: r.paths, selected: r.selected, scores: r.scores, evidence: r.evidence }
}
const out = resolve(here, 'results')
mkdirSync(out, { recursive: true })
const obsPath = resolve(out, `static-${label}.observed.json`)
writeFileSync(obsPath, JSON.stringify(observed, null, 2) + '\n')
writeFileSync(resolve(out, `static-${label}.details.json`), JSON.stringify(details, null, 2) + '\n')

const score = spawnSync(process.execPath, [resolve(here, 'score-routing.mjs'), obsPath, casesPath], { encoding: 'utf8' })
if (score.stderr) process.stderr.write(score.stderr)
const report = JSON.parse(score.stdout)
let tp = 0, fp = 0, fn = 0, complete = 0
for (const c of cases) {
  if (!Array.isArray(c.expected)) continue
  complete++
  const got = new Set(observed[c.id])
  for (const s of got) (c.expected.includes(s) ? tp++ : fp++)
  for (const s of c.expected) if (!got.has(s)) fn++
}
const fails = report.records.filter((r) => r.status === 'FAIL')
const summary = {
  label,
  cases: cases.length,
  totals: report.totals,
  failedCases: fails.length,
  completeExpectedCases: complete,
  precisionOnComplete: complete ? (tp + fp ? +(tp / (tp + fp)).toFixed(3) : null) : null,
  recallOnComplete: complete ? (tp + fn ? +(tp / (tp + fn)).toFixed(3) : null) : null,
  scoreExitCode: score.status,
}
writeFileSync(resolve(out, `static-${label}.score.json`), JSON.stringify({ summary, report }, null, 2) + '\n')
console.log(JSON.stringify(summary, null, 2))
for (const f of fails) console.log(`FAIL ${f.id}: missed=[${f.missed}] forbidden=[${f.forbidden}] extras=[${f.extras}]  « ${details[f.id].task} »`)
process.exitCode = score.status ?? 1
