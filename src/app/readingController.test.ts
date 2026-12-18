import { describe, expect, it } from 'vitest'
import type { ViewModel } from '../contracts/view'
import graph from '../content/mock/graph.json'
import { createReadingController } from './readingController'
import { createSession } from './createSession'
import { createFakeClock } from './testing/fakeClock'

const line: Extract<ViewModel, { screen: 'dialogue' }> = {
  screen: 'dialogue',
  key: 'line',
  at: { runId: 'r', epoch: 1, seq: 0, nodeId: 'line' },
  speaker: 'A',
  text: 'a\u0306\u0301bcdefgh',
}

function testEnvironment() {
  const clock = createFakeClock()
  const frames: { callback: () => void; canceled: boolean }[] = []
  const timers: { callback: () => void; due: number; canceled: boolean; fired: boolean }[] = []
  const observers = new Set<() => void>()
  let preferences = { hidden: false, reducedMotion: false }
  const env = {
    clock,
    scheduleFrame(callback: () => void) {
      const frame = { callback, canceled: false }
      frames.push(frame)
      return () => { frame.canceled = true }
    },
    scheduleDelay(ms: number, callback: () => void) {
      const timer = { callback, due: clock.now() + ms, canceled: false, fired: false }
      timers.push(timer)
      return () => { timer.canceled = true }
    },
    getPreferences: () => preferences,
    subscribePreferences(listener: () => void) {
      observers.add(listener)
      return () => { observers.delete(listener) }
    },
  }
  return {
    env, clock, frames, observers, timers,
    elapse(ms: number) {
      clock.advance(ms)
      for (const timer of [...timers]) {
        if (!timer.canceled && !timer.fired && timer.due <= clock.now()) {
          timer.fired = true
          timer.callback()
        }
      }
    },
    setPreferences(next: Partial<typeof preferences>) {
      preferences = { ...preferences, ...next }
      for (const observer of [...observers]) observer()
    },
    tick(ms: number) {
      clock.advance(ms)
      frames.at(-1)?.callback()
    },
  }
}

describe('manual reading', () => {
  it('reveals before navigating and ignores old stamps after a same-node restore', () => {
    const { env } = testEnvironment()
    const reading = createReadingController(env)
    reading.show(line)
    expect(reading.advance(line.at)).toBe(false)
    expect(reading.getSnapshot()).toEqual({ text: line.text, complete: true })
    expect(reading.advance(line.at)).toBe(true)
    const restored = { ...line.at, epoch: 2 }
    reading.show({ ...line, key: 'restored', at: restored })
    expect(reading.advance(line.at)).toBe(false)
    expect(reading.getSnapshot()).toEqual({ text: '', complete: false })
    expect(reading.advance(restored)).toBe(false)
    expect(reading.getSnapshot().complete).toBe(true)
  })

  it('freezes through overlapping overlays and visibility, even if a canceled frame runs', () => {
    const { env, clock, frames, setPreferences, tick } = testEnvironment()
    const reading = createReadingController(env)
    const disconnect = reading.connect()
    const unsubscribe = reading.subscribe(() => {})
    reading.show(line)
    tick(25)
    expect(reading.getSnapshot().text).toBe('a\u0306\u0301')
    const stale = frames.at(-1)!
    reading.setOverlay('save-dialog', true)
    reading.setOverlay('confirmation', true)
    setPreferences({ hidden: true })
    clock.advance(60_000)
    reading.setOverlay('confirmation', false)
    setPreferences({ hidden: false })
    expect(stale.canceled).toBe(true)
    expect(reading.advance(line.at)).toBe(false)
    stale.callback()
    expect(reading.getSnapshot().text).toBe('a\u0306\u0301')
    reading.setOverlay('save-dialog', false)
    stale.callback()
    expect(reading.getSnapshot().text).toBe('a\u0306\u0301')
    tick(25)
    expect(reading.getSnapshot().text).toBe('a\u0306\u0301b')
    unsubscribe()
    disconnect()
  })

  it('cancels prior frames, honors reduced motion and cleans up on reconnect', () => {
    const { env, frames, observers, setPreferences, tick } = testEnvironment()
    const reading = createReadingController(env)
    const first = reading.connect()
    const unsubscribe = reading.subscribe(() => {})
    reading.show(line)
    const stale = frames.at(-1)!
    reading.setOverlay('save-dialog', true)
    reading.setOverlay('confirmation', true)
    first()
    expect(observers.size).toBe(0)
    expect(stale.canceled).toBe(true)
    reading.connect()
    expect(observers.size).toBe(1)
    expect(reading.isPaused()).toBe(false)
    tick(25)
    expect(reading.getSnapshot().text).toBe('a\u0306\u0301')
    setPreferences({ reducedMotion: true })
    stale.callback()
    expect(reading.getSnapshot()).toEqual({ text: line.text, complete: true })
    reading.show({ ...line, text: 'next' })
    tick(25)
    expect(reading.getSnapshot()).toEqual({ text: 'next', complete: true })
    unsubscribe()
    reading.dispose()
    expect(observers.size).toBe(0)
  })

  it('routes through the session only after reveal and re-enters reveal on an actual save restore', async () => {
    const { env } = testEnvironment()
    const session = createSession({ graph, newRunId: () => 'run', reading: env })
    session.dispatch({ type: 'START' })
    const first = session.getView()
    if (first.screen !== 'dialogue') throw new Error('Expected a dialogue entry')
    session.dispatch({ type: 'QUICK_SAVE' })
    await session.idle()
    session.dispatch({ type: 'READ_ADVANCE', at: first.at })
    expect(session.getView()).toBe(first)
    expect(session.reading.getSnapshot()).toEqual({ text: first.text, complete: true })
    session.dispatch({ type: 'READ_ADVANCE', at: first.at })
    expect(session.getView()).not.toBe(first)
    session.dispatch({ type: 'QUICK_LOAD' })
    const restored = session.getView()
    if (restored.screen !== 'dialogue') throw new Error('Expected a dialogue restore')
    expect(restored.at.nodeId).toBe(first.at.nodeId)
    expect(restored.at.epoch).toBeGreaterThan(first.at.epoch)
    session.dispatch({ type: 'READ_ADVANCE', at: first.at })
    expect(session.reading.getSnapshot()).toEqual({ text: '', complete: false })
    await session.idle()
    session.dispose()
  })
})

