#!/usr/bin/env node
// eh-performance · frame-stats.mjs — summarise one performance run and check the ECCEHOMO scene rules.
//
// Usage:   node .claude/skills/eh-performance/scripts/frame-stats.mjs <run.json> [--long=50] [--covered-max=2] [--frozen-max=250] [--json]
// Input:   a run file shaped like assets/frame-run.example.json:
//            { label, conditions{...}, scenes[{ name, windowStartMs?, windowEndMs?, rafTimestamps[],
//              renderTimestamps[], windowListeners, qualityStart, qualityEnd, rendererInfo? }],
//              cleanup?{ cycles, before{}, after{} } }
//          Timestamps are milliseconds from performance.now() (or a trace), ascending and finite.
//          The sample window defaults to the first..last rAF timestamp. Render gaps are measured over the
//          whole window, including the gap before the first and after the last render (R13 review F1/F2).
//          Scene names must be unique (F4). An OBSERVATION run must contain all four scenes, >= 2 renders in
//          every scene except covered, and a finite windowListeners per scene (F3); otherwise exit 2.
// Output:  a table (or JSON with --json) of per-scene interval statistics — p50/p95/p99 by nearest rank,
//          max, long intervals over --long ms (a PROPOSED budget, default 50), redraws per second — and
//          the checks below. Read-only: it never touches the app, the browser or the network.
// Exit:    0 all checks pass · 1 at least one check failed · 2 unreadable or invalid input.
//
// Checks (each names the rule it enforces; see references/measurement-protocol.md):
//   same-conditions   a scene may not override the run's conditions (compare like with like)
//   label             run.label must be OBSERVATION, SYNTHETIC or TEMPLATE; only OBSERVATION may be quoted as a measurement
//   not-frozen        in `interaction` and `resumed` no render gap (window edges included) may exceed
//                     --frozen-max ms (PROPOSED, default 250); skipped when conditions.reducedMotion is true
//   covered-held      `covered` redraws per second must be <= --covered-max (PROPOSED, default 2)
//   listeners-scene / listeners-cleanup  window listener count in `resumed` must not exceed `idle`; cleanup.after <= cleanup.before
//   no-forced-downgrade  with conditions.adaptive false, qualityEnd must equal qualityStart in every scene;
//                        with adaptive true, a change during `covered` fails (being covered is not slowness)
//   cleanup-memory    cleanup.after.{geometries,textures,programs} must not exceed cleanup.before
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const LABELS = ['OBSERVATION', 'SYNTHETIC', 'TEMPLATE']
export const SCENES = ['idle', 'interaction', 'covered', 'resumed']

/** Nearest-rank percentile of an ascending array (no interpolation). */
export function percentile(sorted, p) {
  if (sorted.length === 0) return null
  const rank = Math.ceil((p / 100) * sorted.length)
  return sorted[Math.min(sorted.length, Math.max(rank, 1)) - 1]
}

export function intervals(ts) {
  const out = []
  for (let i = 1; i < ts.length; i++) out.push(ts[i] - ts[i - 1])
  return out
}

/** Interval stats. With a window [start, end], edge gaps count and the rate uses the window length. */
export function summarise(ts, longMs, window = null) {
  let d = intervals(ts)
  if (window) {
    if (ts.length === 0) d = window.end > window.start ? [window.end - window.start] : []
    else d = [ts[0] - window.start, ...d, window.end - ts[ts.length - 1]].filter((x) => x > 0)
  }
  d.sort((a, b) => a - b)
  const span = window ? (window.end - window.start) / 1000 : ts.length > 1 ? (ts[ts.length - 1] - ts[0]) / 1000 : 0
  const count = window ? ts.length : ts.length - 1
  const r = (x) => (x === null ? null : Math.round(x * 10) / 10)
  return {
    samples: d.length,
    p50: r(percentile(d, 50)),
    p95: r(percentile(d, 95)),
    p99: r(percentile(d, 99)),
    max: r(d.length ? d[d.length - 1] : null),
    long: d.filter((x) => x > longMs).length,
    perSecond: span > 0 ? Math.round((count / span) * 10) / 10 : 0,
  }
}

function validate(run) {
  const errors = []
  if (!run || typeof run !== 'object') return ['run must be an object']
  if (!run.conditions || typeof run.conditions !== 'object') errors.push('conditions missing')
  if (!Array.isArray(run.scenes) || run.scenes.length === 0) errors.push('scenes missing')
  for (const s of run.scenes ?? []) {
    if (!SCENES.includes(s.name)) errors.push(`unknown scene "${s.name}"`)
    for (const key of ['rafTimestamps', 'renderTimestamps']) {
      const ts = s[key]
      if (!Array.isArray(ts) || ts.some((t, i) => !Number.isFinite(t) || (i > 0 && t < ts[i - 1]))) {
        errors.push(`${s.name}.${key} must be an ascending array of finite numbers`)
      }
    }
    for (const key of ['windowStartMs', 'windowEndMs']) {
      if (s[key] !== undefined && !Number.isFinite(s[key])) errors.push(`${s.name}.${key} must be a finite number`)
    }
  }
  const names = (run.scenes ?? []).map((s) => s.name)
  const dups = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))]
  if (dups.length) errors.push(`duplicate scene names: ${dups.join(', ')} (one run file per repeat)`)
  if (run.label === 'OBSERVATION' && Array.isArray(run.scenes)) {
    const missing = SCENES.filter((n) => !names.includes(n))
    if (missing.length) errors.push(`OBSERVATION run lacks scenes: ${missing.join(', ')}`)
    for (const s of run.scenes) {
      if (s.name !== 'covered' && Array.isArray(s.renderTimestamps) && s.renderTimestamps.length < 2) errors.push(`${s.name} has fewer than 2 renders`)
      if (!Number.isFinite(s.windowListeners)) errors.push(`${s.name}.windowListeners missing`)
    }
  }
  return errors
}

