import type { MonotonicClock } from '../../ports/clock'

/** Manual monotonic time for timing tests. Advancing never schedules real work. */
export function createFakeClock(startMs = 0): MonotonicClock & { advance(ms: number): void } {
  if (!Number.isFinite(startMs)) throw new RangeError('Clock origin must be finite.')
  let nowMs = startMs
  return {
    now: () => nowMs,
    advance(ms) {
      if (!Number.isFinite(ms) || ms < 0 || !Number.isFinite(nowMs + ms)) {
        throw new RangeError('Clock advancement must be finite and nonnegative.')
      }
      nowMs += ms
    },
  }
}