const timedLine = {
  ...line,
  text: 'aaaa bbbb cccc dddd eeee ffff gggg hhhh iiii jjjj kkkk llll mmmm nnnn oooo ppppp',
}

describe('reading controls', () => {
  it('preserves 4.35 seconds across overlapping Settings and visibility pauses', () => {
    const { env, timers, setPreferences, elapse } = testEnvironment()
    const advances: number[] = []
    const reading = createReadingController(env, (at) => advances.push(at.seq))
    reading.connect()
    reading.show(timedLine)
    reading.toggleAuto()
    expect(timers.at(-1)?.due).toBe(6350)
    elapse(2000)
    const stale = timers.at(-1)!
    reading.setOverlay('settings', true)
    setPreferences({ hidden: true })
    elapse(60_000)
    setPreferences({ hidden: false })
    stale.callback()
    expect(advances).toEqual([])
    expect(stale.canceled).toBe(true)
    reading.setOverlay('settings', false)
    stale.callback()
    elapse(4349)
    expect(advances).toEqual([])
    elapse(1)
    expect(advances).toEqual([0])
    elapse(60_000)
    expect(advances).toEqual([0])
  })

  it('gives overdue Auto a fresh 350 ms and stops Auto at a choice', () => {
    const { env, elapse, timers } = testEnvironment()
    let advances = 0
    const reading = createReadingController(env, () => { advances++ })
    reading.show(timedLine)
    elapse(9000)
    reading.toggleAuto()
    elapse(349)
    expect(advances).toBe(0)
    elapse(1)
    expect(advances).toBe(1)
    reading.show({ ...timedLine, at: { ...line.at, seq: 1 }, key: 'second' }, 'advance')
    const stale = timers.at(-1)!
    reading.show({ screen: 'choice', key: 'choice', at: { ...line.at, seq: 2 }, options: [] }, 'advance')
    stale.callback()
    elapse(15_000)
    expect(reading.getControlsSnapshot().auto).toBe(false)
    expect(advances).toBe(1)
  })

  it('manual completion rebases the Auto deadline without causing navigation', () => {
    const { env, elapse, timers } = testEnvironment()
    const long = { ...line, text: [...Array<string>(15).fill('a'.repeat(24)), 'b'.repeat(25)].join(' ') }
    let advances = 0
    const reading = createReadingController(env, () => { advances++ })
    reading.show(long)
    reading.toggleAuto()
    expect(timers.at(-1)?.due).toBe(10_350)
    elapse(7000)
    const stale = timers.at(-1)!
    expect(reading.advance(line.at)).toBe(false)
    expect(reading.getSnapshot().complete).toBe(true)
    expect(timers.at(-1)?.due).toBe(7350)
    stale.callback()
    elapse(349)
    expect(advances).toBe(0)
    elapse(1)
    expect(advances).toBe(1)
  })

  it('retains reveal progress across speed changes and honors effective reduced motion', () => {
    const { env, tick, setPreferences } = testEnvironment()
    const reading = createReadingController(env)
    reading.connect()
    reading.subscribe(() => {})
    reading.show(line)
    tick(37.5)
    expect(reading.getSnapshot().text).toBe('a\u0306\u0301')
    reading.setSettings({ speed: 20 })
    tick(25)
    expect(reading.getSnapshot().text).toBe('a\u0306\u0301b')
    reading.setSettings({ reducedMotion: true })
    expect(reading.getSnapshot().complete).toBe(true)
    setPreferences({ reducedMotion: true })
    reading.resetSettings()
    reading.show({ ...line, text: 'Next line' })
    expect(reading.getSnapshot().complete).toBe(true)
    expect(reading.getControlsSnapshot().settings).toEqual({ speed: 40, instant: false, reducedMotion: false, graphics: 'auto' })
    setPreferences({ reducedMotion: false })
    expect(reading.getSnapshot().text).toBe('Next line')
  })

  it('keeps a valid graphics choice, rejects unknown ones and resets to auto (P-005)', () => {
    const reading = createReadingController(testEnvironment().env)
    reading.setSettings({ graphics: 'low' })
    expect(reading.getControlsSnapshot().settings.graphics).toBe('low')
    reading.setSettings({ graphics: 'ultra' as never })
    expect(reading.getControlsSnapshot().settings.graphics).toBe('low')
    reading.resetSettings()
    expect(reading.getControlsSnapshot().settings.graphics).toBe('auto')
  })

  it('records completed departures and resets mode, HUD and history after an accepted same-node restore', async () => {
    const { env, timers, elapse } = testEnvironment()
    const session = createSession({ graph, newRunId: () => 'run', reading: env })
    session.dispatch({ type: 'START' })
    const first = session.getView()
    if (first.screen !== 'dialogue') throw new Error('Expected a dialogue entry')
    expect(session.reading.getControlsSnapshot().backlog).toEqual([])
    session.dispatch({ type: 'READ_ADVANCE', at: first.at })
    expect(session.reading.getControlsSnapshot().backlog).toEqual([])
    session.dispatch({ type: 'READ_ADVANCE', at: first.at })
    expect(session.reading.getControlsSnapshot().backlog).toMatchObject([{ text: first.text }])
    const next = session.getView()
    if (next.screen !== 'dialogue') throw new Error('Expected a second dialogue line')
    session.dispatch({ type: 'QUICK_SAVE' })
    await session.idle()
    session.reading.toggleAuto()
    session.reading.setHudHidden(true)
    const stale = timers.at(-1)!
    session.dispatch({ type: 'QUICK_LOAD' })
    const restored = session.getView()
    if (restored.screen !== 'dialogue') throw new Error('Expected restored dialogue')
    expect(restored.at.nodeId).toBe(next.at.nodeId)
    expect(restored.at.epoch).toBeGreaterThan(next.at.epoch)
    stale.callback()
    elapse(20_000)
    expect(session.getView()).toBe(restored)
    expect(session.reading.getControlsSnapshot()).toMatchObject({ auto: false, hudHidden: false, backlog: [] })
    await session.idle()
    session.dispose()
  })

  it('publishes controls separately from glyph frames and never records a partial departure', () => {
    const { env, tick } = testEnvironment()
    const reading = createReadingController(env)
    let updates = 0
    reading.subscribeControls(() => { updates++ })
    reading.subscribe(() => {})
    reading.show(line)
    tick(25)
    reading.show({ ...line, key: 'other' }, 'advance')
    expect(reading.getControlsSnapshot().backlog).toEqual([])
    expect(updates).toBe(0)
  })
})
