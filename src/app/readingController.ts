import type { Stamp } from '../contracts/runtime'
import type { Settings, SettingsGroup } from '../contracts/settings'
import type { ReadingControlsSnapshot, ReadingOverlay, ReadingSnapshot, ViewModel } from '../contracts/view'
import type { MonotonicClock } from '../ports/clock'
import type { PreferencesPort } from '../ports/preferences'
import { appendBacklog } from './readingBacklog'
import { createReadHistory } from './readHistory'
import {
  AUTO_BUFFER_MS, autoAdvanceAt, changeRevealSpeed, createActiveClock, finishReveal, sampleReveal, startReveal,
  type Reveal, type RevealSpeed,
} from './readingTiming'
import { autoFactor, createSettingsStore, revealRate } from './settings'

type Preferences = { hidden: boolean; reducedMotion: boolean }

export type ReadingEnvironment = {
  clock: MonotonicClock
  /** Schedulers queue callbacks asynchronously and return a cancel function. */
  scheduleFrame?: (callback: () => void) => () => void
  scheduleDelay?: (ms: number, callback: () => void) => () => void
  getPreferences?: () => Preferences
  subscribePreferences?: (listener: () => void) => () => void
  /** Where settings outlive a visit (P-005, Phase III). Read once, synchronously, at creation. */
  settingsStore?: PreferencesPort
  /** Where read history outlives a visit (Phase III). Read once at creation. */
  readStore?: PreferencesPort
}

/** Time between skipped lines. Fast, but every line still renders once and lands in the backlog. */
export const SKIP_INTERVAL_MS = 60

type PauseReason = ReadingOverlay | 'hidden' | 'disconnected'
type Transition = 'advance' | 'reset'
type Dialogue = Extract<ViewModel, { screen: 'dialogue' }>
const empty: ReadingSnapshot = { text: '', complete: true }
const defaults: Preferences = { hidden: false, reducedMotion: false }
const overlays: readonly ReadingOverlay[] = ['save-dialog', 'confirmation', 'settings', 'backlog', 'system-menu', 'extras', 'info', 'psyche']
const noop = () => {}

function sameStamp(a: Stamp, b: Stamp) {
  return a.runId === b.runId && a.epoch === b.epoch && a.seq === b.seq && a.nodeId === b.nodeId
}

function revealSpeed(settings: Settings, systemReducedMotion: boolean): RevealSpeed {
  const { text, accessibility } = settings
  return text.instant || text.reveal === 'fade' || accessibility.reducedMotion || systemReducedMotion
    ? 'instant' : revealRate(text.speed)
}

