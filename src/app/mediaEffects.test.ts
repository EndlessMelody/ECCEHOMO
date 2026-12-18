import { describe, expect, it, vi } from 'vitest'
import { createSilentAudio, createNullVideo } from '../adapters/nullMedia'
import type { Graph } from '../contracts/graph'
import type { Step } from '../contracts/runtime'
import type { MediaContext, MediaCue } from '../ports/media'
import { createNullStage } from '../stage/nullStage'
import { createMediaEffects, type MediaEnvironment } from './mediaEffects'

const line = (cues: MediaCue[]): Extract<Graph['nodes'][string], { kind: 'line' }> => ({
  kind: 'line', speaker: 'A', text: 'Tiếng chuông', next: 'end',
  background: null, actor: null, bgm: null, voice: null, video: null, cues,
})
const makeGraph = (cues: MediaCue[]): Graph => ({
  schema: 1, seed: 1, assets: {}, entry: 'line', nodes: { line: line(cues), end: { kind: 'end' } },
})
const cue = (id: string, atMs = 0, assetId: string | null = id): MediaCue => ({ id, atMs, assetId })
const step = (seq: number, epoch = 1): Step => ({
  next: { phase: 'playing', nodeId: 'line', runId: 'run', epoch, seq, decisions: [] },
  effects: [{ type: 'NODE_ENTERED', nodeId: 'line' }],
})
const nullPorts = () => ({ stage: createNullStage(), audio: createSilentAudio(), video: createNullVideo() })
function deferred() {
  let resolve!: () => void
  let reject!: () => void
  const promise = new Promise<void>((ok, fail) => { resolve = ok; reject = fail })
  return { promise, resolve, reject }
}
function timing() {
  let elapsed = 0
  let paused = false
  const listeners = new Set<() => void>()
  const timers: { delay: number; run: () => void; canceled: boolean }[] = []
  return {
    timers, listeners, isPaused: () => paused, activeNow: () => elapsed,
    subscribePause(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    scheduleDelay: vi.fn((delay: number, run: () => void) => {
      const timer = { delay, run, canceled: false }
      timers.push(timer)
      return () => { timer.canceled = true }
    }),
    advance(ms: number) { if (!paused) elapsed += ms },
    pause(value: boolean) { paused = value; for (const listener of [...listeners]) listener() },
  }
}

describe('story media dispatcher', () => {
  it('settles empty and positive-offset null work without routing, subscribing, allocating, or scheduling', async () => {
    const base = nullPorts()
    const restoreAbortController = vi.spyOn(globalThis, 'AbortController')
    const active = timing()
    const media = { ...base, resolve: vi.fn(), stage: { ...base.stage, show: vi.fn(base.stage.show) } }
    const dispatcher = createMediaEffects(makeGraph([cue('null', 500, null)]), active, media)
    dispatcher.enter(step(0))
    expect(media.resolve).not.toHaveBeenCalled()
    expect(media.stage.show).not.toHaveBeenCalled()
    expect(active.scheduleDelay).not.toHaveBeenCalled()
    expect(active.listeners.size).toBe(0)
    expect(restoreAbortController).not.toHaveBeenCalled()
    restoreAbortController.mockRestore()

    const context = { ...step(0).next, runId: 'run', seq: 0, nodeId: 'line', source: 'sheet' as const, signal: new AbortController().signal, isCurrent: () => true }
    await expect(base.stage.show([cue('null', 1000, null)], context)).resolves.toBeUndefined()
    await expect(base.audio.play('voice', cue('null', 1000, null), context)).resolves.toBeUndefined()
    await expect(base.video.play(cue('null', 1000, null), context)).resolves.toBeUndefined()
    dispatcher.dispose()
    dispatcher.dispose()
  })

  it('orders across ports, deduplicates only within the entry, and starts due work independently', () => {
    const active = timing()
    const starts: string[] = []
    const waiting = deferred()
    const diagnostics = vi.fn()
    const ports: MediaEnvironment = {
      ...nullPorts(), report: diagnostics,
      resolve: (id) => id === 'b' ? 'sfx' : id === 'z' ? undefined : 'stage',
      stage: { show: ([item]) => { starts.push(item.id); return waiting.promise }, dispose() {} },
      audio: { async play(_, item) { starts.push(item.id) }, dispose() {} },
    }
    const graph = makeGraph([
      cue('c', 20), cue('b', 20), cue('a', 20), cue('a', 20), cue('z'),
      cue('conflict', 1), cue('conflict', 2), cue('null', 200, null),
    ])
    const orderBefore = JSON.stringify(graph)
    const dispatcher = createMediaEffects(graph, active, ports)
    const first = step(0)
    dispatcher.enter(first)
    dispatcher.enter({ ...first, next: { ...first.next } })
    expect(active.scheduleDelay).toHaveBeenCalledExactlyOnceWith(20, expect.any(Function))
    expect(starts).toEqual([])
    active.advance(20)
    active.timers[0].run()
    expect(starts).toEqual(['a', 'b', 'c'])
    expect(diagnostics.mock.calls).toEqual([['unresolved', 'z'], ['conflicting-id', 'conflict']])
    expect(JSON.stringify(graph)).toBe(orderBefore)

    dispatcher.retire()()
    dispatcher.enter(step(1))
    active.advance(20)
    active.timers[1].run()
    expect(starts).toEqual(['a', 'b', 'c', 'a', 'b', 'c'])
    dispatcher.dispose()
  })

  it('rechecks time after a canceled wake and unsubscribes on retirement', () => {
    const active = timing()
    const show = vi.fn(async () => {})
    const ports = { ...nullPorts(), stage: { show, dispose() {} }, resolve: () => 'stage' as const }
    const dispatcher = createMediaEffects(makeGraph([cue('late', 100)]), active, ports)
    dispatcher.enter(step(0))
    active.advance(40)
    active.pause(true)
    active.advance(60_000)
    active.timers[0].run()
    expect(show).not.toHaveBeenCalled()
    expect(active.timers[0].canceled).toBe(true)
    active.pause(false)
    expect(active.timers[1].delay).toBe(60)
    active.advance(20)
    active.timers[1].run()
    expect(active.timers[2].delay).toBe(40)
    active.advance(40)
    active.timers[2].run()
    expect(show).toHaveBeenCalledTimes(1)
    expect(active.listeners.size).toBe(0)
    dispatcher.dispose()
  })

  it.each([false, true])('isolates late settlement across same-epoch supersession, rejection=%s', async (reject) => {
    const active = timing()
    const old = deferred()
    const current = deferred()
    const contexts: MediaContext[] = []
    const validOnAbort: boolean[] = []
    const report = vi.fn()
    const dispose = vi.fn()
    const dispatcher = createMediaEffects(makeGraph([cue('work')]), active, {
      ...nullPorts(), report, resolve: () => 'stage',
      stage: {
        show(_, context) {
          contexts.push(context)
          context.signal.addEventListener('abort', () => validOnAbort.push(context.isCurrent()))
          return context.seq === 0 ? old.promise : current.promise
        },
        dispose,
      },
    })
    dispatcher.enter(step(0))
    const release = dispatcher.retire()
    expect(contexts[0].isCurrent()).toBe(false)
    expect(contexts[0].signal.aborted).toBe(false)
    release()
    dispatcher.enter(step(1))
    expect(validOnAbort).toEqual([false])
    if (reject) old.reject()
    else old.resolve()
    await Promise.resolve()
    expect(contexts[1].isCurrent()).toBe(true)
    expect(report).not.toHaveBeenCalled()
    current.reject()
    await Promise.resolve()
    expect(report).toHaveBeenCalledExactlyOnceWith('adapter-failed', 'work')
    dispatcher.dispose()
    dispatcher.dispose()
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(validOnAbort).toEqual([false, false])
  })

  it('contains synchronous adapter errors and continues other due work', () => {
    const active = timing()
    const report = vi.fn()
    const show = vi.fn().mockImplementationOnce(() => { throw Error('adapter') }).mockResolvedValue(undefined)
    const dispatcher = createMediaEffects(makeGraph([cue('a'), cue('b')]), active, {
      ...nullPorts(), resolve: () => 'stage', stage: { show, dispose() {} }, report,
    })
    dispatcher.enter(step(0))
    expect(report).toHaveBeenCalledExactlyOnceWith('adapter-failed', 'a')
    expect(show).toHaveBeenCalledTimes(2)
    dispatcher.dispose()
  })
})

it('keeps a background through a null line and choice, and releases it on replacement or Title', () => {
  const active = timing()
  const graph = makeGraph([])
  graph.nodes.line = { ...line([]), background: 'old' }
  graph.nodes.blank = line([])
  graph.nodes.choice = { kind: 'choice', options: [{ id: 'a', label: 'A', next: 'next' }, { id: 'b', label: 'B', next: 'next' }] }
  graph.nodes.next = { ...line([]), background: 'new' }
  const calls: MediaContext[] = []
  const dispatcher = createMediaEffects(graph, active, {
    ...nullPorts(), resolve: () => 'stage',
    stage: { async show(_, context) { calls.push(context) }, dispose() {} },
  })
  function move(seq: number, nodeId: string) {
    const next = { ...step(seq).next, phase: 'playing' as const, runId: 'run', seq, nodeId, decisions: [] }
    dispatcher.retire(next)()
    dispatcher.enter({ next, effects: [{ type: 'NODE_ENTERED', nodeId }] })
  }
  move(0, 'line')
  move(1, 'blank')
  move(2, 'choice')
  expect(calls).toHaveLength(1)
  expect(calls[0].isCurrent()).toBe(true)
  expect(calls[0].signal.aborted).toBe(false)
  move(3, 'next')
  expect(calls).toHaveLength(2)
  expect(calls[0].signal.aborted).toBe(true)
  expect(calls[1].isCurrent()).toBe(true)
  dispatcher.retire({ phase: 'title', epoch: 2 })()
  expect(calls[1].isCurrent()).toBe(false)
  expect(calls[1].signal.aborted).toBe(true)
})

it('a synchronous pause and resume during adapter start cannot orphan a second deadline', () => {
  const active = timing()
  const dispatcher = createMediaEffects(makeGraph([cue('first'), cue('later', 60_000)]), active, {
    ...nullPorts(), resolve: () => 'stage',
    stage: { async show() { active.pause(true); active.pause(false) }, dispose() {} },
  })
  dispatcher.enter(step(0))
  expect(active.timers).toHaveLength(1)
  expect(active.listeners.size).toBe(1)
  dispatcher.retire({ phase: 'title', epoch: 2 })()
  expect(active.timers.every((timer) => timer.canceled)).toBe(true)
  expect(active.listeners.size).toBe(0)
})
