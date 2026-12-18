// P-002 2.2/2.3/2.5: autosave, Continue, load and races through the real reducer and session.
import { describe, expect, it } from 'vitest'
import graph from '../content/mock/graph.json'
import type { CommitRequest, Committed, Result, SavePort } from '../ports/save'
import { MemorySaveStore } from '../storage/memory'
import { createSession, type Session } from './createSession'
import { createFakeClock } from './testing/fakeClock'

type Live = { runId: string; epoch: number; seq: number; nodeId: string; decisions: { nodeId: string; optionId: string }[] }
const live = (s: Session) => s.getState() as unknown as Live
const pairs = (s: Session) => live(s).decisions.map(({ nodeId, optionId }) => ({ nodeId, optionId }))

function make(store: SavePort = new MemorySaveStore(), extra: Partial<Parameters<typeof createSession>[0]> = {}) {
  let n = 0
  return createSession({ graph, newRunId: () => `R${++n}`, sessionId: `S${Math.random()}`, save: store, now: () => '2026-12-17T10:00:00.000Z', ...extra })
}
const at = (s: Session) => { const v = s.getView(); if (!('at' in v)) throw new Error(`no stamp on ${v.screen}`); return v.at }
const advance = (s: Session, times = 1) => { for (let i = 0; i < times; i++) s.dispatch({ type: 'ADVANCE', at: at(s) }) }
const choose = (s: Session, optionId: string) => s.dispatch({ type: 'CHOOSE', at: at(s), optionId })
const toQ0 = (s: Session) => { s.dispatch({ type: 'START' }); advance(s, 20) }

