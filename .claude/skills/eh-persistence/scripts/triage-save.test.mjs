// node --test .claude/skills/eh-persistence/scripts/triage-save.test.mjs
// Synthetic SAMPLE data only (mock graph hash from CLAUDE.md T01; no user saves).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import * as T from './triage-save.mjs'

const { canonicalJson, sha256Hex, triage } = T
const HASH = '2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981'
const body = () => ({
  schemaVersion: 1, buildId: 'dev', contentVersion: 'mock-42017', graphHash: HASH, seed: 42017, locale: 'vi',
  run: { runId: 'R1', nodeId: 'b0.0', seq: 21, flags: {}, decisions: [{ nodeId: 'q0', optionId: 'b' }], activeMs: 0 },
})
/** Portable file whose checksum is recomputed for whatever body it gets (an attacker can always do this). */
const portable = (b = body(), indent = 2) => JSON.stringify({ format: 'eccehomo-save', schemaVersion: 1, checksum: sha256Hex(canonicalJson(b)), save: b }, null, indent)
const stored = (b = body()) => JSON.stringify({ slot: 'quick', revision: 2, writeSeq: 7, savedAt: '2026-12-18T10:00:00.000Z', sum: sha256Hex(canonicalJson(b)), body: b })

test('mirrored constants equal src/contracts/save.ts (drift guard)', () => {
  const src = readFileSync(fileURLToPath(new URL('../../../../src/contracts/save.ts', import.meta.url)), 'utf8')
  const num = (name) => src.match(new RegExp(`export const ${name} = ([^\\n]+)`))[1].trim()
  assert.equal(num('MAX_IMPORT_BYTES'), '2 * 1024 * 1024'); assert.equal(T.MAX_IMPORT_BYTES, 2 * 1024 * 1024)
  assert.equal(Number(num('MAX_DECISIONS')), T.MAX_DECISIONS)
  assert.equal(Number(num('MAX_FLAGS')), T.MAX_FLAGS)
  assert.equal(Number(num('MAX_SEQ').replace(/_/g, '')), T.MAX_SEQ)
  assert.equal(Number(num('MAX_JSON_DEPTH')), T.MAX_JSON_DEPTH)
  assert.ok(src.includes(`['__proto__', 'constructor', 'prototype']`))
  for (const re of [T.RE.slot, T.RE.token, T.RE.hex64, T.RE.flagKey]) assert.ok(src.includes(`/${re.source}/`), `regex ${re.source} not in save.ts`)
  for (const s of ['seed: z.number().int().min(0).max(0xffffffff)', "z.enum(['vi', 'en'])", 'optionId: z.string().min(1).max(64)', 'z.string().max(256)'])
    assert.ok(src.includes(s), `save.ts no longer contains ${s}`)
})

test('canonical JSON ignores key order', () => {
  assert.equal(canonicalJson({ b: 1, a: [{ d: 1, c: 2 }] }), canonicalJson({ a: [{ c: 2, d: 1 }], b: 1 }))
})

test('schema-ok portable file and stored row', () => {
  assert.equal(triage(portable(), HASH).verdict, 'schema-ok')
  const r = triage(stored(), HASH)
  assert.deepEqual([r.verdict, r.kind], ['schema-ok', 'stored'])
})

test('each failure class maps to one verdict', () => {
  assert.equal(triage('{not json', HASH).verdict, 'not-json')
  assert.equal(triage('x'.repeat(2 * 1024 * 1024 + 1), HASH).verdict, 'too-large')
  assert.equal(triage(portable().replace('"flags": {}', '"flags": {"__proto__": true}'), HASH).verdict, 'unsafe')
  assert.equal(triage(portable({ ...body(), schemaVersion: 2 }), HASH).verdict, 'future-schema')
  assert.equal(triage(portable().replace('"seq": 21', '"seq": 22'), HASH).verdict, 'checksum-mismatch')
  assert.equal(triage(portable(), 'e'.repeat(64)).verdict, 'graph-mismatch')
  assert.equal(triage('{"hello":1}', HASH).verdict, 'unknown-shape')
  assert.equal(triage(JSON.stringify({ format: 'eccehomo-save', schemaVersion: 1, checksum: 'x', save: {} }), HASH).verdict, 'malformed')
})

