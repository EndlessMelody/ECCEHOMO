// Composition root for one play session (P-001, P-002). The reducer decides navigation;
// XState only holds RunState and the last step, so there is one source of truth.
// Persistence reacts to steps and can only change the run by sending RESTORE through the reducer.
import { assign, createActor, setup } from 'xstate'
import { parseGraph } from '../contracts/graph'
import type { Command, RestoreRun, RunState, Step } from '../contracts/runtime'
import type { Intent, SessionView, ViewModel } from '../contracts/view'
import { initialState, reduce } from '../engine/reduce'
import type { SavePort } from '../ports/save'
import { sha256Hex } from '../storage/codec'
import { MemorySaveStore } from '../storage/memory'
import { createPersistence, type Meta, type PersistenceDeps } from './persistence'
import { createReadingController, type ReadingEnvironment } from './readingController'
import { selectView } from './selectView'

export type Session = SessionView & {
  getState(): RunState
  /** Best-effort autosave when the page is hidden. */
  flush(): void
  /** Resolves when queued saves have finished (tests). */
  idle(): Promise<void>
  dispose(): void
}

export type SessionDeps = {
  /** Parsed graph object, or the raw text (preferred in the app: hashed byte for byte). */
  graph?: unknown
  graphText?: string
  newRunId: () => string
  /** Writer identity for leases; one per page load. */
  sessionId?: string
  save?: SavePort
  meta?: Partial<Meta>
  now?: () => string
  writer?: Promise<boolean>
  channel?: PersistenceDeps['channel']
  reading?: ReadingEnvironment
}

export function createSession(deps: SessionDeps): Session {
  const text = deps.graphText ?? JSON.stringify(deps.graph)
  const graph = parseGraph(deps.graphText !== undefined ? JSON.parse(deps.graphText) : deps.graph)
  const graphHash = sha256Hex(text)
  graphHash.catch(() => {}) // reported through persistence when it is awaited

  const machine = setup({
    types: {
      context: {} as { run: RunState; last: Step },
      events: {} as { type: 'COMMAND'; command: Command },
    },
  }).createMachine({
    context: { run: initialState, last: { next: initialState, effects: [] } },
    on: {
      COMMAND: {
        actions: assign(({ context, event }) => {
          const step = reduce(context.run, event.command, graph)
          return { run: step.next, last: step }
        }),
      },
    },
  })

  const actor = createActor(machine).start()
  const getState = () => actor.getSnapshot().context.run

  // One notification per dispatch, however many parts changed.
  const listeners = new Set<() => void>()
  let batching = false
  let pending = false
  const emit = () => {
    if (batching) { pending = true; return }
    for (const l of [...listeners]) l()
  }

  const reading = createReadingController(
    deps.reading ?? { clock: { now: () => performance.now() } },
    (at) => dispatch({ type: 'READ_ADVANCE', at }),
  )
  let cachedState: RunState | undefined
  let cachedView: ViewModel | undefined
  const getView = (): ViewModel => {
    const state = getState()
    if (state !== cachedState) {
      cachedState = state
      cachedView = selectView(state, graph)
    }
    return cachedView!
  }

  // Playtime: active (unpaused) reading time since the run began, continued from a loaded save.
  let playBase = 0
  let playMark = reading.activeNow()
  const playMs = () => playBase + reading.activeNow() - playMark

  const send = (command: Command): Step => {
    const previous = getState()
    const choice = command.type === 'CHOOSE' ? getView() : null
    actor.send({ type: 'COMMAND', command })
    const step = actor.getSnapshot().context.last
    if (command.type === 'START' && step.next !== previous) { playBase = 0; playMark = reading.activeNow() }
    if (step.next !== previous) {
      if (command.type === 'CHOOSE' && choice?.screen === 'choice') reading.noteChoice(choice, command.optionId)
      const transition = command.type === 'START' || command.type === 'RESTORE' ? 'reset'
        : command.type === 'ADVANCE' ? 'advance' : undefined
      reading.show(getView(), transition)
    }
    return step
  }

  const persistence = createPersistence({
    port: deps.save ?? new MemorySaveStore(),
    graph,
    graphHash,
    meta: { buildId: 'dev', contentVersion: `mock-${graph.seed}`, locale: 'vi', ...deps.meta },
    now: deps.now ?? (() => new Date().toISOString()),
    sessionId: deps.sessionId ?? crypto.randomUUID(),
    writer: deps.writer ?? Promise.resolve(true),
    channel: deps.channel,
    getState,
    restore: (run: RestoreRun, activeMs: number) => {
      const step = send({ type: 'RESTORE', run })
      const next = step.next
      if (!step.effects.some((e) => e.type === 'RESTORED') || next.phase === 'title') return null
      playBase = activeMs
      playMark = reading.activeNow()
      return next
    },
    onChange: emit,
    playMs,
    autosave: () => reading.getControlsSnapshot().settings.gameplay.autosave,
  })

  const toCommand = (intent: Intent): Command | null => {
    switch (intent.type) {
      case 'START': return { type: 'START', runId: deps.newRunId() }
      case 'READ_ADVANCE':
      case 'ADVANCE': return { type: 'ADVANCE', ...intent.at }
      case 'CHOOSE': return { type: 'CHOOSE', optionId: intent.optionId, ...intent.at }
      case 'RETURN_TITLE': return { type: 'RETURN_TITLE', epoch: intent.epoch }
      default: return null
    }
  }

  function dispatch(intent: Intent) {
    if (intent.type === 'READ_ADVANCE' && !reading.advance(intent.at)) return
    if (intent.type === 'CHOOSE' && reading.isPaused()) return
    batching = true
    pending = false
    try {
      switch (intent.type) {
        case 'CONTINUE': persistence.continue(); break
        case 'LOAD': persistence.load(intent.slot); break
        case 'QUICK_LOAD': persistence.quickLoad(); break
        case 'SAVE': persistence.save(intent.slot, intent.expectedRevision); break
        case 'QUICK_SAVE': persistence.quickSave(); break
        default: {
          const command = toCommand(intent)!
          const prev = getState()
          const step = send(command)
          persistence.onStep(prev, step.next, step.effects)
        }
      }
    } finally {
      batching = false
    }
    if (pending) emit()
  }

  return {
    getState,
    getView,
    getShell: persistence.getShell,
    files: persistence.files,
    reading,
    dispatch,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    flush: () => persistence.flush(),
    idle: () => persistence.idle(),
    dispose: () => { reading.dispose(); listeners.clear(); actor.stop() },
  }
}