describe('persistence through the session', () => {
  it('saves carry the T01 graph hash computed in the app', async () => {
    const s = make()
    toQ0(s)
    const text = (await s.files.exportCurrent())!
    expect(JSON.parse(text).save.graphHash).toBe('2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981')
  })

  it('S01: an empty profile is ready with no Continue and no recovery', async () => {
    const s = make()
    await s.idle()
    expect(s.getShell()).toMatchObject({ ready: true, canContinue: false, recovery: false, slots: expect.any(Array) })
    expect(s.getShell().slots).toHaveLength(16)
  })

  it('S02: reload at q0 continues at q0 with no decisions', async () => {
    const store = new MemorySaveStore()
    const a = make(store)
    toQ0(a)
    await a.idle()
    expect(a.getShell()).toMatchObject({ saveState: 'saved', savedSeq: 20, dirty: false })
    const b = make(store)
    await b.idle()
    expect(b.getShell().canContinue).toBe(true)
    b.dispatch({ type: 'CONTINUE' })
    expect(live(b)).toMatchObject({ nodeId: 'q0', seq: 20, decisions: [] })
  })

  it('S03: choose b, reload, Continue lands on b0.0 with exactly one decision, then b0.1', async () => {
    const store = new MemorySaveStore()
    const a = make(store)
    toQ0(a)
    choose(a, 'b')
    await a.idle()
    const b = make(store)
    await b.idle()
    b.dispatch({ type: 'CONTINUE' })
    expect(live(b)).toMatchObject({ nodeId: 'b0.0', seq: 21, runId: live(a).runId })
    expect(pairs(b)).toEqual([{ nodeId: 'q0', optionId: 'b' }])
    advance(b)
    expect(live(b).nodeId).toBe('b0.1')
  })

  it('restoring does not autosave and does not overwrite the slot it read', async () => {
    const store = new MemorySaveStore()
    const a = make(store)
    toQ0(a)
    await a.idle()
    const before = structuredClone([...store.saves.entries()])
    const b = make(store)
    await b.idle()
    b.dispatch({ type: 'CONTINUE' })
    await b.idle()
    expect([...store.saves.entries()]).toEqual(before)
  })

  it('S04: manual save at q0, choose b, load it, choose a: only decision a', async () => {
    const s = make()
    toQ0(s)
    await s.idle()
    s.dispatch({ type: 'SAVE', slot: 'manual-01', expectedRevision: 0 })
    await s.idle()
    expect(s.getShell().announce?.text).toBe('Đã lưu trò chơi')
    choose(s, 'b')
    advance(s, 2)
    s.dispatch({ type: 'LOAD', slot: 'manual-01' })
    expect(live(s)).toMatchObject({ nodeId: 'q0', seq: 20 })
    choose(s, 'a')
    expect(live(s).nodeId).toBe('a0.0')
    expect(pairs(s)).toEqual([{ nodeId: 'q0', optionId: 'a' }])
    await s.idle()
  })

  it('S04: a second manual save with a stale revision is a conflict and keeps the slot', async () => {
    const s = make()
    toQ0(s)
    s.dispatch({ type: 'SAVE', slot: 'manual-02', expectedRevision: 0 })
    await s.idle()
    choose(s, 'b')
    s.dispatch({ type: 'SAVE', slot: 'manual-02', expectedRevision: 0 })
    await s.idle()
    expect(s.getShell()).toMatchObject({ saveState: 'error' })
    expect(s.getShell().slots.find((x) => x.slot === 'manual-02')).toMatchObject({ revision: 1, nodeId: 'q0' })
  })

  it('S06: quick save and quick load', async () => {
    const s = make()
    toQ0(s)
    s.dispatch({ type: 'QUICK_SAVE' })
    await s.idle()
    choose(s, 'b')
    expect(s.getShell().dirty).toBe(true)
    s.dispatch({ type: 'QUICK_LOAD' })
    expect(live(s)).toMatchObject({ nodeId: 'q0', decisions: [] })
    expect(s.getShell().dirty).toBe(false)
  })

  it('a finished run is offered by Continue and restores on the End screen', async () => {
    const store = new MemorySaveStore()
    const a = make(store)
    a.dispatch({ type: 'START' })
    for (let i = 0; i < 400 && a.getView().screen !== 'end'; i++) {
      const v = a.getView()
      if (v.screen === 'choice') choose(a, v.options[0].id)
      else advance(a)
    }
    expect(a.getView().screen).toBe('end')
    await a.idle()
    const b = make(store)
    await b.idle()
    b.dispatch({ type: 'CONTINUE' })
    expect(b.getView().screen).toBe('end')
    expect(live(b).seq).toBe(312)
  })

  it('captures playtime when saving and resumes it after a return to Title', async () => {
    const store = new MemorySaveStore()
    const clock = createFakeClock()
    const a = make(store, { reading: { clock } })
    a.dispatch({ type: 'START' })
    clock.advance(10_000)
    a.dispatch({ type: 'QUICK_SAVE' })
    clock.advance(5_000)
    advance(a, 5)
    a.dispatch({ type: 'RETURN_TITLE', epoch: live(a).epoch })
    clock.advance(60_000)
    await a.idle()
    expect(a.getShell().slots.find((slot) => slot.kind === 'quick')).toMatchObject({ playMs: 10_000 })
    expect(a.getShell().continueSlot).toMatchObject({ playMs: 15_000 })

    const b = make(store, { reading: { clock } })
    await b.idle()
    b.dispatch({ type: 'CONTINUE' })
    expect(live(b)).toMatchObject({ nodeId: 'm0.5', seq: 5 })
    clock.advance(500)
    const exported = await b.files.exportCurrent()
    expect(JSON.parse(exported!).save.run.activeMs).toBe(15_500)
  })
})

class Deferred extends MemorySaveStore {
  private waitForRelease?: () => Promise<void>

  pauseNextCommit() {
    let release!: () => void
    const released = new Promise<void>((resolve) => { release = resolve })
    const entered = new Promise<void>((resolve) => {
      this.waitForRelease = () => {
        resolve()
        return released
      }
    })
    return { entered, release }
  }

  override async commit(req: CommitRequest): Promise<Result<Committed>> {
    const waitForRelease = this.waitForRelease
    this.waitForRelease = undefined
    if (waitForRelease) await waitForRelease()
    return super.commit(req)
  }
}

