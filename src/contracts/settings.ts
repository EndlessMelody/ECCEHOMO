// Player settings (Phase III): one versioned record, six groups. Schemas and defaults only.
// v2 supersedes PreferencesV1 ({ v: 1, graphics }) under the same storage key; v1 migrates forward.
// Each field recovers on its own: a bad or missing value falls back to its default, never the whole record.
import { z } from 'zod'

export const SETTINGS_VERSION = 2

/** Keyboard actions the player can rebind. Esc (close topmost / system menu) and the mouse stay fixed. */
export const BINDABLE_ACTIONS = ['advance', 'backlog', 'hideUi', 'auto', 'skipHold', 'quickSave', 'quickLoad', 'settings'] as const
export type BindableAction = (typeof BINDABLE_ACTIONS)[number]

/** A key chord as the input layer normalises it: optional `Shift+` / `Alt+`, then a key name (`A`, `Space`, `Enter`, `Control`). */
export const KeyChord = z.string().regex(/^(Shift\+)?(Alt\+)?([A-Z0-9]|Space|Enter|Backspace|Control|Arrow(Up|Down|Left|Right)|Page(Up|Down)|Home|End|F([1-9]|1[0-2]))$/)
export type KeyChord = z.infer<typeof KeyChord>

const pct = (min: number, max: number) => z.number().int().min(min).max(max)

export const TextSettings = z.object({
  /** 0–100: maps onto 15–90 graphemes per second. */
  speed: pct(0, 100),
  instant: z.boolean(),
  /** 0–100: how long Auto waits after a line; 50 is the reading-time baseline. */
  autoDelay: pct(0, 100),
  fontScale: pct(80, 160),
  family: z.enum(['serif', 'sans']),
  weight: z.enum(['regular', 'bold']),
  lineHeight: z.number().min(1.3).max(2),
  boxOpacity: pct(20, 100),
  shadow: z.boolean(),
  nameColor: z.enum(['rose', 'gold', 'ivory', 'lavender']),
  reveal: z.enum(['typewriter', 'fade']),
  width: z.enum(['narrow', 'standard', 'wide']),
})

/** No audio engine exists yet (media.json is empty): the group is reserved, with nothing to control. */
export const AudioSettings = z.object({})

export const GraphicsPresetSchema = z.enum(['auto', 'high', 'medium', 'low', 'off', 'custom'])
export type GraphicsPreset = z.infer<typeof GraphicsPresetSchema>

export const GraphicsSettings = z.object({
  preset: GraphicsPresetSchema,
  /** Custom only: render resolution as a percentage of the device pixel ratio. */
  resolution: pct(50, 175),
  bloom: z.boolean(),
  reflections: z.boolean(),
})

export const GameplaySettings = z.object({
  stopSkipAtChoices: z.boolean(),
  autoAfterChoice: z.boolean(),
  autosave: z.boolean(),
  confirmQuickSave: z.boolean(),
  confirmQuickLoad: z.boolean(),
  confirmLeave: z.boolean(),
  quickMenu: z.enum(['compact', 'expanded', 'minimal']),
  quickMenuAutoHide: z.boolean(),
  /** Seconds before the quick menu fades while reading. */
  quickMenuDelay: z.number().int().min(3).max(5),
})

export const ControlSettings = z.object({
  bindings: z.object(Object.fromEntries(BINDABLE_ACTIONS.map((a) => [a, z.array(KeyChord).max(2)])) as Record<BindableAction, z.ZodArray<typeof KeyChord>>),
})

export const AccessibilitySettings = z.object({
  reducedMotion: z.boolean(),
  highContrast: z.boolean(),
  uiScale: pct(80, 140),
  persistentQuickMenu: z.boolean(),
  strongFocus: z.boolean(),
  staticBackground: z.boolean(),
})

export const Settings = z.object({
  text: TextSettings,
  audio: AudioSettings,
  graphics: GraphicsSettings,
  gameplay: GameplaySettings,
  controls: ControlSettings,
  accessibility: AccessibilitySettings,
})
export type Settings = z.infer<typeof Settings>
export type SettingsGroup = keyof Settings
export const SETTINGS_GROUPS: readonly SettingsGroup[] = ['text', 'audio', 'graphics', 'gameplay', 'controls', 'accessibility']

export const SettingsV2 = Settings.extend({ v: z.literal(SETTINGS_VERSION) })
export type SettingsV2 = z.infer<typeof SettingsV2>

export const defaultBindings: Record<BindableAction, KeyChord[]> = {
  advance: ['Space', 'Enter'],
  backlog: ['L'],
  hideUi: ['H'],
  auto: ['A'],
  skipHold: ['Control'],
  quickSave: ['Q'],
  quickLoad: ['Shift+Q'],
  settings: ['S'],
}

export const defaultSettings: Settings = {
  text: {
    speed: 33, instant: false, autoDelay: 50, fontScale: 100, family: 'serif', weight: 'regular',
    lineHeight: 1.62, boxOpacity: 60, shadow: true, nameColor: 'rose', reveal: 'typewriter', width: 'standard',
  },
  audio: {},
  graphics: { preset: 'auto', resolution: 100, bloom: true, reflections: false },
  gameplay: {
    stopSkipAtChoices: true, autoAfterChoice: false, autosave: true,
    confirmQuickSave: true, confirmQuickLoad: true, confirmLeave: true,
    quickMenu: 'compact', quickMenuAutoHide: true, quickMenuDelay: 4,
  },
  controls: { bindings: defaultBindings },
  accessibility: {
    reducedMotion: false, highContrast: false, uiScale: 100, persistentQuickMenu: false, strongFocus: false, staticBackground: false,
  },
}
