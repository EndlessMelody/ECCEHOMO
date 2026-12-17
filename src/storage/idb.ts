// IndexedDB SavePort through idb (§10, P-002). DB `eccehomo` v1: saves, profile, saveBackups.
// checkpoints, read, history and outbox are added in later phases with a version bump.
import { openDB, type IDBPDatabase } from 'idb'
import type { SlotId } from '../contracts/save'
import type { CommitRequest, Committed, Result, SaveError, SavePort, Snapshot } from '../ports/save'
import { planCommit, planPoint, profileOf, targetSlot } from './commit'

export const DB_NAME = 'eccehomo'
export const DB_VERSION = 1
const STORES = ['saves', 'profile', 'saveBackups'] as const
function abort(tx: { abort(): void }) {
  try {
    tx.abort()
  } catch {
    // The browser may already have completed or aborted the transaction.
  }
}

const PROFILE_ID = 'default'

function toError(e: unknown): SaveError {
  const name = (e as { name?: string } | null)?.name
  if (name === 'QuotaExceededError') return { code: 'quota' }
  return { code: 'unavailable', detail: name ?? 'unknown' }
}

export type IdbEvents = {
  /** Another tab wants a newer DB version: this connection has been closed. */
  onVersionChange?: () => void
  /** An older connection in another tab blocks the upgrade. */
  onBlocked?: () => void
}

export class IdbSaveStore implements SavePort {
  readonly durable = true
  private db: Promise<IDBPDatabase> | null = null
  private readonly events: IdbEvents

  constructor(events: IdbEvents = {}) {
    this.events = events
  }

  private open(): Promise<IDBPDatabase> {
    this.db ??= openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('saves', { keyPath: 'slot' }).createIndex('byWriteSeq', 'writeSeq')
          db.createObjectStore('profile', { keyPath: 'profileId' })
          db.createObjectStore('saveBackups', { keyPath: 'slot' })
        }
      },
      blocked: () => this.events.onBlocked?.(),
      blocking: () => {
        void this.db?.then((db) => db.close())
        this.db = null
        this.events.onVersionChange?.()
      },
      terminated: () => { this.db = null },
    }).catch((e) => {
      this.db = null
      throw e
    })
    return this.db
  }

  async load(): Promise<Result<Snapshot>> {
    try {
      const tx = (await this.open()).transaction(['saves', 'profile'], 'readonly')
      const [records, profile] = await Promise.all([tx.objectStore('saves').getAll(), tx.objectStore('profile').get(PROFILE_ID)])
      await tx.done
      return { ok: true, value: { profile, records } }
    } catch (e) {
      return { ok: false, error: toError(e) }
    }
  }

  async commit(req: CommitRequest): Promise<Result<Committed>> {
    try {
      // Payload and checksum were prepared by the caller; nothing below awaits anything but this transaction.
      const tx = (await this.open()).transaction(STORES, 'readwrite', { durability: 'strict' })
      const done = tx.done
      void done.catch(() => {}) // An individual request can reject before we await transaction completion.
      const cancel = () => abort(tx)
      req.signal?.addEventListener('abort', cancel, { once: true })
      try {
        if (req.signal?.aborted) {
          cancel()
          await done
        }
        const profileRaw = await tx.objectStore('profile').get(PROFILE_ID)
        const slot = targetSlot(profileOf(profileRaw), req.target)
        const current = await tx.objectStore('saves').get(slot)
        const plan = planCommit(profileRaw, current, req)
        if (!plan.ok) {
          cancel()
          await done.catch(() => {})
          return plan
        }
        const { record, profile, backup, committed } = plan.value
        if (backup !== undefined) await tx.objectStore('saveBackups').put(backup)
        await tx.objectStore('saves').put(record)
        await tx.objectStore('profile').put(profile)
        await done
        return { ok: true, value: committed }
      } catch (e) {
        cancel()
        await done.catch(() => {})
        throw e
      } finally {
        req.signal?.removeEventListener('abort', cancel)
      }
    } catch (e) {
      return { ok: false, error: toError(e) }
    }
  }

  async point(req: { lease: string; slot: SlotId }): Promise<Result<void>> {
    try {
      const tx = (await this.open()).transaction(['saves', 'profile'], 'readwrite', { durability: 'strict' })
      const [profileRaw, current] = await Promise.all([tx.objectStore('profile').get(PROFILE_ID), tx.objectStore('saves').get(req.slot)])
      const plan = planPoint(profileRaw, current, req)
      if (!plan.ok) {
        tx.abort()
        await tx.done.catch(() => {})
        return plan
      }
      await tx.objectStore('profile').put(plan.value)
      await tx.done
      return { ok: true, value: undefined }
    } catch (e) {
      return { ok: false, error: toError(e) }
    }
  }

  async readBackup(slot: SlotId): Promise<Result<unknown>> {
    try {
      const row = await (await this.open()).get('saveBackups', slot)
      return row === undefined ? { ok: false, error: { code: 'not-found' } } : { ok: true, value: row }
    } catch (e) {
      return { ok: false, error: toError(e) }
    }
  }
}
