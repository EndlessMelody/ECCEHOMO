// The decision part of a save transaction, shared by the memory and IndexedDB stores.
// Pure and synchronous, so it can run inside an IndexedDB transaction without awaiting anything else.
import { AUTO_SLOTS, emptyProfile, Profile, type Profile as ProfileT, type SlotId, type StoredSlot } from '../contracts/save'
import type { CommitRequest, CommitTarget, Committed, Result } from '../ports/save'

const countOf = (raw: unknown, key: 'revision' | 'writeSeq'): number => {
  const v = (raw as Record<string, unknown> | null | undefined)?.[key]
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0
}
export const revisionOf = (raw: unknown) => countOf(raw, 'revision')
export const writeSeqOf = (raw: unknown) => countOf(raw, 'writeSeq')

/** A damaged profile row is rebuilt, keeping write order above every stored row so Continue still finds the newest. */
export function profileOf(raw: unknown, records: readonly unknown[] = []): ProfileT {
  const parsed = Profile.safeParse(raw)
  if (parsed.success) return parsed.data
  return { ...emptyProfile(), writeSeq: Math.max(0, ...records.map(writeSeqOf)) }
}

export function targetSlot(profile: ProfileT, target: CommitTarget): SlotId {
  if (target.kind === 'auto') return AUTO_SLOTS[(profile.autoCursor + 1) % 3]
  if (target.kind === 'quick') return 'quick'
  return target.slot
}

export type Plan = { record: StoredSlot; profile: ProfileT; backup: unknown; committed: Committed }

export function planCommit(rawProfile: unknown, current: unknown, req: CommitRequest): Result<Plan> {
  const profile = profileOf(rawProfile)
  if (!req.claim && profile.leaseId !== req.lease) return { ok: false, error: { code: 'stale' } }
  const slot = targetSlot(profile, req.target)
  const actual = revisionOf(current)
  if (req.target.kind === 'slot' && actual !== req.target.expectedRevision) {
    return { ok: false, error: { code: 'conflict', expected: req.target.expectedRevision, actual } }
  }
  const writeSeq = profile.writeSeq + 1
  const revision = actual + 1
  const record: StoredSlot = { slot, revision, writeSeq, savedAt: req.savedAt, sum: req.sum, body: req.body }
  const next: ProfileT = {
    ...profile,
    writeSeq,
    autoCursor: req.target.kind === 'auto' ? (profile.autoCursor + 1) % 3 : profile.autoCursor,
    continue: { slot, writeSeq },
    leaseId: req.lease,
  }
  return { ok: true, value: { record, profile: next, backup: current, committed: { slot, revision, writeSeq } } }
}

export function planPoint(rawProfile: unknown, current: unknown, req: { lease: string; slot: SlotId }): Result<ProfileT> {
  if (current === undefined) return { ok: false, error: { code: 'not-found' } }
  const profile = profileOf(rawProfile)
  return { ok: true, value: { ...profile, leaseId: req.lease, continue: { slot: req.slot, writeSeq: writeSeqOf(current) } } }
}
