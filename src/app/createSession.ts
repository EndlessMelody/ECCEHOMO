// Composition root for one play session (P-001). The reducer decides navigation;
// XState only holds RunState and applies reduce, so there is one source of truth.
import { assign, createActor, setup } from 'xstate'
import { parseGraph } from '../contracts/graph'
import type { Command, RunState } from '../contracts/runtime'
import type { Intent, SessionView, ViewModel } from '../contracts/view'
import { initialState, reduce } from '../engine/reduce'
import { selectView } from './selectView'

export type Session = SessionView & { getState(): RunState; dispose(): void }

export function createSession(deps: { graph: unknown; newRunId: () => string }): Session {
  const graph = parseGraph(deps.graph)

  const machine = setup({
    types: {
      context: {} as { run: RunState },
      events: {} as { type: 'COMMAND'; command: Command },
    },
  }).createMachine({
    context: { run: initialState },
    on: {
      COMMAND: { actions: assign({ run: ({ context, event }) => reduce(context.run, event.command, graph).next }) },
    },
  })

  const actor = createActor(machine).start()
  const getState = () => actor.getSnapshot().context.run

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

  const toCommand = (intent: Intent): Command => {
    switch (intent.type) {
      case 'START': return { type: 'START', runId: deps.newRunId() }
      case 'ADVANCE': return { type: 'ADVANCE', ...intent.at }
      case 'CHOOSE': return { type: 'CHOOSE', optionId: intent.optionId, ...intent.at }
      case 'RETURN_TITLE': return { type: 'RETURN_TITLE', epoch: intent.epoch }
    }
  }

  return {
    getState,
    getView,
    dispatch: (intent) => actor.send({ type: 'COMMAND', command: toCommand(intent) }),
    subscribe: (listener) => {
      const sub = actor.subscribe(() => listener())
      return () => sub.unsubscribe()
    },
    dispose: () => actor.stop(),
  }
}
