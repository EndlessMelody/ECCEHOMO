// Run: node --test .claude/skills/eh-performance/scripts/frame-stats.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { analyse, percentile, summarise } from './frame-stats.mjs'

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const example = () => JSON.parse(readFileSync(here('../assets/frame-run.example.json'), 'utf8'))
const failed = (r) => r.checks.filter((c) => !c.pass).map((c) => c.id)

test('nearest-rank percentiles', () => {
  const d = Array.from({ length: 100 }, (_, i) => i + 1)
  assert.equal(percentile(d, 50), 50)
  assert.equal(percentile(d, 95), 95)
  assert.equal(percentile(d, 99), 99)
  assert.equal(percentile([7], 99), 7)
  assert.equal(percentile([], 50), null)
})

test('summarise counts long intervals and redraw rate', () => {
  const s = summarise([0, 16, 32, 132, 148], 50)
  assert.equal(s.samples, 4)
  assert.equal(s.long, 1)
  assert.equal(s.max, 100)
  assert.equal(s.perSecond, 27)
})

test('the shipped example passes every check', () => {
  const r = analyse(example())
  assert.equal(r.valid, true)
  assert.deepEqual(failed(r), [])
})

test('a resumed scene that never redraws is frozen', () => {
  const run = example()
  run.scenes.find((s) => s.name === 'resumed').renderTimestamps = []
  assert.deepEqual(failed(analyse(run)), ['not-frozen'])
})

test('R13-F1: two renders then a 6 s freeze is caught via the window end gap', () => {
  const run = example()
  Object.assign(run.scenes.find((s) => s.name === 'resumed'), { renderTimestamps: [0, 16.7], rafTimestamps: [0, 16.7, 6000] })
  const r = analyse(run)
  assert.deepEqual(failed(r), ['not-frozen'])
  assert.equal(r.scenes.resumed.render.max, 5983.3)
})

test('R13-F2: redraw rate uses the sample window, not the render span', () => {
  const run = example()
  Object.assign(run.scenes.find((s) => s.name === 'covered'), { renderTimestamps: [100, 116.7], rafTimestamps: [0, 6000] })
  const r = analyse(run)
  assert.equal(r.scenes.covered.render.perSecond, 0.3)
  assert.deepEqual(failed(r), [])
})

test('R13-F3: OBSERVATION runs must be complete', () => {
  const partial = example()
  partial.label = 'OBSERVATION'
  partial.scenes = partial.scenes.filter((s) => s.name === 'idle')
  assert.equal(analyse(partial).valid, false)
  const empty = example()
  empty.label = 'OBSERVATION'
  empty.scenes[0].renderTimestamps = []
  delete empty.scenes[1].windowListeners
  const r = analyse(empty)
  assert.equal(r.valid, false)
  assert.equal(r.errors.length, 2)
  const full = example()
  full.label = 'OBSERVATION'
  assert.equal(analyse(full).valid, true)
})

test('R13-F4: duplicate scene names are rejected', () => {
  const run = example()
  run.scenes.push({ ...run.scenes[2] })
  const r = analyse(run)
  assert.equal(r.valid, false)
  assert.match(r.errors.join(), /duplicate scene names: covered/)
})

test('R13-F8: NaN timestamps and non-finite options are invalid; condition key order is ignored', () => {
  const run = example()
  run.scenes[0].rafTimestamps = [0, NaN, 2]
  assert.equal(analyse(run).valid, false)
  assert.equal(analyse(example(), { longMs: NaN }).valid, false)
  const reordered = example()
  reordered.scenes[0].conditions = Object.fromEntries(Object.entries(reordered.conditions).reverse())
  assert.deepEqual(failed(analyse(reordered)), [])
})

test('reduced motion may legitimately stay still after resume', () => {
  const run = example()
  run.conditions.reducedMotion = true
  run.scenes.find((s) => s.name === 'resumed').renderTimestamps = [0]
  assert.deepEqual(failed(analyse(run)), [])
})

test('a covered scene that keeps drawing fails covered-held', () => {
  const run = example()
  const covered = run.scenes.find((s) => s.name === 'covered')
  covered.renderTimestamps = covered.rafTimestamps
  assert.deepEqual(failed(analyse(run)), ['covered-held'])
})

test('listener growth after resume or cleanup cycles fails', () => {
  const run = example()
  run.scenes.find((s) => s.name === 'resumed').windowListeners = 14
  run.cleanup.after.windowListeners = 59
  assert.deepEqual(failed(analyse(run)), ['listeners-scene', 'listeners-cleanup'])
})

test('explicit tier must never change; adaptive may not change while covered', () => {
  const run = example()
  run.scenes.find((s) => s.name === 'idle').qualityEnd = 'low'
  assert.deepEqual(failed(analyse(run)), ['no-forced-downgrade'])
  run.conditions.adaptive = true
  assert.deepEqual(failed(analyse(run)), [])
  run.scenes.find((s) => s.name === 'covered').qualityEnd = 'off'
  assert.deepEqual(failed(analyse(run)), ['no-forced-downgrade'])
})

test('GPU resource growth after cleanup cycles fails', () => {
  const run = example()
  run.cleanup.after.textures = 22
  assert.deepEqual(failed(analyse(run)), ['cleanup-memory'])
})

test('scene-level condition overrides are rejected', () => {
  const run = example()
  run.scenes[2].conditions = { ...run.conditions, quality: 'low' }
  assert.deepEqual(failed(analyse(run)), ['same-conditions'])
})

test('invalid input is reported, not analysed', () => {
  const r = analyse({ conditions: {}, scenes: [{ name: 'idle', rafTimestamps: [2, 1], renderTimestamps: [] }] })
  assert.equal(r.valid, false)
})

test('CLI exit codes: 0 pass, 2 invalid', () => {
  const script = here('./frame-stats.mjs')
  const ok = spawnSync(process.execPath, [script, here('../assets/frame-run.example.json')], { encoding: 'utf8' })
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /not a measurement/)
  const bad = spawnSync(process.execPath, [script, here('./does-not-exist.json')], { encoding: 'utf8' })
  assert.equal(bad.status, 2)
})
