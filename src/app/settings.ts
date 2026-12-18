// The one settings store (Phase III). Reads the persisted record once, synchronously, so the first
// render already uses the player's choices; writes are best effort and never block play.
// Decoding is field by field: missing values merge with defaults, bad values recover alone,
// v1 ({ v: 1, graphics }) migrates forward and an unknown future version falls back to defaults.
import { PreferencesV1 } from '../contracts/preferences'
import {
  BINDABLE_ACTIONS, KeyChord, SETTINGS_GROUPS, SETTINGS_VERSION, Settings, defaultSettings,
  type BindableAction, type SettingsGroup, type SettingsV2,
} from '../contracts/settings'
import type { PreferencesPort } from '../ports/preferences'

type Shape = Record<string, { safeParse(value: unknown): { success: boolean; data?: unknown } }>

function decodeGroup<G extends SettingsGroup>(group: G, raw: unknown): Settings[G] {
  const fallback = defaultSettings[group] as Record<string, unknown>
  if (group === 'controls') return { bindings: decodeBindings((raw as { bindings?: unknown } | null)?.bindings) } as Settings[G]
  const shape = (Settings.shape[group] as unknown as { shape: Shape }).shape
  const source = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(fallback)) {
    const parsed = shape[key].safeParse(source[key])
    out[key] = parsed.success ? parsed.data : fallback[key]
  }
  return out as Settings[G]
}

function decodeBindings(raw: unknown): Settings['controls']['bindings'] {
  const source = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const out = {} as Record<BindableAction, KeyChord[]>
  const seen = new Set<string>()
  for (const action of BINDABLE_ACTIONS) {
    const value = source[action]
    const keys = Array.isArray(value) && value.length <= 2 && value.every((k) => KeyChord.safeParse(k).success)
      ? value as KeyChord[] : defaultSettings.controls.bindings[action]
    // A chord bound twice is a conflict: keep the first action's claim, drop the later duplicate.
    out[action] = keys.filter((k) => !seen.has(k))
    for (const k of out[action]) seen.add(k)
  }
  return out
}

export function decodeSettings(raw: unknown): Settings {
  const v1 = PreferencesV1.safeParse(raw)
  if (v1.success) return { ...defaultSettings, graphics: { ...defaultSettings.graphics, preset: v1.data.graphics } }
  if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== SETTINGS_VERSION) return defaultSettings
  const record = raw as Record<string, unknown>
  return Object.fromEntries(SETTINGS_GROUPS.map((g) => [g, decodeGroup(g, record[g])])) as Settings
}

export function encodeSettings(settings: Settings): SettingsV2 {
  return { v: SETTINGS_VERSION, ...settings }
}

/** Reveal speed in graphemes per second for a 0–100 setting. */
export const revealRate = (speed: number) => Math.round(15 + (Math.min(100, Math.max(0, speed)) * 75) / 100)
/** Multiplier on reading time before Auto advances: 0 → ×0.5, 50 → ×1, 100 → ×2. */
export const autoFactor = (delay: number) => 2 ** ((Math.min(100, Math.max(0, delay)) - 50) / 50)

export type SettingsStore = ReturnType<typeof createSettingsStore>

export function createSettingsStore(port?: PreferencesPort) {
  let current: Settings = port ? decodeSettings(port.read()) : defaultSettings
  const listeners = new Set<() => void>()

  function commit(next: Settings) {
    if (next === current) return
    current = next
    port?.write(encodeSettings(next))
    for (const listener of [...listeners]) listener()
  }

  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    /** Rejects the whole patch if any value is invalid; returns whether anything changed. */
    update<G extends SettingsGroup>(group: G, patch: Partial<Settings[G]>): boolean {
      const merged = { ...current[group], ...patch }
      const parsed = Settings.shape[group].safeParse(merged)
      if (!parsed.success) return false
      if (Object.keys(patch).every((k) => Object.is((current[group] as Record<string, unknown>)[k], (merged as Record<string, unknown>)[k]))) return false
      commit({ ...current, [group]: group === 'controls' ? { bindings: decodeBindings((merged as Settings['controls']).bindings) } : merged })
      return true
    },
    /** One group, or every group. Saves, read history and unlocks live elsewhere and are never touched. */
    reset(group?: SettingsGroup) {
      commit(group ? { ...current, [group]: defaultSettings[group] } : defaultSettings)
    },
  }
}
