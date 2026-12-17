// In-memory SavePort: the unit-test store and the fallback when IndexedDB is unavailable.
// Same transaction rules as IndexedDB; nothing survives a reload.
import type { SlotId } from '../contracts/save'
import type { CommitRequest, Committed, Result, SavePort, Snapshot } from '../ports/save'
import { planCommit, planPoint, profileOf, targetSlot } from './commit'

export class MemorySaveStore implements SavePort {
  readonly durable = false
  readonly saves = new Map<string, unknown>()
  readonly backups = new Map<string, unknown>()
  profile: unknown = undefined

  async load(): Promise<Result<Snapshot>> {
    return { ok: true, value: { profile: structuredClone(this.profile), records: [...this.saves.values()].map((r) => structuredClone(r)) } }
  }

  async commit(req: CommitRequest): Promise<Result<Committed>> {
    if (req.signal?.aborted) return { ok: false, error: { code: 'unavailable' } }
    // Auto and quick slots depend on the profile, so resolve the slot before reading its row.
    const slot = targetSlot(profileOf(this.profile), req.target)
    const plan = planCommit(this.profile, this.saves.get(slot), req)
    if (!plan.ok) return plan
    const { record, profile, backup, committed } = plan.value
    if (backup !== undefined) this.backups.set(committed.slot, backup)
    this.saves.set(committed.slot, structuredClone(record))
    this.profile = structuredClone(profile)
    return { ok: true, value: committed }
  }

  async point(req: { lease: string; slot: SlotId }): Promise<Result<void>> {
    const plan = planPoint(this.profile, this.saves.get(req.slot), req)
    if (!plan.ok) return plan
    this.profile = plan.value
    return { ok: true, value: undefined }
  }

  async readBackup(slot: SlotId): Promise<Result<unknown>> {
    const row = this.backups.get(slot)
    return row === undefined ? { ok: false, error: { code: 'not-found' } } : { ok: true, value: structuredClone(row) }
  }
}
