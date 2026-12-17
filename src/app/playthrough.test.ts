// Task 1.6: drive the real reducer over all 4,096 masks of the seed-42017 fixture.
// The oracle walks the raw JSON independently of the engine.
import { describe, expect, it } from 'vitest'
import raw from '../content/mock/graph.json'
import { parseGraph } from '../contracts/graph'
import type { Command, RunState } from '../contracts/runtime'
import { initialState, reduce } from '../engine/reduce'

type RawNode = { kind: string; next?: string; options?: { id: string; next: string }[] }
const nodes = raw.nodes as Record<string, RawNode>
const graph = parseGraph(raw)
const MAX_STEPS = Object.keys(nodes).length + 1

/** Expected node sequence and decisions for a mask, from the raw fixture only. */
function oracle(mask: number) {
  const path: string[] = []
  const choices: { nodeId: string; optionId: string }[] = []
  let id = raw.entry
  while (path.length <= MAX_STEPS) {
    path.push(id)
    const node = nodes[id]
    if (node.kind === 'end') break
    if (node.kind === 'choice') {
      const option = node.options![(mask >> choices.length) & 1]
      choices.push({ nodeId: id, optionId: option.id })
      id = option.next
    } else {
      id = node.next!
    }
  }
  return { path, choices }
}

type Live = Extract<RunState, { phase: 'playing' | 'finished' }>

describe('full playthrough over every mask', () => {
  it('reaches end after 300 lines and 12 choices on all 4,096 routes', () => {
    let checked = 0
    for (let mask = 0; mask < 4096; mask++) {
      const expected = oracle(mask)
      let state = reduce(initialState, { type: 'START', runId: `R${mask}` }, graph).next as Live
      const visited = [state.nodeId]
      let lines = 0
      let k = 0
      for (let step = 0; state.phase === 'playing' && step < MAX_STEPS; step++) {
        const at = { runId: state.runId, epoch: state.epoch, seq: state.seq, nodeId: state.nodeId }
        const node = graph.nodes[state.nodeId]
        const command: Command = node.kind === 'choice'
          ? { type: 'CHOOSE', optionId: expected.choices[k++].optionId, ...at }
          : { type: 'ADVANCE', ...at }
        if (node.kind === 'line') lines++
        state = reduce(state, command, graph).next as Live
        visited.push(state.nodeId)
      }
      expect(state.phase).toBe('finished')
      expect(visited).toEqual(expected.path)
      expect(lines).toBe(300)
      expect(state.decisions.map(({ nodeId, optionId }) => ({ nodeId, optionId }))).toEqual(expected.choices)
      expect(state.decisions.map((d) => d.optionId)).toEqual(
        Array.from({ length: 12 }, (_, i) => ((mask >> i) & 1 ? 'b' : 'a')),
      )
      const endAt = { runId: state.runId, epoch: state.epoch, seq: state.seq, nodeId: state.nodeId }
      expect(reduce(state, { type: 'ADVANCE', ...endAt }, graph).next).toBe(state)
      checked++
    }
    expect(checked).toBe(4096)
  }, 120_000)
})
