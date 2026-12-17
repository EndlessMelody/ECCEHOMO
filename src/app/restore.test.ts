// P-002 2.1: verifyRun accepts every genuine state of the seed-42017 fixture and nothing else.
import { describe, expect, it } from 'vitest'
import raw from '../content/mock/graph.json'
import { parseGraph } from '../contracts/graph'
import type { RestoreRun } from '../contracts/runtime'
import { verifyRun } from '../engine/replay'

const graph = parseGraph(raw)

/** Independent oracle: every (nodeId, seq, decisions) a run with this mask passes through. */
function states(mask: number): RestoreRun[] {
  const out: RestoreRun[] = []
  const decisions: { nodeId: string; optionId: string }[] = []
  let id = raw.entry
  for (let seq = 0; ; seq++) {
    out.push({ runId: 'R', nodeId: id, seq, decisions: [...decisions] })
    const node = (raw.nodes as Record<string, { kind: string; next?: string; options?: { id: string; next: string }[] }>)[id]
    if (node.kind === 'end') return out
    if (node.kind === 'line') { id = node.next!; continue }
    const option = node.options![(mask >> decisions.length) & 1]
    decisions.push({ nodeId: id, optionId: option.id })
    id = option.next
  }
}

describe('verifyRun on the mock graph', () => {
  it('accepts every state of masks 0, 2 and 4095, including finished at seq 312', () => {
    for (const mask of [0, 2, 4095]) {
      const all = states(mask)
      expect(all.at(-1)).toMatchObject({ nodeId: 'end', seq: 312 })
      for (const s of all) expect(verifyRun(graph, s)).toMatchObject({ ok: true, ended: s.nodeId === 'end' })
    }
  })

  it('accepts the final state of all 4,096 masks', () => {
    for (let mask = 0; mask < 4096; mask++) {
      const last = states(mask).at(-1)!
      const r = verifyRun(graph, last)
      expect(r.ok && r.ended && r.decisions.length === 12).toBe(true)
    }
  })

  it('rebuilds decision seq: b chosen at q0 is seq 20', () => {
    const r = verifyRun(graph, { runId: 'R', nodeId: 'b0.0', seq: 21, decisions: [{ nodeId: 'q0', optionId: 'b' }] })
    expect(r).toEqual({ ok: true, ended: false, decisions: [{ seq: 20, nodeId: 'q0', optionId: 'b' }] })
  })

  it('rejects b0.0 with no decision and a forged jump', () => {
    expect(verifyRun(graph, { runId: 'R', nodeId: 'b0.0', seq: 21, decisions: [] }).ok).toBe(false)
    expect(verifyRun(graph, { runId: 'R', nodeId: 'end', seq: 1, decisions: [] }).ok).toBe(false)
    expect(verifyRun(graph, { runId: 'R', nodeId: 'end', seq: 100_000, decisions: [] }).ok).toBe(false)
  })
})
