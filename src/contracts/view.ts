// What the UI sees and sends (P-001). The UI never touches RunState or Command.
import { z } from 'zod'
import type { Stamp } from './runtime'
import type { Settings, SettingsGroup } from './settings'

export type Intent =
  | { type: 'START' }
  | { type: 'ADVANCE'; at: Stamp }
  | { type: 'READ_ADVANCE'; at: Stamp }
  | { type: 'CHOOSE'; at: Stamp; optionId: string }
  | { type: 'RETURN_TITLE'; epoch: number }
  | { type: 'CONTINUE' }
  | { type: 'LOAD'; slot: string }
  | { type: 'SAVE'; slot: string; expectedRevision: number }
  | { type: 'QUICK_SAVE' }
  | { type: 'QUICK_LOAD' }

export type ViewModel =
  | { screen: 'title'; key: string }
  | { screen: 'dialogue'; key: string; at: Stamp; speaker: string; text: string }
  | { screen: 'choice'; key: string; at: Stamp; options: readonly { id: string; label: string }[] }
  | { screen: 'end'; key: string; epoch: number }

export type Dispatch = (intent: Intent) => void

/** One of the 16 save slots as the UI shows it. Text shown to the player comes from here, never from raw save data. */
export type SlotView = {
  slot: string
  kind: 'manual' | 'quick' | 'auto'
  state: 'empty' | 'valid' | 'invalid'
  revision: number
  savedAt?: string
  nodeId?: string
  seq?: number
  finished?: boolean
  problem?: string
  /** Profile-wide write order: the highest valid one is the most recent save. */
  writeSeq?: number
  /** The line the player was reading (already seen, so never a spoiler). */
  speaker?: string
  excerpt?: string
  /** Active play time of the run when it was saved, in milliseconds. */
  playMs?: number
}

/** Persistence state for the UI (P-002). Separate from ViewModel so a save never changes the screen key. */
export type ShellView = {
  /** The profile has been read; until then Continue is not shown. */
  ready: boolean
  canContinue: boolean
  titleSavePending: boolean
  /** Where Tiếp tục goes: the newest valid save the profile points at. */
  continueSlot: SlotView | null
  /** Saves exist but none of them can be loaded. */
  recovery: boolean
  saveState: 'idle' | 'saving' | 'saved' | 'error'
  /** Run seq of the last committed save in the current epoch (for tests and the status line). */
  savedSeq: number | null
  /** Set after a save or load completes; id changes once per announcement. */
  announce: { id: number; text: string; kind: 'save' | 'quick' | 'auto' | 'load' | 'missing' } | null
  durability: 'durable' | 'volatile'
  readOnly: boolean
  problem: string | null
  /** The current run has progress that is not in any save. */
  dirty: boolean
  slots: readonly SlotView[]
}

export type SaveFiles = {
  /** Portable JSON of the run in memory (works even when storage is unavailable). */
  exportCurrent(): Promise<string | null>
  exportSlot(slot: string): Promise<string | null>
  /** The stored row exactly as it is, for rescuing a damaged save. Never re-imported automatically. */
  exportRaw(slot: string): string | null
  /** Returns a message for the player. `bytes` is File.size, checked before the text is read. */
  importText(read: () => Promise<string>, bytes: number, slot: string, expectedRevision: number): Promise<string>
}

export type ReadingSnapshot = Readonly<{ text: string; complete: boolean }>
export type ReadingOverlay = 'save-dialog' | 'confirmation' | 'settings' | 'backlog' | 'system-menu' | 'extras' | 'info' | 'psyche'
/** Player's choice for the 3D cathedral (P-005). `auto` lets the device decide; `off` keeps the static backdrop. */
export const GraphicsQualitySchema = z.enum(['auto', 'high', 'medium', 'low', 'off'])
export type GraphicsQuality = z.infer<typeof GraphicsQualitySchema>
/** One line read, or the option the player chose (Phase III backlog). */
export type BacklogEntry = Readonly<{ key: string; kind: 'line' | 'choice'; speaker: string; text: string; nodeId: string }>
export type ReadingControlsSnapshot = Readonly<{
  auto: boolean
  /** Skip is on (toggled) or held (Ctrl). */
  skip: boolean
  skipHeld: boolean
  hudHidden: boolean
  systemReducedMotion: boolean
  settings: Settings
  backlog: readonly BacklogEntry[]
  /** The line on screen has been read before (Skip may pass it). */
  currentRead: boolean
}>

export type ReadingView = {
  connect(): () => void
  getSnapshot(): ReadingSnapshot
  subscribe(listener: () => void): () => void
  getControlsSnapshot(): ReadingControlsSnapshot
  subscribeControls(listener: () => void): () => void
  setOverlay(overlay: ReadingOverlay, open: boolean): void
  updateSettings<G extends SettingsGroup>(group: G, patch: Partial<Settings[G]>): boolean
  /** One group, or all groups. Never touches saves, read history or unlocks. */
  resetSettings(group?: SettingsGroup): void
  previewText(text: string): (elapsedMs: number) => ReadingSnapshot
  toggleAuto(): void
  toggleSkip(): void
  setSkipHeld(held: boolean): void
  setHudHidden(hidden: boolean): void
}

/** Eliora's inner state (Glass UI §5, Psyche). Derived from accepted decisions only; never saved. */
export type PsycheStatId = 'fides' | 'voluntas' | 'memoria'
export type PsycheStat = Readonly<{
  id: PsycheStatId
  /** Vietnamese name and its Latin gloss, e.g. Đức tin / Fides. */
  label: string
  latin: string
  value: number
  max: number
  /** Change made by the most recent decision that touched this stat. */
  lastDelta: number
  lastCause?: string
}>
export type PsycheItem = Readonly<{ id: string; label: string; count: number; state: string; note: string }>
export type PsycheMemory = Readonly<{ id: string; label: string; note: string; unlocked: boolean }>
export type PsycheView = Readonly<{
  character: string
  stats: readonly PsycheStat[]
  items: readonly PsycheItem[]
  memories: readonly PsycheMemory[]
  /** What each option of the choice on screen means for Eliora, keyed by option id. */
  offers: Readonly<Record<string, string>>
  /** Decisions that shaped the psyche so far, oldest first. */
  history: readonly string[]
}>

/** The slice of a session the UI may use. */
export type SessionView = {
  getView(): ViewModel
  /** Changes only when the run's accepted decisions or position change. */
  getPsyche(): PsycheView
  getShell(): ShellView
  subscribe(listener: () => void): () => void
  dispatch: Dispatch
  files: SaveFiles
  reading: ReadingView
}

/** What the environment layer (P-005) is told. It never sends anything back to the game. */
export type EnvironmentScene = 'title' | 'reading'
export type EnvironmentMood = 'innocence' | 'doubt' | 'revelation' | 'betrayal' | 'absolution'
/** Title menu item under the pointer or keyboard focus. */
export type EnvironmentFocus = 'none' | 'start' | 'continue' | 'load' | 'library' | 'settings'
/** Renderer overrides for the Custom graphics preset; each maps to a live renderer property. */
export type EnvironmentRenderer = Readonly<{ resolution: number; bloom: boolean; reflections: boolean }>
export type EnvironmentView = Readonly<{
  scene: EnvironmentScene
  mood: EnvironmentMood
  focus: EnvironmentFocus
  reducedMotion: boolean
  quality: GraphicsQuality
  renderer?: EnvironmentRenderer
  /** A modal layer covers the scene: render only when something changes (Glass UI §7). */
  occluded?: boolean
}>
