// Run: node --test .claude/skills/eh-verification/scripts/check-evidence.test.mjs
// (Passing the directory fails on Node 24 for Windows; name the file.)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { checkManifest, optionForMask } from './check-evidence.mjs'

const example = JSON.parse(readFileSync(new URL('../assets/evidence-manifest-load-game.json', import.meta.url), 'utf8'))
const clone = () => structuredClone(example)
const rules = (m) => checkManifest(m).errors.map((e) => e.rule)

test('the filled ECCEHOMO example passes', () => {
  assert.deepEqual(checkManifest(example), { ok: true, errors: [] })
})

test('R1 missing §11 fields are reported one by one', () => {
  const m = clone()
  delete m.repro.mask
  m.repro.graphHash = 'ABC'
  assert.deepEqual(rules(m), ['R1', 'R1'])
})

test('R2 buildId dev without a git SHA is not reproducible', () => {
  const m = clone()
  delete m.repro.gitSha
  assert.deepEqual(rules(m), ['R2'])
})

test('R4 a screenshot cannot prove no network traffic', () => {
  const m = clone()
  m.evidence[4].claims = ['visual', 'no-network']
  assert.deepEqual(rules(m), ['R4'])
})

test('R5 a silent video cannot prove audio; a capture can', () => {
  const m = clone()
  m.evidence.push({ artifact: 'video.webm', kind: 'video', claims: ['audio'], proves: ['x'], cannotProve: ['y'], conditions: { a: 1 } })
  assert.deepEqual(rules(m), ['R5'])
  m.evidence.at(-1).kind = 'audio-capture'
  assert.deepEqual(rules(m), [])
})

test('R6 SwiftShader is fallback evidence, not GPU evidence', () => {
  const m = clone()
  m.evidence.push({ artifact: 'fps.json', kind: 'perf', claims: ['gpu'], renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))', proves: ['x'], cannotProve: ['y'], conditions: { a: 1 } })
  assert.deepEqual(rules(m), ['R6'])
  m.evidence.at(-1).renderer = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)'
  assert.deepEqual(rules(m), [])
})

test('R7 self-reported confidence is not a test', () => {
  const m = clone()
  m.evidence.push({ artifact: 'agent note', kind: 'self-report', claims: ['state'], proves: ['x'], cannotProve: ['y'], conditions: { a: 1 } })
  assert.deepEqual(rules(m), ['R7'])
})

test('R8 decisions must agree with the mask bits', () => {
  assert.equal(optionForMask(0, 1), 'a')
  assert.equal(optionForMask(2, 1), 'b')
  const m = clone()
  m.repro.mask = 2
  assert.deepEqual(rules(m), ['R8'])
})

test('R9 pass needs an executed oracle', () => {
  const m = clone()
  m.verdict = 'pass'
  assert.deepEqual(rules(m), [])
  m.evidence = m.evidence.filter((e) => e.kind !== 'vitest')
  assert.deepEqual(rules(m), ['R9'])
})

test('R3 an artifact without limits is rejected', () => {
  const m = clone()
  m.evidence[2].cannotProve = []
  assert.deepEqual(rules(m), ['R3'])
})
