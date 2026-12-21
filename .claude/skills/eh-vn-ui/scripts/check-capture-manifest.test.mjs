// Run: node --test .claude/skills/eh-vn-ui/scripts/check-capture-manifest.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkManifest } from './check-capture-manifest.mjs'

const example = JSON.parse(readFileSync(fileURLToPath(new URL('../assets/capture-manifest.example.json', import.meta.url)), 'utf8'))
const clone = () => structuredClone(example)

test('the shipped ECCEHOMO example manifest is valid', () => {
  assert.deepEqual(checkManifest(example), [])
})

test('an empty manifest is rejected', () => {
  assert.deepEqual(checkManifest({ sets: [] }), ['manifest has no "sets"'])
})

test('a capture taken under different reduced-motion is unmatched', () => {
  const m = clone()
  m.sets[0].captures[1].conditions = { reducedMotion: false }
  assert.match(checkManifest(m).join('\n'), /condition "reducedMotion" differs/)
})

test('a missing phase without a skip reason fails, with a reason it passes', () => {
  const m = clone()
  m.sets[0].captures = m.sets[0].captures.filter((c) => c.phase !== 'pressed')
  assert.match(checkManifest(m).join('\n'), /phase "pressed" missing/)
  m.sets[0].skip = { pressed: 'loading capsule is not a button' }
  assert.deepEqual(checkManifest(m), [])
})

test('missing renderer or a non-baseline seed is reported', () => {
  const m = clone()
  delete m.sets[0].conditions.renderer
  m.sets[0].conditions.seed = 7
  const out = checkManifest(m).join('\n')
  assert.match(out, /missing condition "renderer"/)
  assert.match(out, /seed 7 is not the mock baseline/)
})

test('duplicate set ids are reported', () => {
  const m = clone()
  m.sets.push(structuredClone(m.sets[0]))
  assert.match(checkManifest(m).join('\n'), /duplicate id/)
})
