import { describe, expect, it } from 'vitest'
import {
  autoAdvanceAt,
  changeRevealSpeed,
  createActiveClock,
  finishReveal,
  revealCompletesAt,
  sampleReveal,
  startReveal,
} from './readingTiming'
import { createFakeClock } from './testing/fakeClock'

const text = 'aaaa bbbb cccc dddd eeee ffff gggg hhhh iiii jjjj kkkk llll mmmm nnnn oooo ppppp'

describe('line reveal', () => {
  it('reveals Vietnamese combining marks and multi-code-point emoji as complete graphemes at 40/s', () => {
    const vietnamese = 'a\u0306\u0301'
    const emoji = '👩🏽‍🚀'
    const line = startReveal(vietnamese + emoji + '!', 100, { locale: 'vi' })
    expect(sampleReveal(line, 124)).toEqual({ text: '', complete: false })
    expect(sampleReveal(line, 125)).toEqual({ text: vietnamese, complete: false })
    expect(sampleReveal(line, 149).text).toBe(vietnamese)
    expect(sampleReveal(line, 150).text).toBe(vietnamese + emoji)
    expect(sampleReveal(line, 175)).toEqual({ text: vietnamese + emoji + '!', complete: true })
  })

  it('shows the entire string in instant mode, reduced motion, or without segmentation', () => {
    const lineText = 'Đọc thử 👩🏽‍🚀'
    for (const options of [{ speed: 'instant' as const }, { reducedMotion: true }, { segmenter: null }]) {
      const line = startReveal(lineText, 12, options)
      expect(sampleReveal(line, 12)).toEqual({ text: lineText, complete: true })
      expect(revealCompletesAt(line)).toBe(12)
    }
    expect(sampleReveal(startReveal('', 0), 0)).toEqual({ text: '', complete: true })
  })

  it('supports both speed limits and rejects invalid speeds', () => {
    expect(revealCompletesAt(startReveal('x'.repeat(90), 0, { speed: 15 }))).toBe(6000)
    expect(revealCompletesAt(startReveal('x'.repeat(90), 0, { speed: 90 }))).toBe(1000)
    for (const speed of [14, 91, Number.NaN, Infinity]) {
      expect(() => startReveal('Text', 0, { speed })).toThrow(RangeError)
    }
  })

  it('samples directly from elapsed time and preserves fractional progress across speed changes', () => {
    const line = startReveal(text, 0)
    expect(revealCompletesAt(line)).toBe(2000)
    const slower = changeRevealSpeed(line, 20, 1012.5)
    expect(sampleReveal(slower, 1012.5)).toEqual(sampleReveal(line, 1012.5))
    expect(sampleReveal(slower, 1037.5).text).toBe(text.slice(0, 41))
    expect(revealCompletesAt(slower)).toBe(2987.5)
    expect(sampleReveal(slower, 2987.5)).toEqual({ text, complete: true })
    expect(sampleReveal(line, 2500)).toEqual({ text, complete: true })
    expect(changeRevealSpeed(line, 20, 2500)).toBe(line)
  })
})

describe('active time and Auto deadline', () => {
  it('leaves exactly 4.35 active seconds after nested Settings and visibility pauses', () => {
    const wall = createFakeClock(100)
    const active = createActiveClock(wall)
    const line = startReveal(text, active.now())
    const at = autoAdvanceAt(line)
    expect(at).toBe(6350)
    wall.advance(2000)
    expect(sampleReveal(line, active.now()).complete).toBe(true)
    active.pause('settings')
    active.pause('hidden')
    active.pause('hidden')
    wall.advance(60_000)
    active.resume('hidden')
    active.resume('hidden')
    expect(at - active.now()).toBe(4350)
    wall.advance(750)
    expect(at - active.now()).toBe(4350)
    active.resume('settings')
    wall.advance(4349)
    expect(active.now()).toBe(at - 1)
    wall.advance(1)
    expect(active.now()).toBe(at)
  })

  it('uses the longest parallel interval and treats missing or invalid voice as zero', () => {
    const line = startReveal(text, 250)
    for (const duration of [undefined, 0, -1, Infinity, NaN, 3000]) {
      expect(autoAdvanceAt(line, duration)).toBe(6600)
    }
    expect(autoAdvanceAt(line, 8000)).toBe(8600)
    expect(autoAdvanceAt(startReveal('  one\ttwo\n three  ', 0, { speed: 'instant' }))).toBe(1475)
    expect(autoAdvanceAt(startReveal(text, 0, { reducedMotion: true }))).toBe(6350)
  })

  it('uses actual manual completion without restarting the reading estimate', () => {
    const longLine = [...Array<string>(15).fill('a'.repeat(24)), 'b'.repeat(25)].join(' ')
    const line = startReveal(longLine, 0, { speed: 40 })
    expect(revealCompletesAt(line)).toBe(10000)
    expect(autoAdvanceAt(line)).toBe(10350)
    const complete = finishReveal(line, 7000)
    expect(sampleReveal(complete, 7000).complete).toBe(true)
    expect(autoAdvanceAt(complete)).toBe(7350)
    expect(autoAdvanceAt(finishReveal(line, 1000))).toBe(6350)
    expect(finishReveal(complete, 8000)).toBe(complete)
    expect(autoAdvanceAt(changeRevealSpeed(line, 'instant', 7000))).toBe(7350)
  })
})
