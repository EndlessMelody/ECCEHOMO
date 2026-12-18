import { expect, it, vi } from 'vitest'
import { createNullVideo, createSilentAudio } from '../adapters/nullMedia'
import type { Graph } from '../contracts/graph'
import type { MediaContext } from '../ports/media'
import { createNullStage } from '../stage/nullStage'
import { createSession } from './createSession'
import { createFakeClock } from './testing/fakeClock'

const first = {
  kind: 'line', speaker: 'A', text: 'Tiếng chuông', next: 'second', background: 'back',
  actor: null, bgm: null, voice: 'voice', video: 'clip', cues: [{ id: 'sheet', atMs: 0, assetId: 'fx' }],
} as const
const graph: Graph = {
  schema: 1, seed: 1, entry: 'first', assets: {},
  nodes: { first: { ...first, cues: [...first.cues] }, second: { ...first, next: 'end', cues: [] }, end: { kind: 'end' } },
}

it('restores the same line with a new media owner without replaying one-shots or Auto', async () => {
  const clock = createFakeClock()
  const starts: string[] = []
  const guards: MediaContext[] = []
  const validityAtAbort: boolean[] = []
  const report = vi.fn()
  const timers: { run: () => void; canceled: boolean }[] = []
  let rejectOld!: () => void
  const old = new Promise<void>((_, reject) => { rejectOld = reject })
  const session = createSession({
    graph, newRunId: () => 'run',
    reading: { clock, scheduleDelay(_, run) {
      const timer = { run, canceled: false }
      timers.push(timer)
      return () => { timer.canceled = true }
    } },
    media: {
      stage: { async show([cue], ctx) {
        starts.push(cue.id); guards.push(ctx)
        ctx.signal.addEventListener('abort', () => validityAtAbort.push(ctx.isCurrent()))
      }, dispose() {} },
      audio: { play(channel) { starts.push(channel); return channel === 'voice' ? old : Promise.resolve() }, dispose() {} },
      video: { async play(cue) { starts.push(cue.id) }, dispose() {} },
      resolve: (_, source) => source === 'background' ? 'stage' : source === 'sheet' ? 'sfx' : source === 'voice' ? 'voice' : 'video',
      report,
    },
  })
  session.dispatch({ type: 'START' })
  expect(starts).toEqual(['background', 'sfx', 'video', 'voice'])
  clock.advance(10)
  session.dispatch({ type: 'QUICK_SAVE' })
  await session.idle()
  session.reading.toggleAuto()
  const oldTimer = timers.at(-1)!
  const firstView = session.getView()
  session.dispatch({ type: 'LOAD', slot: 'manual-01' })
  expect(session.getView()).toBe(firstView)
  expect(guards[0].isCurrent()).toBe(true)

  session.dispatch({ type: 'QUICK_LOAD' })
  expect(starts).toEqual(['background', 'sfx', 'video', 'voice', 'background'])
  expect(guards[1].epoch).toBe(guards[0].epoch + 1)
  expect(guards[1].nodeId).toBe(guards[0].nodeId)
  expect(guards[1].seq).toBe(guards[0].seq)
  expect(guards[0].signal.aborted).toBe(true)
  expect(validityAtAbort).toEqual([false])
  expect(oldTimer.canceled).toBe(true)
  const restored = session.getView()
  oldTimer.run()
  rejectOld()
  await Promise.resolve()
  expect(report).not.toHaveBeenCalled()
  expect(session.getView()).toBe(restored)
  expect(guards[1].isCurrent()).toBe(true)
  expect(session.reading.getControlsSnapshot().auto).toBe(false)
  const portable = JSON.parse((await session.files.exportCurrent())!)
  expect(portable.save.run.activeMs).toBe(10)

  if (restored.screen !== 'dialogue' || firstView.screen !== 'dialogue') throw Error('Expected a line')
  session.dispatch({ type: 'ADVANCE', at: firstView.at })
  expect(session.getView()).toBe(restored)
  session.dispatch({ type: 'ADVANCE', at: restored.at })
  expect(session.getState()).toMatchObject({ nodeId: 'second', seq: 1 })
  await session.idle()
  session.dispose()
})

it('leaves zero media work after 30 Start/Title cycles and rejects callbacks from an already queued timeout', async () => {
  const clock = createFakeClock()
  const timers: { run: () => void; canceled: boolean }[] = []
  const show = vi.fn(async () => {})
  const session = createSession({
    graph: { ...graph, nodes: { ...graph.nodes, first: {
      ...first, background: null, video: null, voice: null, cues: [{ id: 'later', atMs: 30, assetId: 'stage' }],
    } } },
    newRunId: () => 'run',
    reading: { clock, scheduleDelay(_, run) {
      const timer = { run, canceled: false }
      timers.push(timer)
      return () => { timer.canceled = true }
    } },
    media: {
      stage: { ...createNullStage(), show }, audio: createSilentAudio(),
      video: createNullVideo(), resolve: () => 'stage',
    },
  })
  const snapshots: number[] = []
  for (let i = 1; i <= 30; i++) {
    session.dispatch({ type: 'START' })
    const active = timers.at(-1)!
    expect(active.canceled).toBe(false)
    session.dispatch({ type: 'RETURN_TITLE', epoch: session.getState().epoch })
    expect(active.canceled).toBe(true)
    clock.advance(30)
    active.run()
    if ([1, 10, 20, 30].includes(i)) snapshots.push(timers.filter((timer) => !timer.canceled).length)
  }
  expect(snapshots).toEqual([0, 0, 0, 0])
  expect(show).not.toHaveBeenCalled()
  await session.idle()
  session.dispose()
})

it('uses only active time while Settings and a hidden tab overlap', async () => {
  const clock = createFakeClock()
  let hidden = false
  let signalVisibility = () => {}
  const timers: { run: () => void; delay: number; canceled: boolean }[] = []
  const show = vi.fn(async () => {})
  const session = createSession({
    graph: { ...graph, nodes: { ...graph.nodes, first: {
      ...first, background: null, video: null, voice: null, cues: [{ id: 'later', atMs: 100, assetId: 'stage' }],
    } } },
    newRunId: () => 'run',
    reading: {
      clock, getPreferences: () => ({ hidden, reducedMotion: false }),
      subscribePreferences(listener) { signalVisibility = listener; return () => { signalVisibility = () => {} } },
      scheduleDelay(delay, run) {
        const timer = { delay, run, canceled: false }
        timers.push(timer)
        return () => { timer.canceled = true }
      },
    },
    media: { stage: { ...createNullStage(), show }, audio: createSilentAudio(), video: createNullVideo(), resolve: () => 'stage' },
  })
  const detach = session.reading.connect()
  session.dispatch({ type: 'START' })
  clock.advance(40)
  session.reading.setOverlay('settings', true)
  hidden = true
  signalVisibility()
  session.reading.setOverlay('settings', false)
  clock.advance(60_000)
  timers[0].run()
  expect(show).not.toHaveBeenCalled()
  expect(JSON.parse((await session.files.exportCurrent())!).save.run.activeMs).toBe(40)
  hidden = false
  signalVisibility()
  expect(timers[1].delay).toBe(60)
  clock.advance(60)
  timers[1].run()
  expect(show).toHaveBeenCalledTimes(1)
  expect(session.getState()).toMatchObject({ nodeId: 'first', seq: 0 })
  detach()
  session.reading.connect()
  expect(show).toHaveBeenCalledTimes(1)
  await session.idle()
  session.dispose()
})
