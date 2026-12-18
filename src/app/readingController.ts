import type { Stamp } from '../contracts/runtime'
import { GraphicsQualitySchema, type ReadingControlsSnapshot, type ReadingOverlay, type ReadingSettings, type ReadingSnapshot, type ViewModel } from '../contracts/view'
import type { MonotonicClock } from '../ports/clock'
import { appendBacklog } from './readingBacklog'
import {
  AUTO_BUFFER_MS, DEFAULT_REVEAL_SPEED, MAX_REVEAL_SPEED, MIN_REVEAL_SPEED, autoAdvanceAt, changeRevealSpeed,
  createActiveClock, finishReveal, sampleReveal, startReveal, type Reveal,
} from './readingTiming'

type Preferences = { hidden: boolean; reducedMotion: boolean }

export type ReadingEnvironment = {
  clock: MonotonicClock
  /** Schedulers queue callbacks asynchronously and return a cancel function. */
  scheduleFrame?: (callback: () => void) => () => void
  scheduleDelay?: (ms: number, callback: () => void) => () => void
  getPreferences?: () => Preferences
  subscribePreferences?: (listener: () => void) => () => void
}

type PauseReason = ReadingOverlay | 'hidden' | 'disconnected'
type Transition = 'advance' | 'reset'
type Dialogue = Extract<ViewModel, { screen: 'dialogue' }>
const empty: ReadingSnapshot = { text: '', complete: true }
const defaults: Preferences = { hidden: false, reducedMotion: false }
const defaultSettings: ReadingSettings = { speed: DEFAULT_REVEAL_SPEED, instant: false, reducedMotion: false, graphics: 'auto' }
const overlays: readonly ReadingOverlay[] = ['save-dialog', 'confirmation', 'settings', 'backlog', 'system-menu']
const noop = () => {}

function sameStamp(a: Stamp, b: Stamp) {
  return a.runId === b.runId && a.epoch === b.epoch && a.seq === b.seq && a.nodeId === b.nodeId
}

