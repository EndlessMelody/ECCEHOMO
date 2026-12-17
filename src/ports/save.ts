// SavePort (§6, P-002): the atomic operations a save store must offer.
// Records come back unvalidated: the caller decodes them as untrusted data.
import type { SaveBody, SlotId } from '../contracts/save'

export type SaveError =
  | { code: 'conflict'; expected: number; actual: number }
  | { code: 'stale' }
  | { code: 'quota' }
  | { code: 'blocked' }
  | { code: 'unavailable'; detail?: string }
  | { code: 'corrupt'; detail: string }
  | { code: 'future-schema'; version: number }
  | { code: 'graph-mismatch' }
  | { code: 'too-large'; bytes: number }
  | { code: 'not-found' }
  | { code: 'read-only' }

export type Result<T> = { ok: true; value: T } | { ok: false; error: SaveError }

export type CommitTarget =
  | { kind: 'auto' }
  | { kind: 'quick' }
  | { kind: 'slot'; slot: SlotId; expectedRevision: number }

export type CommitRequest = {
  target: CommitTarget
  /** Cancels a pending transaction when a Load supersedes this write. */
  signal?: AbortSignal
  /** Writer identity for this epoch. A write whose lease is not the profile's current one is stale. */
  lease: string
  /** Take the lease first (the first write of a new epoch). */
  claim: boolean
  body: SaveBody
  sum: string
  savedAt: string
}

export type Committed = { slot: SlotId; revision: number; writeSeq: number }

export type Snapshot = { profile: unknown; records: unknown[] }

export interface SavePort {
  /** False for the in-memory fallback: nothing survives a reload. */
  readonly durable: boolean
  load(): Promise<Result<Snapshot>>
  /** One transaction: check lease and revision, back up the old row, write the slot and the Continue pointer. */
  commit(request: CommitRequest): Promise<Result<Committed>>
  /** Take the lease and point Continue at an existing slot (after Load/Continue). */
  point(request: { lease: string; slot: SlotId }): Promise<Result<void>>
  /** The previous version of a slot, if one was backed up. Unvalidated. */
  readBackup(slot: SlotId): Promise<Result<unknown>>
}
