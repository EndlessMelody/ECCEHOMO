import type { Quality } from './quality'

export type Tier = {
  /** [min, max] device pixel ratio. High's minimum above 1 supersamples standard-DPI screens. */
  dpr: [number, number]
  dust: number
  petals: number
  reflector: boolean
  post: boolean
  bloom: number
  mist: boolean
}

export const tierSettings: Record<Exclude<Quality, 'off'>, Tier> = {
  high: { dpr: [1.3, 1.75], dust: 1600, petals: 26, reflector: true, post: true, bloom: 0.85, mist: true },
  medium: { dpr: [1, 1.5], dust: 1100, petals: 18, reflector: false, post: true, bloom: 0.7, mist: true },
  low: { dpr: [1, 1], dust: 420, petals: 0, reflector: false, post: false, bloom: 0, mist: false },
}
