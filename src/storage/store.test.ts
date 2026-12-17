// P-002 2.2: SavePort rules on the in-memory store (the IndexedDB store shares commit.ts; it is covered by E2E).
import { describe, expect, it } from 'vitest'
import type { SaveBody } from '../contracts/save'
import type { CommitRequest, CommitTarget } from '../ports/save'
import { canonicalJson, sha256Hex } from './codec'
import { MemorySaveStore } from './memory'
import { pickContinue, readSlots } from './selectors'

const HASH = '2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981'
const body = (nodeId: string, seq: number): SaveBody => ({
  schemaVersion: 1, buildId: 'dev', contentVersion: 'mock-42017', graphHash: HASH, seed: 42017, locale: 'vi',
  run: { runId: 'R1', nodeId, seq, flags: {}, decisions: [], activeMs: 0 },
})
async function req(target: CommitTarget, b: SaveBody, lease = 'L1', claim = false): Promise<CommitRequest> {
  return { target, lease, claim, body: b, sum: await sha256Hex(canonicalJson(b)), savedAt: '2026-12-17T10:00:00.000Z' }
}
const checks = { graphHash: HASH, verifyRun: () => null }
const slots = async (store: MemorySaveStore) => {
  const snap = await store.load()
  if (!snap.ok) throw new Error('load failed')
  return readSlots(snap.value, checks)
}

describe('memory SavePort', () => {
  it('an empty profile has 16 empty slots and no Continue', async () => {
    const s = await slots(new MemorySaveStore())
    expect(s.slots).toHaveLength(16)
    expect(s.slots.every((x) => x.state === 'empty')).toBe(true)
    expect(pickContinue(s)).toBeNull()
  })

  it('auto saves rotate auto-0 -> 1 -> 2 -> 0 and never touch manual or quick', async () => {
    const store = new MemorySaveStore()
    await store.commit(await req({ kind: 'slot', slot: 'manual-01', expectedRevision: 0 }, body('q0', 20), 'L1', true))
    const used: string[] = []
    for (let i = 0; i < 5; i++) {
      const r = await store.commit(await req({ kind: 'auto' }, body(`m0.${i}`, i)))
      if (r.ok) used.push(r.value.slot)
    }
    expect(used).toEqual(['auto-0', 'auto-1', 'auto-2', 'auto-0', 'auto-1'])
    const s = await slots(store)
    expect(s.slots.filter((x) => x.kind === 'auto' && x.state === 'valid')).toHaveLength(3)
    expect(s.slots.find((x) => x.slot === 'manual-01')).toMatchObject({ state: 'valid', revision: 1 })
    expect(s.slots.find((x) => x.slot === 'quick')?.state).toBe('empty')
    expect(pickContinue(s)?.slot).toBe('auto-1')
  })

  it('a manual save with the wrong expected revision is a conflict and changes nothing', async () => {
    const store = new MemorySaveStore()
    await store.commit(await req({ kind: 'slot', slot: 'manual-02', expectedRevision: 0 }, body('q0', 20), 'L1', true))
    const before = structuredClone([...store.saves.entries()])
    const r = await store.commit(await req({ kind: 'slot', slot: 'manual-02', expectedRevision: 0 }, body('b0.0', 21)))
    expect(r).toEqual({ ok: false, error: { code: 'conflict', expected: 0, actual: 1 } })
    expect([...store.saves.entries()]).toEqual(before)
  })

  it('overwriting backs up the previous row', async () => {
    const store = new MemorySaveStore()
    await store.commit(await req({ kind: 'slot', slot: 'manual-03', expectedRevision: 0 }, body('q0', 20), 'L1', true))
    await store.commit(await req({ kind: 'slot', slot: 'manual-03', expectedRevision: 1 }, body('b0.0', 21)))
    const backup = await store.readBackup('manual-03')
    expect(backup.ok && (backup.value as { revision: number }).revision).toBe(1)
  })

  it('a writer whose lease was taken over is stale and cannot move Continue', async () => {
    const store = new MemorySaveStore()
    await store.commit(await req({ kind: 'auto' }, body('b0.3', 24), 'L1', true))
    await store.commit(await req({ kind: 'slot', slot: 'manual-01', expectedRevision: 0 }, body('q0', 20), 'L1'))
    expect((await store.point({ lease: 'L2', slot: 'manual-01' })).ok).toBe(true)
    const late = await store.commit(await req({ kind: 'auto' }, body('b0.4', 25), 'L1'))
    expect(late).toEqual({ ok: false, error: { code: 'stale' } })
    expect(pickContinue(await slots(store))?.slot).toBe('manual-01')
  })

  it('newest save damaged: Continue falls back by write order and the damaged row is kept (S05)', async () => {
    const store = new MemorySaveStore()
    for (let i = 0; i < 4; i++) await store.commit(await req({ kind: 'auto' }, body(`m0.${i}`, i), 'L1', i === 0))
    // auto-0 now holds the newest save (writeSeq 4); damage it.
    const row = store.saves.get('auto-0') as { body: SaveBody }
    row.body.run.nodeId = 'tampered'
    const s = await slots(store)
    expect(s.slots.find((x) => x.slot === 'auto-0')).toMatchObject({ state: 'invalid', error: { code: 'corrupt' } })
    expect(pickContinue(s)).toMatchObject({ slot: 'auto-2', writeSeq: 3 })
    expect(store.saves.has('auto-0')).toBe(true)
  })

  it('newer schema, other graph and failed path check are invalid, not deleted', async () => {
    const store = new MemorySaveStore()
    await store.commit(await req({ kind: 'auto' }, body('m0.0', 0), 'L1', true))
    ;(store.saves.get('auto-0') as { body: { schemaVersion: number } }).body.schemaVersion = 2
    expect((await slots(store)).slots[13]).toMatchObject({ slot: 'auto-0', state: 'invalid', error: { code: 'future-schema', version: 2 } })

    const other = new MemorySaveStore()
    await other.commit(await req({ kind: 'auto' }, { ...body('m0.0', 0), graphHash: 'e'.repeat(64) }, 'L1', true))
    expect((await slots(other)).slots[13].error).toEqual({ code: 'graph-mismatch' })

    const s = await readSlots((await other.load() as { ok: true; value: never }).value, { graphHash: 'e'.repeat(64), verifyRun: () => 'bad path' })
    expect(s.slots[13]).toMatchObject({ state: 'invalid', error: { code: 'corrupt', detail: 'bad path' } })
  })

  it('a damaged profile row is rebuilt and Continue still finds the newest save', async () => {
    const store = new MemorySaveStore()
    for (let i = 0; i < 2; i++) await store.commit(await req({ kind: 'auto' }, body(`m0.${i}`, i), 'L1', i === 0))
    store.profile = { junk: true }
    expect(pickContinue(await slots(store))?.slot).toBe('auto-1')
  })
})
