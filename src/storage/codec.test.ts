// P-002 2.5: import/export boundary on SAMPLE payloads (S07).
import { describe, expect, it } from 'vitest'
import { MAX_IMPORT_BYTES, type SaveBody } from '../contracts/save'
import { canonicalJson, decodePortable, encodePortable, findUnsafe, sha256Hex } from './codec'

const HASH = '2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981'
const body = (): SaveBody => ({
  schemaVersion: 1, buildId: 'dev', contentVersion: 'mock-42017', graphHash: HASH, seed: 42017, locale: 'vi',
  run: { runId: 'R1', nodeId: 'b0.0', seq: 21, flags: { met: true }, decisions: [{ nodeId: 'q0', optionId: 'b' }], activeMs: 0 },
})
const file = async (save: unknown, extra: object = {}) =>
  JSON.stringify({ format: 'eccehomo-save', schemaVersion: 1, checksum: await sha256Hex(canonicalJson(save)), save, ...extra })

describe('portable save codec (SAMPLE)', () => {
  it('round-trips a valid save', async () => {
    expect(await decodePortable(await encodePortable(body()), HASH)).toEqual({ ok: true, value: body() })
  })

  it('canonical JSON ignores key order', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 1, e: 0 }] } })).toBe('{"a":{"c":[3,{"e":0,"f":1}],"d":2},"b":1}')
  })

  it('rejects files over 2 MiB, measured in bytes', async () => {
    const text = 'ă'.repeat(MAX_IMPORT_BYTES / 2 + 1)
    expect(text.length).toBeLessThan(MAX_IMPORT_BYTES)
    expect(await decodePortable(text, HASH)).toEqual({ ok: false, error: { code: 'too-large', bytes: MAX_IMPORT_BYTES + 2 } })
  })

  it('rejects (not strips) __proto__ and constructor in flags', async () => {
    const proto = (await file(body())).replace('"met":true', '"__proto__":{"unlocked":true},"met":true')
    expect(await decodePortable(proto, HASH)).toMatchObject({ ok: false, error: { code: 'corrupt', detail: 'forbidden key __proto__' } })
    const ctor = (await file(body())).replace('"met":true', '"constructor":1')
    expect(await decodePortable(ctor, HASH)).toMatchObject({ ok: false, error: { code: 'corrupt' } })
    expect(findUnsafe(JSON.parse('{"a":{"b":{"c":{"d":{"e":{"f":{"g":{"h":{"i":1}}}}}}}}}'))).toBe('nested too deeply')
  })

  it.each([
    ['broken JSON', async () => '{"format":', 'corrupt'],
    ['future schema', async () => (await file(body())).replace('"schemaVersion":1,"buildId"', '"schemaVersion":2,"buildId"'), 'future-schema'],
    ['checksum mismatch', async () => (await file(body())).replace('"seq":21', '"seq":22'), 'corrupt'],
    ['another graph', async () => file({ ...body(), graphHash: 'e'.repeat(64) }), 'graph-mismatch'],
    ['slot/revision/savedAt smuggled in', async () => file({ ...body(), slot: 'manual-01', revision: 999999, savedAt: '2099-01-01T00:00:00.000Z' }), 'corrupt'],
    ['extra envelope field', async () => file(body(), { consent: true }), 'corrupt'],
  ])('rejects %s', async (_, make, code) => {
    expect(await decodePortable(await make(), HASH)).toMatchObject({ ok: false, error: { code } })
  })

  it('export never contains slot, revision, savedAt or unknown fields', async () => {
    const text = await encodePortable(body())
    expect(Object.keys(JSON.parse(text).save).sort()).toEqual(['buildId', 'contentVersion', 'graphHash', 'locale', 'run', 'schemaVersion', 'seed'])
  })
})
