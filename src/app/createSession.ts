// Composition root for one play session (P-001, P-002). The reducer decides navigation;
// XState only holds RunState and the last step, so there is one source of truth.
// Persistence reacts to steps and can only change the run by sending RESTORE through the reducer.
import { assign, createActor, setup } from 'xstate'
import { parseGraph } from '../contracts/graph'
import type { Command, RestoreRun, RunState, Step } from '../contracts/runtime'
import type { Intent, PsycheView, SessionView, ViewModel } from '../contracts/view'
import { psycheRules } from '../content/psyche'
import { initialState, reduce } from '../engine/reduce'
import type { SavePort } from '../ports/save'
import { sha256Hex } from '../storage/codec'
import { MemorySaveStore } from '../storage/memory'
import { createMediaEffects, type MediaEnvironment } from './mediaEffects'
import { createPersistence, type Meta, type PersistenceDeps } from './persistence'
import { checkPsycheRules, derivePsyche } from './psyche'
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
  media?: MediaEnvironment
  /** Psyche content mapping; defaults to src/content/psyche.ts. */
  psyche?: typeof psycheRules
}

export function createSession(deps: SessionDeps): Session {
  const text = deps.graphText ?? JSON.stringify(deps.graph)
  const graph = parseGraph(deps.graphText !== undefined ? JSON.parse(deps.graphText) : deps.graph)
  const graphHash = sha256Hex(text)
  graphHash.catch(() => {}) // reported through persistence when it is awaited
  // Psyche rules are checked against this graph once; an unknown node or option is dropped, never guessed.
  const psyche = checkPsycheRules(deps.psyche ?? psycheRules, graph)
  if (psyche.dropped.length) console.warn('Psyche rules without a matching choice:', psyche.dropped.join(', '))

  const readingEnvironment = deps.reading ?? { clock: { now: () => performance.now() } }
  const reading = createReadingController(readingEnvironment, (at) => dispatch({ type: 'READ_ADVANCE', at }))
  const media = deps.media && createMediaEffects(graph, {
    activeNow: reading.activeNow,
    isPaused: reading.isPaused,
    subscribePause: reading.subscribePause,
    scheduleDelay: readingEnvironment.scheduleDelay,
  }, deps.media)
  let releaseMedia: (() => void) | undefined
  let disposed = false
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
          if (step.next !== context.run) releaseMedia = media?.retire(step.next)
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

  let psycheState: RunState | undefined
  let psycheView: PsycheView | undefined
  const getPsyche = (): PsycheView => {
    const state = getState()
    if (state !== psycheState || !psycheView) {
      psycheState = state
      const view = getView()
      psycheView = derivePsyche(psyche.rules, state.phase === 'title' ? [] : state.decisions,
        view.screen === 'choice' ? { nodeId: view.at.nodeId, options: view.options } : undefined)
    }
    return psycheView
  }

  // Playtime: active (unpaused) reading time since the run began, continued from a loaded save.
  let playBase = 0
  let playMark = reading.activeNow()
  const playMs = () => playBase + reading.activeNow() - playMark

  const send = (command: Command, restoredPlayMs?: number): Step => {
    const previous = getState()
    const choice = command.type === 'CHOOSE' ? getView() : null
    actor.send({ type: 'COMMAND', command })
    const step = actor.getSnapshot().context.last
    if (step.next !== previous) {
      const enteredAt = reading.activeNow()
      const release = releaseMedia
      releaseMedia = undefined
      release?.()
      if (command.type === 'START' || restoredPlayMs !== undefined) {
        playBase = restoredPlayMs ?? 0
        playMark = enteredAt
      }
      if (disposed) return step
      if (command.type === 'CHOOSE' && choice?.screen === 'choice') reading.noteChoice(choice, command.optionId)
      const transition = command.type === 'START' || command.type === 'RESTORE' ? 'reset'
        : command.type === 'ADVANCE' ? 'advance' : undefined
      reading.show(getView(), transition)
      media?.enter(step, enteredAt)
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
      const step = send({ type: 'RESTORE', run }, activeMs)
      return step.effects.some((e) => e.type === 'RESTORED') && step.next.phase !== 'title' ? step.next : null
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

  // Synchronous callbacks can produce input while an accepted transition is publishing.
  // Drain those intents only after the current transition and its effects are installed.
  let draining = false
  const intents: Intent[] = []
  function dispatch(intent: Intent) {
    if (disposed) return
    intents.push(intent)
    if (draining) return
    draining = true
    try {
      for (let i = 0; i < intents.length && !disposed; i++) handleIntent(intents[i])
    } finally {
      intents.length = 0
      draining = false
    }
  }

  function handleIntent(intent: Intent) {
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
    getPsyche,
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
    dispose: () => {
      if (disposed) return
      disposed = true
      const release = releaseMedia
      releaseMedia = undefined
      release?.()
      media?.dispose()
      reading.dispose()
      listeners.clear()
      actor.stop()
    },
  }
}
