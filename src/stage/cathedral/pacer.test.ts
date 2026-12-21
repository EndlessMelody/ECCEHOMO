// Glass UI §7: redraw pacing. Counts redraws per second of simulated 60 Hz frames (never "FPS").
import { describe, expect, it } from 'vitest'
import { createPacer, IDLE_AFTER_MS } from './pacer'

const FRAME = 1000 / 60
function run(pacer: ReturnType<typeof createPacer>, from: number, ms: number, occluded = false) {
  let draws = 0
  const frames = Math.round(ms / FRAME)
  for (let i = 0; i < frames; i++) if (pacer.tick(from + i * FRAME, occluded)) draws++
  return draws
}

describe('cathedral pacer', () => {
  it('draws every frame while the player is active', () => {
    const pacer = createPacer(0)
    expect(run(pacer, FRAME, 1000)).toBe(60)
    expect(pacer.mode(1000, false)).toBe('full')
  })

  it('drops to about 24 redraws per second after 12 s without input', () => {
    const pacer = createPacer(0)
    run(pacer, FRAME, IDLE_AFTER_MS)
    expect(pacer.mode(IDLE_AFTER_MS + 1, false)).toBe('idle')
    const draws = run(pacer, IDLE_AFTER_MS + 1, 10_000)
    expect(draws).toBeGreaterThanOrEqual(238)
    expect(draws).toBeLessThanOrEqual(241)
  })

  it('wakes to full rate on input', () => {
    const pacer = createPacer(0)
    run(pacer, FRAME, IDLE_AFTER_MS + 2000)
    pacer.input(IDLE_AFTER_MS + 2000)
    expect(pacer.mode(IDLE_AFTER_MS + 2001, false)).toBe('full')
    expect(run(pacer, IDLE_AFTER_MS + 2000 + FRAME, 1000)).toBe(60)
  })

  it('holds behind overlays and does not burst when released', () => {
    const pacer = createPacer(0)
    run(pacer, FRAME, IDLE_AFTER_MS + 500)
    expect(run(pacer, IDLE_AFTER_MS + 500, 5000, true)).toBe(0)
    // Still idle after the overlay: the saved-up time does not turn into a burst of frames.
    expect(run(pacer, IDLE_AFTER_MS + 5500, 200)).toBeLessThanOrEqual(5)
  })
})
