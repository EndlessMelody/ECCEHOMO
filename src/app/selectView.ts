import type { Graph } from '../contracts/graph'
import type { RunState } from '../contracts/runtime'
import type { ViewModel } from '../contracts/view'

export function selectView(state: RunState, graph: Graph): ViewModel {
  if (state.phase === 'title') return { screen: 'title', key: `title:${state.epoch}` }
  const key = `${state.runId}:${state.epoch}:${state.seq}`
  if (state.phase === 'finished') return { screen: 'end', key, epoch: state.epoch }
  const at = { runId: state.runId, epoch: state.epoch, seq: state.seq, nodeId: state.nodeId }
  const node = graph.nodes[state.nodeId]
  if (node.kind === 'line') return { screen: 'dialogue', key, at, speaker: node.speaker, text: node.text }
  if (node.kind === 'choice') {
    return { screen: 'choice', key, at, options: node.options.map(({ id, label }) => ({ id, label })) }
  }
  return { screen: 'end', key, epoch: state.epoch }
}