/** The scene's sample window: explicit fields, else the rAF span, else the render span. */
export function sceneWindow(s) {
  const ref = s.rafTimestamps.length ? s.rafTimestamps : s.renderTimestamps
  const start = s.windowStartMs ?? ref[0]
  const end = s.windowEndMs ?? ref[ref.length - 1]
  return Number.isFinite(start) && Number.isFinite(end) && end >= start ? { start, end } : null
}

export function analyse(run, { longMs = 50, coveredMax = 2, frozenMaxMs = 250 } = {}) {
  if (![longMs, coveredMax, frozenMaxMs].every(Number.isFinite)) return { valid: false, errors: ['numeric options must be finite'] }
  const errors = validate(run)
  if (errors.length) return { valid: false, errors }
  const scenes = {}
  for (const s of run.scenes) {
    scenes[s.name] = { raf: summarise(s.rafTimestamps, longMs), render: summarise(s.renderTimestamps, longMs, sceneWindow(s)) }
  }
  const byName = Object.fromEntries(run.scenes.map((s) => [s.name, s]))
  const c = run.conditions
  const checks = []
  const check = (id, pass, detail) => checks.push({ id, pass, detail })

  const canon = (o) => JSON.stringify(o, Object.keys(o ?? {}).sort())
  const overrides = run.scenes.filter((s) => s.conditions && canon(s.conditions) !== canon(c))
  check('same-conditions', overrides.length === 0, overrides.length ? `overridden in ${overrides.map((s) => s.name).join(', ')}` : 'one set of conditions')
  check('label', LABELS.includes(run.label), `label ${run.label}`)

  for (const name of ['interaction', 'resumed']) {
    if (!byName[name]) continue
    const gap = scenes[name].render.max
    const ok = c.reducedMotion === true || (gap !== null && gap <= frozenMaxMs && byName[name].renderTimestamps.length > 0)
    check('not-frozen', ok, `${name} longest render gap ${gap} ms incl. window edges (proposed max ${frozenMaxMs})${c.reducedMotion ? '; reduced motion: on demand' : ''}`)
  }
  if (byName.covered) {
    const rate = scenes.covered.render.perSecond
    check('covered-held', rate <= coveredMax, `covered ${rate}/s (proposed max ${coveredMax}/s)`)
  }
  if (byName.idle && byName.resumed && Number.isFinite(byName.idle.windowListeners) && Number.isFinite(byName.resumed.windowListeners)) {
    check('listeners-scene', byName.resumed.windowListeners <= byName.idle.windowListeners,
      `window listeners idle ${byName.idle.windowListeners} → resumed ${byName.resumed.windowListeners}`)
  }
  const cl = run.cleanup
  if (cl?.before && cl?.after) {
    if (Number.isFinite(cl.before.windowListeners) && Number.isFinite(cl.after.windowListeners)) {
      check('listeners-cleanup', cl.after.windowListeners <= cl.before.windowListeners,
        `window listeners after ${cl.cycles ?? '?'} cycles ${cl.before.windowListeners} → ${cl.after.windowListeners}`)
    }
    const grew = ['geometries', 'textures', 'programs'].filter((k) => Number.isFinite(cl.before[k]) && Number.isFinite(cl.after[k]) && cl.after[k] > cl.before[k])
    check('cleanup-memory', grew.length === 0, grew.length ? `grew: ${grew.map((k) => `${k} ${cl.before[k]}→${cl.after[k]}`).join(', ')}` : 'no growth')
  }
  const changed = run.scenes.filter((s) => s.qualityStart && s.qualityEnd && s.qualityStart !== s.qualityEnd)
  const forced = c.adaptive === false ? changed : changed.filter((s) => s.name === 'covered')
  check('no-forced-downgrade', forced.length === 0,
    forced.length ? forced.map((s) => `${s.name}: ${s.qualityStart}→${s.qualityEnd}`).join(', ') : `adaptive ${c.adaptive}; no forbidden change`)

  return { valid: true, label: run.label, conditions: c, scenes, checks, pass: checks.every((x) => x.pass) }
}

function main(argv) {
  const file = argv.find((a) => !a.startsWith('--'))
  const opt = (name, fallback) => Number(argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback)
  if (!file) { console.error('usage: frame-stats.mjs <run.json> [--long=50] [--covered-max=2] [--frozen-max=250] [--json]'); return 2 }
  let run
  try { run = JSON.parse(readFileSync(file, 'utf8')) } catch (e) { console.error(`cannot read ${file}: ${e.message}`); return 2 }
  const result = analyse(run, { longMs: opt('long', 50), coveredMax: opt('covered-max', 2), frozenMaxMs: opt('frozen-max', 250) })
  if (!result.valid) { console.error(`invalid run: ${result.errors.join('; ')}`); return 2 }
  if (argv.includes('--json')) { console.log(JSON.stringify(result, null, 2)); return result.pass ? 0 : 1 }
  console.log(`label: ${result.label}${result.label !== 'OBSERVATION' ? '  (not a measurement; do not quote as one)' : ''}`)
  const rows = []
  for (const [name, s] of Object.entries(result.scenes)) {
    for (const kind of ['raf', 'render']) rows.push({ scene: name, series: kind, ...s[kind] })
  }
  console.table(rows)
  for (const ch of result.checks) console.log(`${ch.pass ? 'PASS' : 'FAIL'}  ${ch.id.padEnd(20)} ${ch.detail}`)
  return result.pass ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2))
}
