// What the UI sees and sends (P-001). The UI never touches RunState or Command.
import { z } from 'zod'
import type { Stamp } from './runtime'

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
}

/** Persistence state for the UI (P-002). Separate from ViewModel so a save never changes the screen key. */
export type ShellView = {
  /** The profile has been read; until then Continue is not shown. */
  ready: boolean
  canContinue: boolean
  /** Saves exist but none of them can be loaded. */
  recovery: boolean
  saveState: 'idle' | 'saving' | 'saved' | 'error'
  /** Run seq of the last committed save in the current epoch (for tests and the status line). */
  savedSeq: number | null
  /** Set only after a manual or quick save's transaction completes; id changes once per announcement. */
  announce: { id: number; text: string } | null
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
export type ReadingOverlay = 'save-dialog' | 'confirmation' | 'settings' | 'backlog' | 'system-menu'
/** Player's choice for the 3D cathedral (P-005). `auto` lets the device decide; `off` keeps the static backdrop. */
export const GraphicsQualitySchema = z.enum(['auto', 'high', 'medium', 'low', 'off'])
export type GraphicsQuality = z.infer<typeof GraphicsQualitySchema>
export type ReadingSettings = Readonly<{ speed: number; instant: boolean; reducedMotion: boolean; graphics: GraphicsQuality }>
export type BacklogEntry = Readonly<{ key: string; speaker: string; text: string }>
export type ReadingControlsSnapshot = Readonly<{
  auto: boolean
  hudHidden: boolean
  systemReducedMotion: boolean
  settings: ReadingSettings
  backlog: readonly BacklogEntry[]
}>

export type ReadingView = {
  connect(): () => void
  getSnapshot(): ReadingSnapshot
  subscribe(listener: () => void): () => void
  getControlsSnapshot(): ReadingControlsSnapshot
  subscribeControls(listener: () => void): () => void
  setOverlay(overlay: ReadingOverlay, open: boolean): void
  setSettings(patch: Partial<ReadingSettings>): void
  resetSettings(): void
  toggleAuto(): void
  setHudHidden(hidden: boolean): void
}

/** The slice of a session the UI may use. */
export type SessionView = {
  getView(): ViewModel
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
export type EnvironmentView = Readonly<{
  scene: EnvironmentScene
  mood: EnvironmentMood
  focus: EnvironmentFocus
  reducedMotion: boolean
  quality: GraphicsQuality
}>