/** Owns presentation timing. The session alone translates input into reducer commands. */
export function createReadingController(env: ReadingEnvironment, requestAutoAdvance?: (at: Stamp) => void) {
  const clock = createActiveClock(env.clock)
  const settingsStore = createSettingsStore(env.settingsStore)
  const history = createReadHistory(env.readStore)
  const reasons = new Set<PauseReason>()
  const listeners = new Set<() => void>()
  const controlsListeners = new Set<() => void>()
  const pauseListeners = new Set<() => void>()
  let line: { view: Dialogue; reveal: Reveal } | null = null
  let snapshot = empty
  let controls: ReadingControlsSnapshot = {
    auto: false, skip: false, skipHeld: false, hudHidden: false, settings: settingsStore.get(),
    systemReducedMotion: false, backlog: [], currentRead: false,
  }
  let skipOn = false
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
    if ((Object.keys(next) as (keyof ReadingControlsSnapshot)[]).every((k) => next[k] === controls[k])) return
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
    return line ? Math.max(autoNotBefore, autoAdvanceAt(line.reveal, 0, autoFactor(controls.settings.text.autoDelay))) : Infinity
  }

  const skipping = () => controls.skip || controls.skipHeld
  function scheduleSkip() {
    if (disposed || !env.scheduleDelay || !requestAutoAdvance || cancelAuto || !skipping() || !line || isPaused()) return
    const stamp = line.view.at
    if (!history.has(stamp.nodeId)) {
      // An unread line ends toggled Skip; a held key simply waits here.
      if (skipOn) { skipOn = false; updateControls({ skip: false }) }
      return
    }
    const token = ++autoGeneration
    cancelAuto = env.scheduleDelay(SKIP_INTERVAL_MS, () => {
      if (token !== autoGeneration || disposed || !skipping() || isPaused() || !line || !sameStamp(stamp, line.view.at)) return
      cancelAuto = undefined
      line.reveal = finishReveal(line.reveal, clock.now())
      publish()
      requestAutoAdvance(stamp)
    })
  }

  function scheduleAuto() {
    if (skipping()) return scheduleSkip()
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
    const wasPaused = isPaused()
    if (paused) {
      clock.pause(reason)
      reasons.add(reason)
    } else {
      clock.resume(reason)
      reasons.delete(reason)
    }
    if (wasPaused !== isPaused()) for (const listener of [...pauseListeners]) listener()
    reschedule()
  }

  function applySpeed(settings: Settings, systemReducedMotion: boolean) {
    if (line) line.reveal = changeRevealSpeed(line.reveal, revealSpeed(settings, systemReducedMotion), clock.now())
  }

  function syncPreferences() {
    const preferences = env.getPreferences?.() ?? defaults
    setPaused('hidden', preferences.hidden)
    if (controls.systemReducedMotion === preferences.reducedMotion) return
    applySpeed(controls.settings, preferences.reducedMotion)
    updateControls({ systemReducedMotion: preferences.reducedMotion })
    reschedule()
  }

  const stopSettings = settingsStore.subscribe(() => {
    if (disposed) return
    const next = settingsStore.get()
    applySpeed(next, controls.systemReducedMotion)
    updateControls({ settings: next })
    reschedule()
  })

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

  function show(view: ViewModel, transition?: Transition) {
    if (disposed) return
    const now = clock.now()
    const departed = transition === 'advance' && line && sampleReveal(line.reveal, now).complete ? line.view : null
    if (departed) history.mark(departed.at.nodeId)
    const backlog = transition === 'reset' ? [] : departed
      ? appendBacklog(controls.backlog, { key: departed.key, kind: 'line', speaker: departed.speaker, text: departed.text, nodeId: departed.at.nodeId })
      : controls.backlog
    const { gameplay } = controls.settings
    const reset = transition === 'reset'
    const keepAuto = !reset && (view.screen === 'dialogue' || (view.screen === 'choice' && gameplay.autoAfterChoice))
    if (reset || view.screen === 'end' || (view.screen === 'choice' && gameplay.stopSkipAtChoices)) skipOn = false
    autoNotBefore = 0
    line = view.screen === 'dialogue' ? {
      view,
      reveal: startReveal(view.text, now, { speed: revealSpeed(controls.settings, controls.systemReducedMotion), locale: 'vi' }),
    } : null
    updateControls({
      auto: keepAuto ? controls.auto : false,
      skip: skipOn,
      hudHidden: reset || view.screen !== 'dialogue' ? false : controls.hudHidden,
      backlog,
      currentRead: line ? history.has(line.view.at.nodeId) : false,
    })
    reschedule()
  }

  return {
    connect,
    getSnapshot: () => snapshot,
    getControlsSnapshot: () => controls,
    isPaused,
    subscribePause(listener: () => void) {
      if (disposed) return noop
      pauseListeners.add(listener)
      return () => { pauseListeners.delete(listener) }
    },
    /** Active (unpaused) milliseconds since creation: playtime excludes menus and hidden tabs. */
    activeNow: () => clock.now(),
    isRead: (nodeId: string) => history.has(nodeId),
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
    updateSettings<G extends SettingsGroup>(group: G, patch: Partial<Settings[G]>) {
      return !disposed && settingsStore.update(group, patch)
    },
    resetSettings(group?: SettingsGroup) {
      if (!disposed) settingsStore.reset(group)
    },
    previewText(text: string) {
      const reveal = startReveal(text, 0, { speed: revealSpeed(controls.settings, controls.systemReducedMotion), locale: 'vi' })
      return (elapsedMs: number) => sampleReveal(reveal, elapsedMs)
    },
    toggleAuto() {
      if (disposed || !line || isPaused()) return
      const enabled = !controls.auto
      const now = clock.now()
      autoNotBefore = enabled && now >= autoAdvanceAt(line.reveal, 0, autoFactor(controls.settings.text.autoDelay)) ? now + AUTO_BUFFER_MS : 0
      if (enabled) skipOn = false
      updateControls({ auto: enabled, skip: skipOn })
      invalidateAuto()
      scheduleAuto()
    },
    toggleSkip() {
      if (disposed || !line || isPaused()) return
      skipOn = !skipOn
      updateControls({ skip: skipOn, auto: skipOn ? false : controls.auto })
      invalidateAuto()
      scheduleAuto()
    },
    setSkipHeld(held: boolean) {
      if (disposed || held === controls.skipHeld) return
      updateControls({ skipHeld: held })
      invalidateAuto()
      scheduleAuto()
    },
    /** Records the option the player picked, so the backlog shows the decision in place. */
    noteChoice(view: Extract<ViewModel, { screen: 'choice' }>, optionId: string) {
      const option = view.options.find((o) => o.id === optionId)
      if (disposed || !option) return
      updateControls({
        backlog: appendBacklog(controls.backlog, { key: `${view.key}:choice`, kind: 'choice', speaker: '', text: option.label, nodeId: view.at.nodeId }),
      })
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
      stopSettings()
      disconnect?.()
      invalidateFrame()
      invalidateAuto()
      listeners.clear()
      controlsListeners.clear()
      pauseListeners.clear()
      line = null
    },
  }
}
