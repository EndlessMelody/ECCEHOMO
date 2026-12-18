import type { MonotonicClock } from '../ports/clock'

export const DEFAULT_REVEAL_SPEED = 40
export const MIN_REVEAL_SPEED = 15
export const MAX_REVEAL_SPEED = 90
export const AUTO_BUFFER_MS = 350

export type RevealSpeed = number | 'instant'
type PauseReason = string | symbol

/** Converts monotonic wall time into elapsed time that only runs outside pauses. */
export function createActiveClock(clock: MonotonicClock) {
  const reasons = new Set<PauseReason>()
  let elapsedMs = 0
  let resumedAtMs = clock.now()

  const now = () => reasons.size === 0 ? elapsedMs + (clock.now() - resumedAtMs) : elapsedMs

  return {
    now,
    pause(reason: PauseReason) {
      if (reasons.has(reason)) return
      if (reasons.size === 0) elapsedMs = now()
      reasons.add(reason)
    },
    resume(reason: PauseReason) {
      if (reasons.delete(reason) && reasons.size === 0) resumedAtMs = clock.now()
    },
  }
}

type RevealOptions = {
  speed?: RevealSpeed
  reducedMotion?: boolean
  locale?: string
  /** Omit to use Intl.Segmenter. Null represents an environment without segmentation. */
  segmenter?: Pick<Intl.Segmenter, 'segment'> | null
}

export type Reveal = Readonly<{
  text: string
  graphemeEnds: readonly number[]
  enteredAtMs: number
  readingDurationMs: number
  anchorMs: number
  graphemesAtAnchor: number
  speed: RevealSpeed
}>

function validateSpeed(speed: RevealSpeed) {
  if (speed === 'instant') return
  if (!Number.isFinite(speed) || speed < MIN_REVEAL_SPEED || speed > MAX_REVEAL_SPEED) {
    throw new RangeError('Reveal speed must be between 15 and 90 graphemes per second, or instant.')
  }
}

function readingDurationMs(text: string) {
  const words = text.trim()
  const tokens = words ? words.split(/\s+/u).length : 0
  return (tokens * 60_000) / 160
}

/** Segment once on line entry. All subsequent sampling uses grapheme end offsets. */
export function startReveal(text: string, enteredAtMs: number, options: RevealOptions = {}): Reveal {
  const speed = options.speed ?? DEFAULT_REVEAL_SPEED
  validateSpeed(speed)
  const segmenter = options.segmenter === undefined
    ? (typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter(options.locale, { granularity: 'grapheme' })
      : null)
    : options.segmenter
  const graphemeEnds = segmenter
    ? Array.from(segmenter.segment(text), ({ index, segment }) => index + segment.length)
    : text ? [text.length] : []
  const immediate = speed === 'instant' || options.reducedMotion || !segmenter

  return {
    text,
    graphemeEnds,
    enteredAtMs,
    readingDurationMs: readingDurationMs(text),
    anchorMs: enteredAtMs,
    graphemesAtAnchor: immediate ? graphemeEnds.length : 0,
    speed: immediate ? 'instant' : speed,
  }
}

export function revealCompletesAt(reveal: Reveal): number {
  if (reveal.speed === 'instant') return reveal.anchorMs
  const remaining = reveal.graphemeEnds.length - reveal.graphemesAtAnchor
  return reveal.anchorMs + (remaining * 1000) / reveal.speed
}

function progressAt(reveal: Reveal, activeMs: number): number {
  if (activeMs >= revealCompletesAt(reveal) || reveal.speed === 'instant') return reveal.graphemeEnds.length
  const elapsedMs = Math.max(0, activeMs - reveal.anchorMs)
  return reveal.graphemesAtAnchor + (elapsedMs * reveal.speed) / 1000
}

export function sampleReveal(reveal: Reveal, activeMs: number) {
  const count = Math.min(Math.floor(progressAt(reveal, activeMs)), reveal.graphemeEnds.length)
  const complete = count === reveal.graphemeEnds.length
  return { text: complete ? reveal.text : reveal.text.slice(0, reveal.graphemeEnds[count - 1] ?? 0), complete }
}

/** Changes the slope while keeping both completed graphemes and fractional progress. */
export function changeRevealSpeed(reveal: Reveal, speed: RevealSpeed, activeMs: number): Reveal {
  validateSpeed(speed)
  if (activeMs >= revealCompletesAt(reveal) || speed === reveal.speed) return reveal
  if (speed === 'instant') return finishReveal(reveal, activeMs)
  return { ...reveal, speed, anchorMs: activeMs, graphemesAtAnchor: progressAt(reveal, activeMs) }
}

/** Completes the presentation without dispatching navigation or restarting reading time. */
export function finishReveal(reveal: Reveal, activeMs: number): Reveal {
  if (activeMs >= revealCompletesAt(reveal)) return reveal
  return { ...reveal, speed: 'instant', anchorMs: activeMs, graphemesAtAnchor: reveal.graphemeEnds.length }
}

/** Deadline in active milliseconds. Synthetic voice duration is relative to line entry.
 *  `readingFactor` scales the reading-time estimate (the player's Auto delay setting). */
export function autoAdvanceAt(reveal: Reveal, voiceDurationMs = 0, readingFactor = 1): number {
  const voiceMs = Number.isFinite(voiceDurationMs) && voiceDurationMs > 0 ? voiceDurationMs : 0
  const factor = Number.isFinite(readingFactor) && readingFactor > 0 ? readingFactor : 1
  return Math.max(
    reveal.enteredAtMs + reveal.readingDurationMs * factor,
    revealCompletesAt(reveal),
    reveal.enteredAtMs + voiceMs,
  ) + AUTO_BUFFER_MS
}
