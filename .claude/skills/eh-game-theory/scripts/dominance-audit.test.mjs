// Run: node --test .claude/skills/eh-game-theory/scripts/dominance-audit.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { audit, exitCodeFor, runAll, validate } from './dominance-audit.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const fixture = JSON.parse(readFileSync(join(here, 'fixtures', 'brass-key.json'), 'utf8'))
const plan = (id, path, outcome) => ({ id, path, outcome })

test('brass-key fixture is valid', () => {
  assert.deepEqual(validate(fixture), [])
})

test('base profiles: no stat is a payoff; ordinal tiers and first moves (PROTOTYPE)', () => {
  const r = audit(fixture)
  const by = Object.fromEntries(r.profiles.map((p) => [p.id, p]))
  assert.deepEqual(by.loyal.tiers, [['ba', 'bb'], ['aa', 'ab']])
  assert.deepEqual(by['truth-seeker'].tiers, [['aa'], ['ab', 'ba', 'bb']])
  assert.deepEqual(by['replay-optimizer'].tiers, [['aa'], ['ab'], ['ba', 'bb']])
  assert.deepEqual(by.loyal.firstMoves, ['q0:b'])
  assert.deepEqual(by['replay-optimizer'].firstMoves, ['q0:a'])
})

test('base: aa weakly dominates ab (horizon artefact); ba and bb tie for every profile', () => {
  const r = audit(fixture)
  assert.deepEqual(r.dominance, [{ dominant: 'aa', dominated: 'ab', kind: 'weak' }])
  assert.ok(!r.findings.some((f) => f.code === 'UNIVERSAL_BEST'))
  assert.deepEqual(r.findings.find((f) => f.code === 'DOMINATED').plans, ['ab'])
})

test('sensitivity: reading Fides as loyal reward moves the dominance to ba (R03 review F2)', () => {
  const v = runAll(fixture).variants.find((x) => x.id === 'loyal-reads-fides-as-reward')
  assert.deepEqual(v.dominance, [{ dominant: 'bb', dominated: 'ba', kind: 'weak' }])
})

test('sensitivity: a self-reliant player alone flips it to bb; both stat readers cancel out', () => {
  const vs = runAll(fixture).variants
  assert.deepEqual(vs.find((x) => x.id === 'add-self-reliant-player').findings.find((f) => f.code === 'DOMINATED').plans, ['bb'])
  assert.deepEqual(vs.find((x) => x.id === 'both-stat-readers').dominance, [])
})

test('sensitivity: completionist optimizer leaves ab dominated three ways', () => {
  const v = runAll(fixture).variants.find((x) => x.id === 'optimizer-is-completionist')
  assert.equal(v.dominance.filter((d) => d.dominated === 'ab').length, 3)
})

test('DR-ex1 check: rewarding the futile door only moves dominance onto prayer (bb)', () => {
  const proposal = JSON.parse(readFileSync(join(here, 'fixtures', 'brass-key-proposal.json'), 'utf8'))
  assert.deepEqual(validate(proposal), [])
  const r = runAll(proposal)
  assert.deepEqual(r.base.findings.find((f) => f.code === 'DOMINATED').plans, ['ab', 'bb'])
  assert.equal(exitCodeFor(r), 1)
})

test('UNIVERSAL_BEST and strict dominance are detected', () => {
  const model = {
    plans: [plan('x', [['n', 'x']], { s: 2, t: 2 }), plan('y', [['n', 'y']], { s: 1, t: 1 })],
    profiles: [{ id: 'p', lex: [{ attr: 's', dir: 'max' }] }, { id: 'q', lex: [{ attr: 't', dir: 'max' }] }],
  }
  const r = audit(model)
  assert.deepEqual(r.dominance, [{ dominant: 'x', dominated: 'y', kind: 'strict' }])
  assert.deepEqual(r.findings.find((f) => f.code === 'UNIVERSAL_BEST').plans, ['x'])
  assert.equal(exitCodeFor({ base: r }), 1)
})

test('explicit rank tiers and min direction work', () => {
  const model = {
    plans: [plan('x', [['n', 'x']], { cost: 3 }), plan('y', [['n', 'y']], { cost: 1 })],
    profiles: [{ id: 'cheap', lex: [{ attr: 'cost', dir: 'min' }] }, { id: 'r', rank: [['x'], ['y']] }],
  }
  const r = audit(model)
  assert.deepEqual(r.dominance, [])
  assert.equal(exitCodeFor({ base: r }), 0)
})

test('invalid input is rejected with reasons', () => {
  assert.ok(validate({ plans: [], profiles: [] }).length >= 2)
  const bad = { plans: [plan('x', [['n', 'x']], {}), plan('x', [['n', 'y']], {})], profiles: [{ id: 'p', lex: [{ attr: 's', dir: 'up' }] }] }
  const errs = validate(bad)
  assert.ok(errs.some((e) => e.includes('duplicate plan id')))
  assert.ok(errs.some((e) => e.includes('dir must be')))
  assert.ok(errs.some((e) => e.includes('lacks numeric s')))
})

test('CLI exit codes: 1 with findings, 2 on usage error', () => {
  const script = join(here, 'dominance-audit.mjs')
  const ok = spawnSync(process.execPath, [script, join(here, 'fixtures', 'brass-key.json')], { encoding: 'utf8' })
  assert.equal(ok.status, 1)
  assert.match(ok.stdout, /no equilibrium is computed/)
  const usage = spawnSync(process.execPath, [script], { encoding: 'utf8' })
  assert.equal(usage.status, 2)
})
