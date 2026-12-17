// Runtime contracts for P-001: commands, run state and effects (types only).

/** Identifies the exact view a command was issued from; any mismatch makes the command stale. */
export type Stamp = { runId: string; epoch: number; seq: number; nodeId: string }

export type Command =
  | { type: 'START'; runId: string }
  | ({ type: 'ADVANCE' } & Stamp)
  | ({ type: 'CHOOSE'; optionId: string } & Stamp)
  | { type: 'RETURN_TITLE'; epoch: number }
  | { type: 'RESTORE'; run: RestoreRun }

export type Decision = { seq: number; nodeId: string; optionId: string }

/** The part of a run a save carries (§10). Epoch is never saved; decision seq is rebuilt on restore. */
export type RestoreRun = {
  runId: string
  nodeId: string
  seq: number
  decisions: readonly { nodeId: string; optionId: string }[]
}

export type RunState =
  | { phase: 'title'; epoch: number }
  | {
      phase: 'playing' | 'finished'
      epoch: number
      runId: string
      seq: number
      nodeId: string
      decisions: readonly Decision[]
    }

export type Effect =
  | { type: 'NODE_ENTERED'; nodeId: string }
  | { type: 'RUN_ENDED' }
  | { type: 'RESTORED'; nodeId: string }
  | { type: 'REJECTED'; reason: 'stale' | 'guard' | 'invalid' }

export type Step = { next: RunState; effects: readonly Effect[] }
