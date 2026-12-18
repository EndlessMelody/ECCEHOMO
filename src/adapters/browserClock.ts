import type { ReadingEnvironment } from '../app/readingController'

/** Browser timing and preferences, scoped to the mounted game shell. */
export function createBrowserReadingEnvironment(): ReadingEnvironment {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  return {
    clock: { now: () => performance.now() },
    scheduleFrame(callback) {
      const id = requestAnimationFrame(callback)
      return () => cancelAnimationFrame(id)
    },
    scheduleDelay(ms, callback) {
      const id = window.setTimeout(callback, Math.ceil(ms))
      return () => window.clearTimeout(id)
    },
    getPreferences: () => ({ hidden: document.hidden, reducedMotion: motion.matches }),
    subscribePreferences(listener) {
      document.addEventListener('visibilitychange', listener)
      motion.addEventListener('change', listener)
      return () => {
        document.removeEventListener('visibilitychange', listener)
        motion.removeEventListener('change', listener)
      }
    },
  }
}
