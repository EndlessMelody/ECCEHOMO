// Glass UI §5: Psyche is a pure function of accepted decisions, checked against the real graph,
// and survives save → use key → restore with exactly one key.
import { describe, expect, it } from 'vitest'
import raw from '../content/mock/graph.json'
import { psycheRules, type PsycheRules } from '../content/psyche'
import { parseGraph } from '../contracts/graph'
import { MemorySaveStore } from '../storage/memory'
import { createSession, type Session } from './createSession'
import { checkPsycheRules, derivePsyche } from './psyche'

const graph = parseGraph(raw)
const key = (view: ReturnType<typeof derivePsyche>) => view.items.find((item) => item.id === 'brass-key')
const stat = (view: ReturnType<typeof derivePsyche>, id: string) => view.stats.find((s) => s.id === id)!.value

describe('psyche content mapping', () => {
  it('names only choice nodes and options that exist in the graph', () => {
    const { dropped, rules } = checkPsycheRules(psycheRules, graph)
    expect(dropped).toEqual([])
    expect(Object.keys(rules.decisions)).toEqual(['q0', 'q1'])
  })

  it('drops rules for unknown nodes or options instead of guessing', () => {
    const bad: PsycheRules = { ...psycheRules, decisions: { ...psycheRules.decisions, nope: { a: { label: 'x', effects: [] } }, q0: { ...psycheRules.decisions.q0, z: { label: 'x', effects: [] } } } }
    const { dropped, rules } = checkPsycheRules(bad, graph)
    expect(dropped.sort()).toEqual(['nope:a', 'q0:z'])
    expect(rules.decisions.nope).toBeUndefined()
  })
})

describe('derivePsyche', () => {
  it('starts from the base stats with an empty bag', () => {
    const view = derivePsyche(psycheRules, [])
    expect(view.stats.map((s) => [s.label, s.latin, s.value])).toEqual([['Đức tin', 'Fides', 5], ['Ý chí', 'Voluntas', 4], ['Ký ức', 'Memoria', 3]])
    expect(view.items).toEqual([])
    expect(view.memories.every((m) => !m.unlocked)).toBe(true)
  })

  it('q0: taking the key holds one; leaving it at the altar holds none', () => {
    const took = derivePsyche(psycheRules, [{ nodeId: 'q0', optionId: 'a' }])
    expect(key(took)).toMatchObject({ count: 1, state: 'held' })
    expect(stat(took, 'voluntas')).toBe(5)
    const left = derivePsyche(psycheRules, [{ nodeId: 'q0', optionId: 'b' }])
    expect(key(left)).toMatchObject({ count: 0, state: 'left' })
    expect(stat(left, 'fides')).toBe(6)
  })

  it('q1: opening the chapel spends the key and unlocks the memory; prayer keeps it', () => {
    const opened = derivePsyche(psycheRules, [{ nodeId: 'q0', optionId: 'a' }, { nodeId: 'q1', optionId: 'a' }])
    expect(key(opened)).toMatchObject({ count: 0, state: 'spent' })
    expect(opened.memories.find((m) => m.id === 'chapel')!.unlocked).toBe(true)
    expect(stat(opened, 'memoria')).toBe(5)
    const prayed = derivePsyche(psycheRules, [{ nodeId: 'q0', optionId: 'a' }, { nodeId: 'q1', optionId: 'b' }])
    expect(key(prayed)).toMatchObject({ count: 1, state: 'held' })
    expect(prayed.memories.find((m) => m.id === 'chapel')!.unlocked).toBe(false)
  })

  it('q1 without the key cannot open the chapel', () => {
    const view = derivePsyche(psycheRules, [{ nodeId: 'q0', optionId: 'b' }, { nodeId: 'q1', optionId: 'a' }])
    expect(view.memories.find((m) => m.id === 'chapel')!.unlocked).toBe(false)
    expect(view.history).toEqual(['Để chìa khóa lại trên bàn thờ', 'Thử cánh cửa nhà nguyện đã khóa'])
  })

  it('offers describe the choice on screen against what Eliora holds now', () => {
    const at = { nodeId: 'q1', options: [{ id: 'a' }, { id: 'b' }] }
    expect(derivePsyche(psycheRules, [{ nodeId: 'q0', optionId: 'a' }], at).offers.a).toBe('Mở cửa nhà nguyện bằng chìa khóa')
    expect(derivePsyche(psycheRules, [{ nodeId: 'q0', optionId: 'b' }], at).offers.a).toBe('Thử cánh cửa nhà nguyện đã khóa')
  })

  it('is deterministic and clamps to the scale', () => {
    const decisions = [{ nodeId: 'q0', optionId: 'a' }, { nodeId: 'q1', optionId: 'a' }]
    expect(derivePsyche(psycheRules, decisions)).toEqual(derivePsyche(psycheRules, decisions))
    const strong: PsycheRules = { ...psycheRules, decisions: { q0: { a: { label: 'x', effects: [{ stat: 'fides', delta: 99 }] } } } }
    expect(stat(derivePsyche(strong, [{ nodeId: 'q0', optionId: 'a' }]), 'fides')).toBe(10)
  })
})

describe('psyche through the session', () => {
  const at = (s: Session) => { const v = s.getView(); if (!('at' in v)) throw new Error('no stamp'); return v.at }
  const advanceTo = (s: Session, nodeId: string) => {
    for (let i = 0; i < 100 && at(s).nodeId !== nodeId; i++) s.dispatch({ type: 'ADVANCE', at: at(s) })
    expect(at(s).nodeId).toBe(nodeId)
  }

  it('save → use key → restore gives back exactly one key', async () => {
    let n = 0
    const s = createSession({ graph: raw, newRunId: () => `R${++n}`, sessionId: 'S1', save: new MemorySaveStore(), now: () => '2026-12-18T10:00:00.000Z' })
    await s.idle()
    s.dispatch({ type: 'START' })
    advanceTo(s, 'q0')
    s.dispatch({ type: 'CHOOSE', at: at(s), optionId: 'a' })
    advanceTo(s, 'q1')
    expect(key(s.getPsyche())!.count).toBe(1)
    s.dispatch({ type: 'QUICK_SAVE' })
    await s.idle()
    s.dispatch({ type: 'CHOOSE', at: at(s), optionId: 'a' })
    expect(key(s.getPsyche())).toMatchObject({ count: 0, state: 'spent' })
    s.dispatch({ type: 'QUICK_LOAD' })
    await s.idle()
    expect(at(s).nodeId).toBe('q1')
    const restored = s.getPsyche()
    expect(restored.items.filter((item) => item.id === 'brass-key')).toHaveLength(1)
    expect(key(restored)).toMatchObject({ count: 1, state: 'held' })
    expect(restored.memories.find((m) => m.id === 'chapel')!.unlocked).toBe(false)
    s.dispose()
  })

  it('returns the same object until the run changes', () => {
    const s = createSession({ graph: raw, newRunId: () => 'R', sessionId: 'S2', save: new MemorySaveStore() })
    s.dispatch({ type: 'START' })
    expect(s.getPsyche()).toBe(s.getPsyche())
    s.dispose()
  })
})
