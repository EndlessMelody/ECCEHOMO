// Tests for check-ledger.mjs. Run: node --test .claude/skills/eh-continuity/scripts/check-ledger.test.mjs
// PROTOTYPE data: brass-key / Eliora come from the uncommitted working script src/content/psyche.ts, not canon.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { checkLedger, LedgerError } from './check-ledger.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const script = join(here, 'check-ledger.mjs')
const asset = (name) => join(here, '..', 'assets', name)
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })

// Route A keeps the key (q0:a → held); route B leaves it (q0:b → left). Both join at m1.0.
const base = () => ({
  schema: 'eh-continuity-ledger/1',
  initial: { 'item:brass-key': 'absent' },
  transitions: { 'item:brass-key': { absent: ['held', 'left'], held: ['spent'], left: [], spent: [] } },
  events: [
    { id: 'E01', set: { 'item:brass-key': 'held' } },
    { id: 'E02', set: { 'item:brass-key': 'left' } },
  ],
  routes: [{ id: 'A', events: ['E01'] }, { id: 'B', events: ['E02'] }],
  sharedLines: [],
})
const squeeze = { id: 'L1', join: 'm1.0', incoming: ['A', 'B'], text: 'Eliora siết chiếc chìa khóa trong tay', asserts: { 'item:brass-key': 'held' } }
const fails = (r) => r.findings.filter((f) => f.level === 'FAIL')

test('unguarded "Eliora siết chiếc chìa khóa trong tay" after the join FAILS on route B', () => {
  const ledger = { ...base(), sharedLines: [squeeze] }
  const f = fails(checkLedger(ledger))
  assert.equal(f.length, 1)
  assert.equal(f[0].route, 'B')
  assert.match(f[0].message, /route B has "left"/)
})

test('the same line guarded by item:brass-key=held PASSES', () => {
  const ledger = { ...base(), sharedLines: [{ ...squeeze, guard: { 'item:brass-key': 'held' } }] }
  assert.deepEqual(checkLedger(ledger).findings, [])
})

test('a line asserting only what both routes share PASSES unguarded', () => {
  const ledger = { ...base(), sharedLines: [{ ...squeeze, text: 'Eliora nhìn lại bàn thờ', asserts: { 'item:brass-key': ['held', 'left'] } }] }
  assert.deepEqual(checkLedger(ledger).findings, [])
})

test('a guard that excludes every incoming route is a WARN (dead line), not a pass', () => {
  const ledger = { ...base(), sharedLines: [{ ...squeeze, guard: { 'item:brass-key': 'spent' } }] }
  const { findings } = checkLedger(ledger)
  assert.equal(findings.length, 1)
  assert.equal(findings[0].level, 'WARN')
})

test('a spent key cannot come back: spent -> held is a transition FAIL', () => {
  const ledger = base()
  ledger.events.push({ id: 'E03', set: { 'item:brass-key': 'spent' } }, { id: 'E09', set: { 'item:brass-key': 'held' } })
  ledger.routes.push({ id: 'C', events: ['E01', 'E03', 'E09'] })
  const f = fails(checkLedger(ledger))
  assert.equal(f.length, 1)
  assert.equal(f[0].kind, 'transition')
  assert.match(f[0].message, /"spent" -> "held"/)
})

test('spending a key that was left is a prerequisite FAIL', () => {
  const ledger = base()
  ledger.events.push({ id: 'E03', requires: { 'item:brass-key': 'held' }, set: { 'item:brass-key': 'spent' } })
  ledger.routes.push({ id: 'B1', events: ['E02', 'E03'] })
  const f = fails(checkLedger(ledger))
  assert.ok(f.some((x) => x.kind === 'prerequisite' && x.route === 'B1'))
})

test('malformed ledgers are rejected, not silently passed', () => {
  assert.throws(() => checkLedger({ ...base(), schema: 'x' }), LedgerError)
  assert.throws(() => checkLedger({ ...base(), routes: [{ id: 'A', events: ['nope'] }] }), LedgerError)
  assert.throws(() => checkLedger({ ...base(), sharedLines: [{ ...squeeze, incoming: ['A'] }] }), LedgerError)
})

test('CLI: filled PROTOTYPE ledger exits 0, counterexample exits 1, bad usage exits 2', () => {
  const ok = run(asset('brass-key.ledger.json'))
  assert.equal(ok.status, 0, ok.stdout + ok.stderr)
  const bad = run(asset('brass-key.counterexample.json'))
  assert.equal(bad.status, 1)
  assert.match(bad.stdout, /L-m1-key-unguarded .* route B has "left"/)
  assert.match(bad.stdout, /L-m2-cloth-leak/)
  assert.equal(run().status, 2)
})
