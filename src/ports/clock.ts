/** Monotonic time in milliseconds from an arbitrary origin. */
export interface MonotonicClock {
  now(): number
}
