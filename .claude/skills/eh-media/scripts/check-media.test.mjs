// Run: node --test .claude/skills/eh-media/scripts/check-media.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkLedger, checkSheet, parseCsv, run } from './check-media.mjs'

const asset = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url))
const example = () => JSON.parse(readFileSync(asset('cue-sheet.example.json'), 'utf8'))
const ledger = () => parseCsv(readFileSync(asset('media-ledger.example.csv'), 'utf8'))
const rules = (errors) => errors.map((e) => e.split(' ')[0])

test('shipped starter and example assets pass', () => {
  assert.deepEqual(run([asset('cue-sheet.starter.json'), asset('media-ledger.starter.csv')]), { code: 0, out: ['OK'] })
  assert.deepEqual(run([asset('cue-sheet.example.json'), asset('media-ledger.example.csv')]), { code: 0, out: ['OK'] })
})

test('S1/S4/S5 catch unsorted cues, replayable one-shots and unbounded blocking', () => {
  const doc = example()
  const cues = doc.sheets[0].cues
  ;[cues[0], cues[1]] = [cues[1], cues[0]]
  cues.find((c) => c.id === 'voice').onLoad = 'rebuild'
  cues.find((c) => c.id === 'video').timeoutMs = null
  assert.deepEqual(rules(checkSheet(doc)).sort(), ['S1', 'S4', 'S5'])
})

test('S7/S9 reject test-double ids in shipping sheets and uncaptioned voice', () => {
  const doc = example()
  doc.sheets[0].cues.find((c) => c.id === 'voice').assetId = 'td:voice-line'
  assert.deepEqual(rules(checkSheet(doc)).sort(), ['S7', 'S9'])
})

test('L3 rejects a stale epoch-1 video frame callback that writes after the Load', () => {
  const rows = ledger()
  rows.find((r) => r.requestId === 'r4').appliedMs = '150'
  const errors = checkLedger(rows, example())
  assert.ok(errors.some((e) => e.startsWith('L3 request r4') && e.includes('after cancel')))
  assert.ok(errors.some((e) => e.startsWith('L3 request r4') && e.includes('after epoch 2')))
})

test('L4 rejects voice replayed on restore; L1 rejects a hung promise', () => {
  const rows = ledger()
  rows.push({ ...rows.find((r) => r.requestId === 'r6'), requestId: 'r10', requester: 'restore', epoch: '2', startedMs: '120', cancelledMs: '', settledMs: '', appliedMs: '' })
  assert.deepEqual(rules(checkLedger(rows, example())).sort(), ['L1', 'L4'])
})

test('L2 null asset must settle at enqueue; L5 duplicate start', () => {
  const rows = ledger()
  rows.find((r) => r.requestId === 'r2').settledMs = '30'
  rows.push({ ...rows.find((r) => r.requestId === 'r3'), requestId: 'r11' })
  assert.deepEqual(rules(checkLedger(rows, example())).sort(), ['L2', 'L5'])
})

test('L9 rejects a caption write while Settings pauses reading (R09 review finding 1/2)', () => {
  const rows = ledger()
  rows.find((r) => r.requestId === 'r5').appliedMs = '80'
  assert.deepEqual(rules(checkLedger(rows, example())), ['L9'])
})

test('usage and parse errors exit 2', () => {
  assert.equal(run([]).code, 2)
  assert.equal(run([asset('missing.json')]).code, 2)
})
