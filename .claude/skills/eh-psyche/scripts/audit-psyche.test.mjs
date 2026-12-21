// node --test .claude/skills/eh-psyche/scripts/audit-psyche.test.mjs   (run from the repository root)
// Uses the repository's own derivePsyche (WIP src/app/psyche.ts) with fixture rules, so the test
// checks the audit, not the PROTOTYPE content. If src/app/psyche.ts moves, update `derivePath`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { audit, enumerate } from './audit-psyche.mjs'

const derivePath = new URL('../../../../src/app/psyche.ts', import.meta.url).href
const rulesPath = new URL('../../../../src/content/psyche.ts', import.meta.url).href
const { derivePsyche } = await import(derivePath)

const base = {
  character: 'Fixture', max: 10,
  stats: { fides: { label: 'F', latin: 'Fides', base: 5 }, voluntas: { label: 'V', latin: 'Voluntas', base: 9 }, memoria: { label: 'M', latin: 'Memoria', base: 3 } },
  items: { key: { label: 'Key', held: 'held', notes: {} } },
  memories: {},
}
const table = { key: { '∅': ['held', 'left'], held: ['spent'], left: [], spent: [] } }

test('enumerates every option path in declaration order', () => {
  const rules = { ...base, decisions: { n0: { a: { label: 'a', effects: [] }, b: { label: 'b', effects: [] } }, n1: { a: { label: 'a', effects: [] }, b: { label: 'b', effects: [] } } } }
  assert.equal(enumerate(rules).length, 4)
  assert.deepEqual(enumerate(rules)[1].map((d) => d.optionId), ['a', 'b'])
})

test('a take / spend / fallback ledger passes', () => {
  const rules = { ...base, decisions: {
    n0: { a: { label: 'take', effects: [{ item: 'key', state: 'held' }] }, b: { label: 'leave', effects: [{ item: 'key', state: 'left' }] } },
    n1: { a: { label: 'open', requires: 'key', effects: [{ item: 'key', state: 'spent' }], fallback: { label: 'try', effects: [] } }, b: { label: 'wait', effects: [] } },
  } }
  const r = audit(rules, derivePsyche, table)
  assert.equal(r.ok, true, JSON.stringify(r.failures))
  assert.equal(r.combos, 4)
})

test('a later rule that hands back a spent key is caught as resurrection', () => {
  const rules = { ...base, decisions: {
    n0: { a: { label: 'take', effects: [{ item: 'key', state: 'held' }] } },
    n1: { a: { label: 'open', requires: 'key', effects: [{ item: 'key', state: 'spent' }] } },
    n2: { a: { label: 'find again', effects: [{ item: 'key', state: 'held' }] } },
  } }
  const r = audit(rules, derivePsyche, table)
  assert.equal(r.ok, false)
  assert.ok(r.failures.some((f) => f.check === 'transitions' && f.detail.includes('spent → held')))
})

test('a clamped stat that still shows +1 is reported as a dishonest delta', () => {
  const rules = { ...base, decisions: { n0: { a: { label: 'push', effects: [{ stat: 'voluntas', delta: 2 }] } } } }
  const r = audit(rules, derivePsyche, table)
  assert.equal(r.ok, false)
  assert.ok(r.failures.some((f) => f.check === 'honest-delta' && f.detail.includes('9 → 10')))
})

test('the PROTOTYPE working script passes all invariants today', async () => {
  const { psycheRules } = await import(rulesPath)
  const r = audit(psycheRules, derivePsyche)
  assert.equal(r.ok, true, JSON.stringify(r.failures))
  assert.equal(r.combos, 4)
  assert.equal(r.prefixes, 8)
})
