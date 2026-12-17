import { describe, expect, it } from 'vitest'
import graph from '../content/mock/graph.json'
import { createSession } from './createSession'

const make = () => {
  let n = 0
  return createSession({ graph, newRunId: () => `R${++n}` })
}

describe('createSession', () => {
  it('starts on the title and enters m0.0 on START', () => {
    const s = make()
    expect(s.getView().screen).toBe('title')
    s.dispatch({ type: 'START' })
    const v = s.getView()
    expect(v.screen).toBe('dialogue')
    if (v.screen === 'dialogue') expect(v.at.nodeId).toBe('m0.0')
  })

  it('returns the same view object until state changes', () => {
    const s = make()
    expect(s.getView()).toBe(s.getView())
  })

  it('ignores an intent stamped from an older view', () => {
    const s = make()
    s.dispatch({ type: 'START' })
    const v0 = s.getView()
    if (v0.screen !== 'dialogue') throw new Error('expected dialogue')
    s.dispatch({ type: 'ADVANCE', at: v0.at })
    s.dispatch({ type: 'ADVANCE', at: v0.at }) // stale double activation
    expect(s.getState()).toMatchObject({ nodeId: 'm0.1', seq: 1 })
  })

  it('a new run gets a new runId and old stamps no longer apply', () => {
    const s = make()
    s.dispatch({ type: 'START' })
    const v0 = s.getView()
    if (v0.screen !== 'dialogue') throw new Error('expected dialogue')
    s.dispatch({ type: 'RETURN_TITLE', epoch: v0.at.epoch })
    s.dispatch({ type: 'START' })
    s.dispatch({ type: 'ADVANCE', at: v0.at })
    expect(s.getState()).toMatchObject({ runId: 'R2', nodeId: 'm0.0', seq: 0 })
  })

  it('notifies subscribers and stops after unsubscribe', () => {
    const s = make()
    let calls = 0
    const off = s.subscribe(() => calls++)
    s.dispatch({ type: 'START' })
    off()
    s.dispatch({ type: 'RETURN_TITLE', epoch: 1 })
    expect(calls).toBe(1)
    s.dispose()
  })
})