/** Owns presentation timing. The session alone translates input into reducer commands. */
export function createReadingController(env: ReadingEnvironment, requestAutoAdvance?: (at: Stamp) => void) {
  const clock = createActiveClock(env.clock)
  const reasons = new Set<PauseReason>()
  const listeners = new Set<() => void>()
  const controlsListeners = new Set<() => void>()
  let line: { view: Dialogue; reveal: Reveal } | null = null
  let snapshot = empty
  let controls: ReadingControlsSnapshot = {
    auto: false, hudHidden: false, settings: defaultSettings, systemReducedMotion: false, backlog: [],
  }
  let frameGeneration = 0
  let autoGeneration = 0
  let cancelFrame: (() => void) | undefined
  let cancelAuto: (() => void) | undefined
  let autoNotBefore = 0
  let disconnect: (() => void) | undefined
  let disposed = false

  const isPaused = () => reasons.size !== 0

  function publish() {
    const next = line ? sampleReveal(line.reveal, clock.now()) : empty
    if (snapshot.text === next.text && snapshot.complete === next.complete) return
    snapshot = next
    for (const listener of [...listeners]) listener()
  }

  function updateControls(patch: Partial<ReadingControlsSnapshot>) {
    const next = { ...controls, ...patch }
    if (next.auto === controls.auto && next.hudHidden === controls.hudHidden && next.settings === controls.settings &&
      next.systemReducedMotion === controls.systemReducedMotion && next.backlog === controls.backlog) return
    controls = next
    for (const listener of [...controlsListeners]) listener()
  }

  function invalidateFrame() {
    frameGeneration++
    cancelFrame?.()
    cancelFrame = undefined
  }

  function invalidateAuto() {
    autoGeneration++
    cancelAuto?.()
    cancelAuto = undefined
  }

  function scheduleFrame() {
    if (disposed || !env.scheduleFrame || cancelFrame || !line || snapshot.complete || isPaused() || !listeners.size) return
    const token = ++frameGeneration
    cancelFrame = env.scheduleFrame(() => {
      if (token !== frameGeneration) return
      cancelFrame = undefined
      publish()
      scheduleFrame()
    })
  }

  function deadline() {
    return line ? Math.max(autoNotBefore, autoAdvanceAt(line.reveal)) : Infinity
  }

  function scheduleAuto() {
    if (disposed || !env.scheduleDelay || !requestAutoAdvance || cancelAuto || !controls.auto || !line || isPaused()) return
    const stamp = line.view.at
    const token = ++autoGeneration
    cancelAuto = env.scheduleDelay(Math.max(0, deadline() - clock.now()), () => {
      // A canceled timeout can already be queued. The current stamp alone is insufficient.
      if (token !== autoGeneration || disposed || !controls.auto || isPaused() || !line || !sameStamp(stamp, line.view.at)) return
      cancelAuto = undefined
      if (clock.now() < deadline()) {
        scheduleAuto()
        return
      }
      requestAutoAdvance(stamp)
    })
  }

  function reschedule() {
    invalidateFrame()
    invalidateAuto()
    publish()
    scheduleFrame()
    scheduleAuto()
  }

  function setPaused(reason: PauseReason, paused: boolean) {
    if (disposed || paused === reasons.has(reason)) return
    if (paused) {
      clock.pause(reason)
      reasons.add(reason)
    } else {
      clock.resume(reason)
      reasons.delete(reason)
    }
    reschedule()
  }

  function applySpeed(settings: ReadingSettings, systemReducedMotion: boolean) {
    if (line) {
      const speed = settings.instant || settings.reducedMotion || systemReducedMotion ? 'instant' : settings.speed
      line.reveal = changeRevealSpeed(line.reveal, speed, clock.now())
    }
  }

  function syncPreferences() {
    const preferences = env.getPreferences?.() ?? defaults
    setPaused('hidden', preferences.hidden)
    if (controls.systemReducedMotion === preferences.reducedMotion) return
    applySpeed(controls.settings, preferences.reducedMotion)
    updateControls({ systemReducedMotion: preferences.reducedMotion })
    reschedule()
  }

  function connect() {
    if (disposed || disconnect) return noop
    syncPreferences()
    setPaused('disconnected', false)
    const stop = env.subscribePreferences?.(syncPreferences)
    const detach = () => {
      if (disconnect !== detach) return
      disconnect = undefined
      stop?.()
      setPaused('disconnected', true)
      for (const overlay of overlays) setPaused(overlay, false)
    }
    disconnect = detach
    return detach
  }

  function setSettings(patch: Partial<ReadingSettings>) {
    if (disposed) return
    const next = { ...controls.settings, ...patch }
    if (!Number.isInteger(next.speed) || next.speed < MIN_REVEAL_SPEED || next.speed > MAX_REVEAL_SPEED) return
    if (!GraphicsQualitySchema.safeParse(next.graphics).success) return
    if (next.speed === controls.settings.speed && next.instant === controls.settings.instant &&
      next.reducedMotion === controls.settings.reducedMotion && next.graphics === controls.settings.graphics) return
    applySpeed(next, controls.systemReducedMotion)
    updateControls({ settings: next })
    reschedule()
  }

  function show(view: ViewModel, transition?: Transition) {
    if (disposed) return
    const now = clock.now()
    const backlog = transition === 'reset' ? [] : transition === 'advance' && line && sampleReveal(line.reveal, now).complete
      ? appendBacklog(controls.backlog, { key: line.view.key, speaker: line.view.speaker, text: line.view.text })
      : controls.backlog
    const resetMode = transition === 'reset' || view.screen !== 'dialogue'
    autoNotBefore = 0
    line = view.screen === 'dialogue' ? {
      view,
      reveal: startReveal(view.text, now, {
        speed: controls.settings.instant ? 'instant' : controls.settings.speed,
        reducedMotion: controls.systemReducedMotion || controls.settings.reducedMotion,
        locale: 'vi',
      }),
    } : null
    updateControls({ auto: resetMode ? false : controls.auto, hudHidden: resetMode ? false : controls.hudHidden, backlog })
    reschedule()
  }

  return {
    connect,
    getSnapshot: () => snapshot,
    getControlsSnapshot: () => controls,
    isPaused,
    subscribe(listener: () => void) {
      if (disposed) return noop
      listeners.add(listener)
      publish()
      scheduleFrame()
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) invalidateFrame()
      }
    },
    subscribeControls(listener: () => void) {
      if (disposed) return noop
      controlsListeners.add(listener)
      return () => { controlsListeners.delete(listener) }
    },
    setOverlay: (overlay: ReadingOverlay, open: boolean) => setPaused(overlay, open),
    setSettings,
    resetSettings: () => setSettings(defaultSettings),
    toggleAuto() {
      if (disposed || !line || isPaused()) return
      const enabled = !controls.auto
      const now = clock.now()
      autoNotBefore = enabled && now >= autoAdvanceAt(line.reveal) ? now + AUTO_BUFFER_MS : 0
      updateControls({ auto: enabled })
      invalidateAuto()
      scheduleAuto()
    },
    setHudHidden(hidden: boolean) {
      if (disposed || !line || isPaused()) return
      updateControls({ hudHidden: hidden })
    },
    show,
    advance(at: Stamp) {
      if (disposed || !line || isPaused() || !sameStamp(at, line.view.at)) return false
      const now = clock.now()
      if (sampleReveal(line.reveal, now).complete) return true
      line.reveal = finishReveal(line.reveal, now)
      reschedule()
      return false
    },
    dispose() {
      disposed = true
      disconnect?.()
      invalidateFrame()
      invalidateAuto()
      listeners.clear()
      controlsListeners.clear()
      line = null
    },
  }
}
