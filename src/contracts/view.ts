// What the UI sees and sends (P-001). The UI never touches RunState or Command.
import type { Stamp } from './runtime'

export type Intent =
  | { type: 'START' }
  | { type: 'ADVANCE'; at: Stamp }
  | { type: 'CHOOSE'; at: Stamp; optionId: string }
  | { type: 'RETURN_TITLE'; epoch: number }

export type ViewModel =
  | { screen: 'title'; key: string }
  | { screen: 'dialogue'; key: string; at: Stamp; speaker: string; text: string }
  | { screen: 'choice'; key: string; at: Stamp; options: readonly { id: string; label: string }[] }
  | { screen: 'end'; key: string; epoch: number }

export type Dispatch = (intent: Intent) => void

/** The slice of a session the UI may use. */
export type SessionView = {
  getView(): ViewModel
  subscribe(listener: () => void): () => void
  dispatch: Dispatch
}
