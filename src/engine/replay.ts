// Pure check that a saved run is a real path through the graph (P-002).
// Walks `seq` steps from entry; seq goes up by exactly one per accepted
// ADVANCE or CHOOSE, so a genuine run always lands on its nodeId.
import type { Graph } from '../contracts/graph'
import type { Decision, RestoreRun } from '../contracts/runtime'

export type ReplayResult =
  | { ok: true; decisions: Decision[]; ended: boolean }
  | { ok: false; reason: string }

export function verifyRun(graph: Graph, run: RestoreRun): ReplayResult {
  if (!Number.isSafeInteger(run.seq) || run.seq < 0) return { ok: false, reason: 'seq is not a step count' }
  const decisions: Decision[] = []
  let id = graph.entry
  for (let step = 0; step < run.seq; step++) {
    const node = graph.nodes[id]
    if (node.kind === 'end') return { ok: false, reason: `run ends at step ${step}, before seq ${run.seq}` }
    if (node.kind === 'line') {
      id = node.next
      continue
    }
    const d = run.decisions[decisions.length]
    if (!d) return { ok: false, reason: `missing decision at ${id}` }
    if (d.nodeId !== id) return { ok: false, reason: `decision for ${d.nodeId} found at ${id}` }
    const option = node.options.find((o) => o.id === d.optionId)
    if (!option) return { ok: false, reason: `unknown option ${d.optionId} at ${id}` }
    decisions.push({ seq: step, nodeId: id, optionId: option.id })
    id = option.next
  }
  if (id !== run.nodeId) return { ok: false, reason: `path ends at ${id}, save says ${run.nodeId}` }
  if (decisions.length !== run.decisions.length) return { ok: false, reason: 'unused decisions' }
  return { ok: true, decisions, ended: graph.nodes[id].kind === 'end' }
}