describe('races and failures', () => {
  it('blocks Continue until the return-to-Title autosave is ready to restore', async () => {
    const store = new Deferred()
    const s = make(store)
    s.dispatch({ type: 'START' })
    await s.idle()
    advance(s, 5)
    const commit = store.pauseNextCommit()
    s.dispatch({ type: 'RETURN_TITLE', epoch: live(s).epoch })
    expect(s.getShell()).toMatchObject({ canContinue: false, saveState: 'saving' })
    await commit.entered
    s.dispatch({ type: 'CONTINUE' })
    expect(s.getView().screen).toBe('title')
    commit.release()
    await s.idle()
    expect(s.getShell()).toMatchObject({ canContinue: true, saveState: 'saved' })
    s.dispatch({ type: 'CONTINUE' })
    expect(live(s)).toMatchObject({ nodeId: 'm0.5', seq: 5 })
  })

  it('S10: an autosave from before a load cannot move Continue or the status', async () => {
    const store = new Deferred()
    const s = make(store)
    toQ0(s)
    s.dispatch({ type: 'SAVE', slot: 'manual-01', expectedRevision: 0 })
    await s.idle()
    const before = await store.load()
    const commit = store.pauseNextCommit()
    choose(s, 'b')
    await commit.entered
    s.dispatch({ type: 'LOAD', slot: 'manual-01' })
    commit.release()
    await s.idle()
    const restored = await store.load()
    if (!before.ok || !restored.ok) throw new Error('Expected both storage snapshots')
    expect(restored.value.records).toEqual(before.value.records)
    expect(restored.value.profile).toMatchObject({ continue: { slot: 'manual-01' } })
    expect(s.getShell()).toMatchObject({ saveState: 'idle', announce: { kind: 'load' } })
    choose(s, 'a')
    await s.idle()
    const reload = make(store)
    await reload.idle()
    reload.dispatch({ type: 'CONTINUE' })
    expect(live(reload).nodeId).toBe('a0.0')
    expect(pairs(reload)).toEqual([{ nodeId: 'q0', optionId: 'a' }])
  })

  it('S10: a stamp from before the load is stale', () => {
    const s = make()
    toQ0(s)
    s.dispatch({ type: 'QUICK_SAVE' })
    return s.idle().then(() => {
      choose(s, 'b')
      const old = at(s)
      s.dispatch({ type: 'QUICK_LOAD' })
      s.dispatch({ type: 'ADVANCE', at: old })
      expect(live(s).nodeId).toBe('q0')
    })
  })

  it('S09: quota and unavailable storage never report "saved"; export still works', async () => {
    for (const code of ['quota', 'unavailable'] as const) {
      const store = new MemorySaveStore()
      store.commit = async () => ({ ok: false, error: { code } })
      const s = make(store)
      toQ0(s)
      s.dispatch({ type: 'QUICK_SAVE' })
      await s.idle()
      expect(s.getShell()).toMatchObject({ saveState: 'error', durability: 'volatile', problem: expect.stringContaining('chỉ lưu tạm'), announce: null })
      const text = await s.files.exportCurrent()
      expect(JSON.parse(text!).save.run).toMatchObject({ nodeId: 'q0', seq: 20 })
      expect(live(s).nodeId).toBe('q0')
    }
  })

  it('S08: a tab without the writer lock is read-only and writes nothing', async () => {
    const store = new MemorySaveStore()
    const s = make(store, { writer: Promise.resolve(false) })
    toQ0(s)
    s.dispatch({ type: 'QUICK_SAVE' })
    await s.idle()
    expect(store.saves.size).toBe(0)
    expect(s.getShell()).toMatchObject({ readOnly: true, problem: expect.stringContaining('tab khác') })
  })

  it('S08: a writer whose lease was taken by another tab becomes read-only', async () => {
    const store = new MemorySaveStore()
    const a = make(store)
    toQ0(a)
    await a.idle()
    const b = make(store)
    await b.idle()
    b.dispatch({ type: 'CONTINUE' }) // b takes the lease
    await b.idle()
    choose(a, 'b')
    await a.idle()
    expect(a.getShell().readOnly).toBe(true)
  })

  it('S07: import into an empty slot round-trips; a bad file changes nothing', async () => {
    const store = new MemorySaveStore()
    const a = make(store)
    toQ0(a)
    choose(a, 'b')
    const text = (await a.files.exportCurrent())!
    const b = make(new MemorySaveStore())
    await b.idle()
    expect(await b.files.importText(async () => text, text.length, 'manual-05', 0)).toContain('Đã nhập')
    expect(b.getShell().slots.find((x) => x.slot === 'manual-05')).toMatchObject({ state: 'valid', nodeId: 'b0.0' })
    expect(await b.files.importText(async () => text, text.length, 'manual-05', 0)).toContain('vừa thay đổi')
    const forged = text.replace('"seq": 21', '"seq": 22')
    expect(await b.files.importText(async () => forged, forged.length, 'manual-06', 0)).toContain('hỏng')
    let read = false
    expect(await b.files.importText(async () => { read = true; return text }, 2 * 1024 * 1024 + 1, 'manual-06', 0)).toContain('2 MiB')
    expect(read).toBe(false)
    expect(b.getShell().slots.find((x) => x.slot === 'manual-06')?.state).toBe('empty')
  })
})
