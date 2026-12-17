// Turn a raw store snapshot into the 16 slots and the Continue target (P-002).
import { SLOT_IDS, slotKind, type Profile, type SavedRun, type SaveV1, type SlotId } from '../contracts/save'
import type { SaveError, Snapshot } from '../ports/save'
import { decodeRecord } from './codec'
import { profileOf, revisionOf, writeSeqOf } from './commit'

export type SlotState = {
  slot: SlotId
  kind: 'manual' | 'quick' | 'auto'
  state: 'empty' | 'valid' | 'invalid'
  /** Current revision, also for a damaged row, so it can still be overwritten with an explicit confirm. */
  revision: number
  writeSeq: number
  save?: SaveV1
  error?: SaveError
  /** Raw row as stored, kept for "download the damaged save". */
  raw?: unknown
}

export type Slots = { profile: Profile; slots: SlotState[] }

export type Checks = {
  graphHash: string
  /** The path check (engine/replay), injected so storage does not import the engine. */
  verifyRun: (run: SavedRun) => string | null
}

export async function readSlots(snapshot: Snapshot, checks: Checks): Promise<Slots> {
  const bySlot = new Map<string, unknown>()
  for (const raw of snapshot.records) {
    const slot = (raw as { slot?: unknown } | null)?.slot
    if (typeof slot === 'string' && (SLOT_IDS as readonly string[]).includes(slot)) bySlot.set(slot, raw)
  }
  const slots = await Promise.all(
    SLOT_IDS.map(async (slot): Promise<SlotState> => {
      const base = { slot, kind: slotKind(slot) }
      const raw = bySlot.get(slot)
      if (raw === undefined) return { ...base, state: 'empty', revision: 0, writeSeq: 0 }
      const meta = { revision: revisionOf(raw), writeSeq: writeSeqOf(raw), raw }
      let decoded
      try {
        decoded = await decodeRecord(raw, checks.graphHash)
      } catch (e) {
        return { ...base, ...meta, state: 'invalid', error: { code: 'unavailable', detail: String(e) } }
      }
      if (!decoded.ok) return { ...base, ...meta, state: 'invalid', error: decoded.error }
      const pathError = checks.verifyRun(decoded.value.save.run)
      if (pathError) return { ...base, ...meta, state: 'invalid', error: { code: 'corrupt', detail: pathError } }
      return { ...base, ...meta, state: 'valid', save: decoded.value.save }
    }),
  )
  return { profile: profileOf(snapshot.profile, snapshot.records), slots }
}

/**
 * Continue = the slot the profile points at, if it is valid. Otherwise the valid slot with the
 * highest profile-wide write order (never savedAt, which follows the clock). Damaged rows are kept.
 */
export function pickContinue({ profile, slots }: Slots): SlotState | null {
  const valid = slots.filter((s) => s.state === 'valid')
  const pointed = profile.continue && valid.find((s) => s.slot === profile.continue!.slot)
  if (pointed) return pointed
  return valid.reduce<SlotState | null>((best, s) => (!best || s.writeSeq > best.writeSeq ? s : best), null)
}
