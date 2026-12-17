// SaveV1 (§10) and the records the save store keeps (P-002). Schemas only.
import { z } from 'zod'

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024
export const MAX_DECISIONS = 512
export const MAX_FLAGS = 256
export const MAX_SEQ = 100_000
export const MAX_JSON_DEPTH = 8
/** Keys that must never be accepted from untrusted JSON. Zod's record drops `__proto__` silently, so callers scan first. */
export const FORBIDDEN_KEYS: readonly string[] = ['__proto__', 'constructor', 'prototype']

export const MANUAL_SLOTS = Array.from({ length: 12 }, (_, i) => `manual-${String(i + 1).padStart(2, '0')}`)
export const AUTO_SLOTS = ['auto-0', 'auto-1', 'auto-2'] as const
export const SLOT_IDS = [...MANUAL_SLOTS, 'quick', ...AUTO_SLOTS] as const

export const SlotId = z.string().regex(/^(manual-(0[1-9]|1[0-2])|quick|auto-[0-2])$/)
export type SlotId = z.infer<typeof SlotId>
export const slotKind = (slot: SlotId): 'manual' | 'quick' | 'auto' =>
  slot === 'quick' ? 'quick' : slot.startsWith('auto-') ? 'auto' : 'manual'

const Count = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
export const SaveToken = z.string().regex(/^[A-Za-z0-9._-]{1,64}$/)
const Hex64 = z.string().regex(/^[0-9a-f]{64}$/)
const NodeId = z.string().min(1).max(128)

const FlagKey = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/).refine((k) => !FORBIDDEN_KEYS.includes(k), 'forbidden key')
const FlagValue = z.union([z.boolean(), z.number(), z.string().max(256)])

export const SavedDecision = z.strictObject({ nodeId: NodeId, optionId: z.string().min(1).max(64) })

export const SavedRun = z.strictObject({
  runId: z.string().min(1).max(64),
  nodeId: NodeId,
  seq: Count.max(MAX_SEQ),
  flags: z.record(FlagKey, FlagValue).refine((f) => Object.keys(f).length <= MAX_FLAGS, 'too many flags'),
  decisions: z.array(SavedDecision).max(MAX_DECISIONS),
  activeMs: Count,
})
export type SavedRun = z.infer<typeof SavedRun>

/** The portable part of a save: everything except where and when it was stored. */
export const SaveBody = z.strictObject({
  schemaVersion: z.literal(1),
  buildId: SaveToken,
  contentVersion: SaveToken,
  graphHash: Hex64,
  seed: z.number().int().min(0).max(0xffffffff),
  locale: z.enum(['vi', 'en']),
  run: SavedRun,
})
export type SaveBody = z.infer<typeof SaveBody>

/** SaveV1 as §10 defines it: the body plus the slot, revision and time assigned by the store. */
export const SaveV1 = SaveBody.extend({
  slot: SlotId,
  revision: Count.min(1),
  savedAt: z.iso.datetime(),
})
export type SaveV1 = z.infer<typeof SaveV1>

/** One row of the `saves` (and `saveBackups`) store. `sum` is SHA-256 of the canonical body. */
export const StoredSlot = z.strictObject({
  slot: SlotId,
  revision: Count.min(1),
  writeSeq: Count.min(1),
  savedAt: z.iso.datetime(),
  sum: Hex64,
  body: z.unknown(),
})
export type StoredSlot = z.infer<typeof StoredSlot>

/** The single `profile` row: profile-wide write order, auto rotation and the Continue pointer. */
export const Profile = z.strictObject({
  profileId: z.literal('default'),
  writeSeq: Count,
  autoCursor: z.number().int().min(0).max(2),
  continue: z.strictObject({ slot: SlotId, writeSeq: Count }).nullable(),
  leaseId: z.string().max(128).nullable(),
})
export type Profile = z.infer<typeof Profile>
export const emptyProfile = (): Profile => ({ profileId: 'default', writeSeq: 0, autoCursor: 2, continue: null, leaseId: null })

/** Export/import file. Never carries slot, revision, savedAt, consent, outbox or tokens. */
export const PortableSave = z.strictObject({
  format: z.literal('eccehomo-save'),
  schemaVersion: z.literal(1),
  checksum: Hex64,
  save: SaveBody,
})
export type PortableSave = z.infer<typeof PortableSave>
