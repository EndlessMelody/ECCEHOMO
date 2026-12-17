import { describe, expect, it } from 'vitest'
import type { Graph } from '../contracts/graph'
import type { Command, RunState } from '../contracts/runtime'
import { initialState, reduce } from './reduce'

const line = (text: string, next: string) => ({
  kind: 'line' as const, speaker: 'S', text, next,
  background: null, actor: null, bgm: null, voice: null, video: null, cues: [],
})

// l0 -> l1 -> q -(a)-> la -> end ; q -(b)-> lb -> end
const graph: Graph = {
  schema: 1, seed: 1, entry: 'l0', assets: {},
  nodes: {
    l0: line('zero', 'l1'),
    l1: line('one', 'q'),
    q: { kind: 'choice', options: [{ id: 'a', label: 'A', next: 'la' }, { id: 'b', label: 'B', next: 'lb' }] },
    la: line('a', 'end'),
    lb: line('b', 'end'),
    end: { kind: 'end' },
  },
}

type Playing = Extract<RunState, { phase: 'playing' | 'finished' }>
const stamp = (s: RunState) => {
  const p = s as Playing
  return { runId: p.runId, epoch: p.epoch, seq: p.seq, nodeId: p.nodeId }
}
const run = (s: RunState, c: Command) => reduce(s, c, graph)
const started = () => run(initialState, { type: 'START', runId: 'R1' }).next

describe('reduce', () => {
  it('START enters the entry node with no decisions', () => {
    const { next, effects } = run(initialState, { type: 'START', runId: 'R1' })
    expect(next).toEqual({ phase: 'playing', epoch: 1, runId: 'R1', seq: 0, nodeId: 'l0', decisions: [] })
    expect(effects).toEqual([{ type: 'NODE_ENTERED', nodeId: 'l0' }])
  })

  it('ADVANCE follows next and bumps seq', () => {
    const s = run(started(), { type: 'ADVANCE', ...stamp(started()) }).next
    expect(s).toMatchObject({ nodeId: 'l1', seq: 1 })
  })

  it('ADVANCE at a choice and an unknown option leave state untouched', () => {
    let s = started()
    s = run(s, { type: 'ADVANCE', ...stamp(s) }).next
    s = run(s, { type: 'ADVANCE', ...stamp(s) }).next
    expect(s).toMatchObject({ nodeId: 'q', decisions: [] })
    for (const c of [{ type: 'ADVANCE', ...stamp(s) }, { type: 'CHOOSE', optionId: 'z', ...stamp(s) }] as Command[]) {
      const step = run(s, c)
      expect(step.next).toBe(s)
      expect(step.effects).toEqual([{ type: 'REJECTED', reason: 'guard' }])
    }
  })

  it('CHOOSE records exactly one decision; replaying it is stale', () => {
    let s = started()
    s = run(s, { type: 'ADVANCE', ...stamp(s) }).next
    s = run(s, { type: 'ADVANCE', ...stamp(s) }).next
    const choose: Command = { type: 'CHOOSE', optionId: 'b', ...stamp(s) }
    const after = run(s, choose).next
    expect(after).toMatchObject({ nodeId: 'lb', seq: 3, decisions: [{ seq: 2, nodeId: 'q', optionId: 'b' }] })
    const again = run(after, choose)
    expect(again.next).toBe(after)
    expect(again.effects).toEqual([{ type: 'REJECTED', reason: 'stale' }])
  })

  it('reaching end finishes the run and END does not advance', () => {
    let s = started()
    for (let i = 0; i < 2; i++) s = run(s, { type: 'ADVANCE', ...stamp(s) }).next
    s = run(s, { type: 'CHOOSE', optionId: 'a', ...stamp(s) }).next
    const last = run(s, { type: 'ADVANCE', ...stamp(s) })
    expect(last.next).toMatchObject({ phase: 'finished', nodeId: 'end' })
    expect(last.effects).toContainEqual({ type: 'RUN_ENDED' })
    expect(run(last.next, { type: 'ADVANCE', ...stamp(last.next) }).next).toBe(last.next)
  })

  it('RETURN_TITLE then START gives a clean run; old commands are stale', () => {
    const s = started()
    const old: Command = { type: 'ADVANCE', ...stamp(s) }
    const title = run(s, { type: 'RETURN_TITLE', epoch: 1 }).next
    expect(title).toEqual({ phase: 'title', epoch: 2 })
    const fresh = run(title, { type: 'START', runId: 'R2' }).next
    expect(fresh).toMatchObject({ runId: 'R2', epoch: 3, seq: 0, nodeId: 'l0', decisions: [] })
    expect(run(fresh, old).effects).toEqual([{ type: 'REJECTED', reason: 'stale' }])
    expect(run(fresh, { type: 'RETURN_TITLE', epoch: 1 }).effects).toEqual([{ type: 'REJECTED', reason: 'stale' }])
  })

  it('START while playing is a guard rejection', () => {
    const s = started()
    expect(run(s, { type: 'START', runId: 'R9' }).next).toBe(s)
  })
})

