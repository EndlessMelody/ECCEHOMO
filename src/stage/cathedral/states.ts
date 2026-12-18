import type { EnvironmentMood } from '../../contracts/view'

/** Everything a mood may change. Values are multipliers around 1 unless noted. */
export type CathedralState = {
  ambient: number
  windowEmission: number
  /** 0 = whole glass, 1 = cracked and missing panes. */
  glassDamage: number
  candles: number
  dust: number
  petals: number
  /** FogExp2 density. */
  fog: number
  /** 0 = cold lavender key light, 1 = warm gold. */
  temperature: number
}

export const cathedralStates: Record<EnvironmentMood, CathedralState> = {
  innocence: { ambient: 1, windowEmission: 1, glassDamage: 0, candles: 1, dust: 1, petals: 1, fog: 0.02, temperature: 0.62 },
  doubt: { ambient: 0.78, windowEmission: 0.72, glassDamage: 0.12, candles: 0.8, dust: 0.8, petals: 0.4, fog: 0.028, temperature: 0.35 },
  revelation: { ambient: 1.1, windowEmission: 1.45, glassDamage: 0, candles: 1.2, dust: 1.4, petals: 0.6, fog: 0.017, temperature: 0.82 },
  betrayal: { ambient: 0.58, windowEmission: 0.55, glassDamage: 0.85, candles: 0.5, dust: 0.6, petals: 0.2, fog: 0.034, temperature: 0.12 },
  absolution: { ambient: 1.18, windowEmission: 1.25, glassDamage: 0.3, candles: 1.1, dust: 1.1, petals: 1.4, fog: 0.016, temperature: 0.92 },
}

export const moods = Object.keys(cathedralStates) as EnvironmentMood[]
export const stateKeys = Object.keys(cathedralStates.innocence) as (keyof CathedralState)[]
