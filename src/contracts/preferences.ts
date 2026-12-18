// Device records that outlive a visit (P-005, Phase III). Separate from SaveV1 and the save profile row:
// they hold no progress and must never block or invalidate a save.
// Settings v2 (contracts/settings.ts) is stored under PREFERENCES_KEY; PreferencesV1 is kept to migrate from.
import { z } from 'zod'
import { GraphicsQualitySchema } from './view'

export const PREFERENCES_KEY = 'eccehomo.preferences'
export const PREFERENCES_VERSION = 1

export const PreferencesV1 = z.object({
  v: z.literal(PREFERENCES_VERSION),
  graphics: GraphicsQualitySchema,
})
export type PreferencesV1 = z.infer<typeof PreferencesV1>

/** Lines the player has read, keyed by stable graph node id (never by text). Drives Skip. */
export const READ_HISTORY_KEY = 'eccehomo.read'
export const MAX_READ_NODES = 20_000
export const ReadHistoryV1 = z.object({
  v: z.literal(1),
  nodes: z.array(z.string().min(1).max(128)).max(MAX_READ_NODES),
})
export type ReadHistoryV1 = z.infer<typeof ReadHistoryV1>
