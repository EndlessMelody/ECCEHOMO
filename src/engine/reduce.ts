// Pure game rules (P-001): the single owner of navigation, guards, epoch and seq.
import type { Graph } from '../contracts/graph'
import type { Command, Decision, RunState, Step } from '../contracts/runtime'
import { verifyRun } from './replay'

export const initialState: RunState = { phase: 'title', epoch: 0 }

const reject = (state: RunState, reason: 'stale' | 'guard' | 'invalid'): Step => ({
  next: state,
  effects: [{ type: 'REJECTED', reason }],
})

function enter(
  base: { epoch: number; runId: string; seq: number },
  nodeId: string,
  decisions: readonly Decision[],
  graph: Graph,
): Step {
  const ended = graph.nodes[nodeId].kind === 'end'
  return {
    next: { phase: ended ? 'finished' : 'playing', ...base, nodeId, decisions },
    effects: ended
      ? [{ type: 'NODE_ENTERED', nodeId }, { type: 'RUN_ENDED' }]
      : [{ type: 'NODE_ENTERED', nodeId }],
  }
}

export function reduce(state: RunState, command: Command, graph: Graph): Step {
  if (command.type === 'START') {
    if (state.phase !== 'title') return reject(state, 'guard')
    return enter({ epoch: state.epoch + 1, runId: command.runId, seq: 0 }, graph.entry, [], graph)
  }

  if (command.type === 'RESTORE') {
    // Allowed from any phase. A new epoch makes every stamp from before the load stale;
    // the saved run is accepted only if it is a real path through this graph.
    const check = verifyRun(graph, command.run)
    if (!check.ok) return reject(state, 'invalid')
    const { runId, nodeId, seq } = command.run
    return {
      next: { phase: check.ended ? 'finished' : 'playing', epoch: state.epoch + 1, runId, seq, nodeId, decisions: check.decisions },
      effects: [{ type: 'RESTORED', nodeId }],
    }
  }

  if (command.type === 'RETURN_TITLE') {
    if (state.phase === 'title') return reject(state, 'guard')
    if (command.epoch !== state.epoch) return reject(state, 'stale')
    return { next: { phase: 'title', epoch: state.epoch + 1 }, effects: [] }
  }

  if (state.phase === 'title') return reject(state, 'guard')
  if (
    command.runId !== state.runId ||
    command.epoch !== state.epoch ||
    command.seq !== state.seq ||
    command.nodeId !== state.nodeId
  ) {
    return reject(state, 'stale')
  }

  const node = graph.nodes[state.nodeId]
  const base = { epoch: state.epoch, runId: state.runId, seq: state.seq + 1 }

  if (command.type === 'ADVANCE') {
    if (node.kind !== 'line') return reject(state, 'guard')
    return enter(base, node.next, state.decisions, graph)
  }

  if (node.kind !== 'choice') return reject(state, 'guard')
  const option = node.options.find((o) => o.id === command.optionId)
  if (!option) return reject(state, 'guard')
  const decision = { seq: state.seq, nodeId: state.nodeId, optionId: option.id }
  return enter(base, option.next, [...state.decisions, decision], graph)
}