describe('RESTORE', () => {
  const toQ = { runId: 'R7', nodeId: 'q', seq: 2, decisions: [] }
  const toLb = { runId: 'R7', nodeId: 'lb', seq: 3, decisions: [{ nodeId: 'q', optionId: 'b' }] }

  it('restores from the title with a new epoch, rebuilt decision seq and no replayed effects', () => {
    const step = run(initialState, { type: 'RESTORE', run: toLb })
    expect(step.next).toEqual({
      phase: 'playing', epoch: 1, runId: 'R7', seq: 3, nodeId: 'lb',
      decisions: [{ seq: 2, nodeId: 'q', optionId: 'b' }],
    })
    expect(step.effects).toEqual([{ type: 'RESTORED', nodeId: 'lb' }])
  })

  it('restoring mid-run makes every earlier stamp stale', () => {
    let s = started()
    s = run(s, { type: 'ADVANCE', ...stamp(s) }).next
    const before: Command = { type: 'ADVANCE', ...stamp(s) }
    const restored = run(s, { type: 'RESTORE', run: toQ }).next
    expect(restored).toMatchObject({ epoch: 2, nodeId: 'q', seq: 2 })
    expect(run(restored, before).effects).toEqual([{ type: 'REJECTED', reason: 'stale' }])
    expect(run(restored, { type: 'RETURN_TITLE', epoch: 1 }).effects).toEqual([{ type: 'REJECTED', reason: 'stale' }])
    const chose = run(restored, { type: 'CHOOSE', optionId: 'a', ...stamp(restored) }).next
    expect(chose).toMatchObject({ nodeId: 'la', decisions: [{ seq: 2, nodeId: 'q', optionId: 'a' }] })
  })

  it('a run that ends on the end node restores as finished', () => {
    const s = run(initialState, { type: 'RESTORE', run: { runId: 'R7', nodeId: 'end', seq: 4, decisions: [{ nodeId: 'q', optionId: 'a' }] } }).next
    expect(s).toMatchObject({ phase: 'finished', nodeId: 'end' })
  })

  it.each([
    ['wrong node for seq', { ...toLb, nodeId: 'la' }],
    ['seq too long', { ...toLb, seq: 9 }],
    ['missing decision', { ...toLb, decisions: [] }],
    ['extra decision', { ...toQ, decisions: [{ nodeId: 'q', optionId: 'a' }] }],
    ['unknown option', { ...toLb, decisions: [{ nodeId: 'q', optionId: 'z' }] }],
    ['decision on another node', { ...toLb, decisions: [{ nodeId: 'l1', optionId: 'b' }] }],
    ['negative seq', { ...toQ, seq: -1 }],
  ])('rejects %s and leaves state untouched', (_, bad) => {
    const s = started()
    const step = run(s, { type: 'RESTORE', run: bad })
    expect(step.next).toBe(s)
    expect(step.effects).toEqual([{ type: 'REJECTED', reason: 'invalid' }])
  })
})
