// Redraw pacing for the cathedral (Glass UI §7). Pure: time comes in, a decision comes out.
// Full rate while the player is active; about IDLE_RATE redraws per second after IDLE_AFTER_MS
// without input; none while a modal layer covers the scene (the canvas redraws only on change).
// These are redraw counts, never presented as FPS.

export const IDLE_AFTER_MS = 12_000
export const IDLE_RATE = 24
export type PaceMode = 'full' | 'idle' | 'held'

export type Pacer = {
  /** Any pointer, key, wheel or touch input wakes the scene to full rate. */
  input(now: number): void
  mode(now: number, occluded: boolean): PaceMode
  /** Called once per animation frame; true means draw this frame. */
  tick(now: number, occluded: boolean): boolean
}

export function createPacer(start: number): Pacer {
  const interval = 1000 / IDLE_RATE
  let lastInput = start
  let previous = start
  let budget = 0
  const mode = (now: number, occluded: boolean): PaceMode =>
    occluded ? 'held' : now - lastInput >= IDLE_AFTER_MS ? 'idle' : 'full'
  return {
    input(now) { lastInput = now },
    mode,
    tick(now, occluded) {
      const elapsed = Math.max(0, now - previous)
      previous = now
      const current = mode(now, occluded)
      if (current !== 'idle') {
        budget = 0
        return current === 'full'
      }
      // A budget, not a modulo: on a 60 Hz display this alternates 2- and 3-frame gaps, averaging 24/s.
      budget = Math.min(budget + elapsed, interval * 2)
      if (budget < interval) return false
      budget -= interval
      return true
    },
  }
}
