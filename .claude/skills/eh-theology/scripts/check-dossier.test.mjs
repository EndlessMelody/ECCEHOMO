// Run: node --test .claude/skills/eh-theology/scripts/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkText, loadFailedSources, REQUIRED } from './check-dossier.mjs'

const example = readFileSync(fileURLToPath(new URL('../assets/theology-dossier.john19.example.md', import.meta.url)), 'utf8')

const row = (over = {}) => {
  const base = Object.fromEntries(REQUIRED.map((k) => [k, 'x']))
  Object.assign(base, { row_id: 'D-t-01', layer: 'invented-ritual', interpretation: 'INTERPRETATION: a', counterreading: 'INTERPRETATION: b', tradition_notes: 'UNKNOWN: none', agency_effect: 'INTERPRETATION: c', blame_gate: 'n/a: none', sources: 'R05-S01' }, over)
  return `## D-t-01 · test\n\n| Field | Value |\n|---|---|\n${Object.entries(base).filter(([, v]) => v !== null).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n`
}

test('filled John 19 example passes', () => {
  const r = checkText(example, loadFailedSources())
  assert.deepEqual(r.problems, [])
  assert.equal(r.rows, 6)
})

test('clean row passes', () => assert.deepEqual(checkText(row()).problems, []))

test('missing field fails', () => {
  assert.match(checkText(row({ fictional_divergence: null })).problems.join(), /missing field fictional_divergence/)
})

test('unlabeled interpretation fails', () => {
  assert.match(checkText(row({ interpretation: 'she defers' })).problems.join(), /interpretation lacks/)
})

test('Psyche row without PROTOTYPE fails', () => {
  assert.match(checkText(row({ character_belief: 'Eliora believes' })).problems.join(), /PROTOTYPE/)
})

test('blood cry without PASS gate fails (rejected worked example)', () => {
  assert.match(checkText(row({ interpretation: 'INTERPRETATION: đám đông hô máu hắn đổ trên đầu chúng tôi' })).problems.join(), /blame-risk/)
})

test('FAIL gate always reported', () => {
  assert.match(checkText(row({ blame_gate: 'FAIL: crowd' })).problems.join(), /blame_gate is FAIL/)
})

test('empty file reports no rows', () => assert.match(checkText('# nothing').problems.join(), /no dossier rows/))

test('citing a failed source fails', () => {
  assert.match(checkText(row({ sources: 'R05-S22' }), new Set(['R05-S22'])).problems.join(), /cites failed source R05-S22/)
})

test('real failed list includes R05-S22', () => assert.ok(loadFailedSources().has('R05-S22')))

test('unlabeled tradition_notes fails', () => {
  assert.match(checkText(row({ tradition_notes: 'Jewish concern is blame' })).problems.join(), /tradition_notes lacks/)
})
