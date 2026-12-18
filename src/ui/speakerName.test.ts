import { describe, expect, it } from 'vitest'
import { speakerAccent, speakerName } from './speakerName'

describe('speakerName', () => {
  it('prefers the cast table', () => {
    expect(speakerName('SPK_2', { SPK_2: { name: 'Sơ Mathilde', accent: '#f3bed1' } })).toBe('Sơ Mathilde')
    expect(speakerAccent('SPK_2', { SPK_2: { name: 'Sơ Mathilde', accent: '#f3bed1' } })).toBe('#f3bed1')
  })

  it('never shows a technical id', () => {
    expect(speakerName('SPK_0')).toBe('Nhân vật 1')
    expect(speakerName('SPK_12')).toBe('Nhân vật 13')
  })

  it('keeps names that are already human-readable', () => {
    expect(speakerName('Lucien')).toBe('Lucien')
  })
})