// R11 review F5, crafted input a: recomputed checksum over a body the app's Zod schema rejects.
test('regression F5-a: recomputed checksum does not make an invalid body schema-ok', () => {
  const crafted = { ...body(), seed: -1, locale: 'xx', extra: true,
    run: { ...body().run, seq: -5, activeMs: 'lots', flags: { 'Bad Key': 1 }, decisions: [{ nodeId: 'q0' }] } }
  const r = triage(portable(crafted), HASH)
  assert.equal(r.verdict, 'malformed')
  // Each violation alone is also rejected.
  const one = (patch, runPatch = {}) => triage(portable({ ...body(), ...patch, run: { ...body().run, ...runPatch } }), HASH).verdict
  assert.equal(one({}, { seq: -5 }), 'malformed')
  assert.equal(one({ extra: true }), 'malformed')
  assert.equal(one({}, { extra: 1 }), 'malformed')
  assert.equal(one({ seed: -1 }), 'malformed')
  assert.equal(one({ locale: 'xx' }), 'malformed')
  assert.equal(one({}, { flags: { 'Bad Key': 1 } }), 'malformed')
  assert.equal(one({}, { activeMs: 'lots' }), 'malformed')
  assert.equal(one({}, { decisions: [{ nodeId: 'q0' }] }), 'malformed')
  assert.equal(one({}, { seq: 100_001 }), 'malformed')
})

// R11 review F5, crafted input d: 20 000 decisions against MAX_DECISIONS = 512, valid checksum.
test('regression F5-d: decisions over MAX_DECISIONS are malformed; 512 is accepted', () => {
  const many = (n) => ({ ...body(), run: { ...body().run, decisions: Array.from({ length: n }, () => ({ nodeId: 'q0', optionId: 'a' })) } })
  const r = triage(portable(many(20_000), 0), HASH)
  assert.deepEqual([r.verdict, r.detail], ['malformed', 'run.decisions: 20000 > 512'])
  assert.equal(triage(portable(many(513), 0), HASH).verdict, 'malformed')
  assert.equal(triage(portable(many(512), 0), HASH).verdict, 'schema-ok')
})

// R11 review F6: control characters in untrusted strings cannot forge an output line.
test('regression F6: node id with CR, LF and ANSI escapes is quoted in the output', () => {
  const evil = 'q0\u001b[2K\rschema-ok: node FORGED\nsecond line'
  const r = triage(portable({ ...body(), run: { ...body().run, nodeId: evil } }), HASH)
  assert.equal(r.verdict, 'schema-ok') // nodeId is a free string in the schema; replay would reject it in the app
  assert.ok(!/[\r\n\u001b]/.test(r.detail), r.detail)
  const k = triage(portable({ ...body(), run: { ...body().run, flags: { 'x\ny': 1 } } }), HASH)
  assert.equal(k.verdict, 'malformed'); assert.ok(!/[\r\n]/.test(k.detail))
})

test('CLI exit codes: 0 schema-ok, 1 rejected, 2 usage; size checked before reading', () => {
  const dir = mkdtempSync(join(tmpdir(), 'r12-triage-'))
  const good = join(dir, 'good.json'); writeFileSync(good, portable())
  const bad = join(dir, 'bad.json'); writeFileSync(bad, portable().replace('"seq": 21', '"seq": 22'))
  const big = join(dir, 'big.json'); writeFileSync(big, 'x'.repeat(2 * 1024 * 1024 + 1))
  const cli = fileURLToPath(new URL('./triage-save.mjs', import.meta.url))
  const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8' })
  const ok = run(good, '--graph-hash', HASH)
  assert.equal(ok.status, 0); assert.match(ok.stdout, /^schema-ok: node "b0\.0", seq 21, 1 decisions \(route not replayed\)/)
  assert.equal(run(bad, '--graph-hash', HASH).status, 1)
  const b = run(big); assert.equal(b.status, 1); assert.match(b.stdout, /^too-large: 2097153 bytes/)
  assert.equal(run().status, 2)
  assert.equal(run(join(dir, 'missing.json')).status, 2)
})
