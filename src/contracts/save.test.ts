import { describe, expect, it } from 'vitest'
import { PortableSave, Profile, SaveBody, SaveV1, SLOT_IDS, SlotId, slotKind } from './save'

const HASH = '2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981'
const body = (): SaveBody => ({
  schemaVersion: 1, buildId: 'dev', contentVersion: 'mock-42017', graphHash: HASH, seed: 42017, locale: 'vi',
  run: { runId: 'R1', nodeId: 'b0.0', seq: 21, flags: {}, decisions: [{ nodeId: 'q0', optionId: 'b' }], activeMs: 0 },
})

describe('save schemas (SAMPLE data)', () => {
  it('accepts a valid SaveV1 and portable envelope', () => {
    expect(SaveV1.safeParse({ ...body(), slot: 'auto-0', revision: 1, savedAt: '2026-12-17T10:00:00.000Z' }).success).toBe(true)
    expect(PortableSave.safeParse({ format: 'eccehomo-save', schemaVersion: 1, checksum: HASH, save: body() }).success).toBe(true)
  })

  it('has 16 slots: manual-01..12, quick, auto-0..2', () => {
    expect(SLOT_IDS).toHaveLength(16)
    for (const s of SLOT_IDS) expect(SlotId.safeParse(s).success).toBe(true)
    for (const s of ['manual-13', 'manual-00', 'manual-1', 'auto-3', 'Quick']) expect(SlotId.safeParse(s).success).toBe(false)
    expect([slotKind('manual-03'), slotKind('quick'), slotKind('auto-2')]).toEqual(['manual', 'quick', 'auto'])
  })

  it.each([
    ['extra field', { ...body(), extra: 1 }],
    ['future schemaVersion', { ...body(), schemaVersion: 2 }],
    ['fractional seq', { ...body(), run: { ...body().run, seq: 1.5 } }],
    ['unsafe seq', { ...body(), run: { ...body().run, seq: 2 ** 53 } }],
    ['negative activeMs', { ...body(), run: { ...body().run, activeMs: -1 } }],
    ['513 decisions', { ...body(), run: { ...body().run, decisions: Array.from({ length: 513 }, () => ({ nodeId: 'q0', optionId: 'a' })) } }],
    ['257 flags', { ...body(), run: { ...body().run, flags: Object.fromEntries(Array.from({ length: 257 }, (_, i) => [`f${i}`, true])) } }],
    ['constructor flag', { ...body(), run: { ...body().run, flags: { constructor: 1 } } }],
    ['object flag value', { ...body(), run: { ...body().run, flags: { a: { b: 1 } } } }],
    ['HTML locale', { ...body(), locale: '<img onerror=x>' }],
    ['URL buildId', { ...body(), buildId: 'https://x.test/a' }],
    ['short hash', { ...body(), graphHash: 'abc' }],
  ])('rejects %s', (_, value) => {
    expect(SaveBody.safeParse(value).success).toBe(false)
  })

  it('portable saves cannot carry slot, revision or savedAt', () => {
    const save = { ...body(), slot: 'manual-01', revision: 999999, savedAt: '2099-01-01T00:00:00.000Z' }
    expect(PortableSave.safeParse({ format: 'eccehomo-save', schemaVersion: 1, checksum: HASH, save }).success).toBe(false)
  })

  it('profile pointer and lease are typed', () => {
    expect(Profile.safeParse({ profileId: 'default', writeSeq: 3, autoCursor: 0, continue: { slot: 'auto-0', writeSeq: 3 }, leaseId: 'L' }).success).toBe(true)
    expect(Profile.safeParse({ profileId: 'other', writeSeq: 0, autoCursor: 0, continue: null, leaseId: null }).success).toBe(false)
  })
})
