// Browser coordination between tabs (§10 "Hai tab", P-002). Composition-root only.

/** One writer per profile: the first tab holds the lock until it closes; later tabs are read-only. */
export function acquireWriter(name = 'eccehomo-writer'): Promise<boolean> {
  const locks = globalThis.navigator?.locks
  if (!locks) return Promise.resolve(true) // no Web Locks: revision and lease checks still protect the store
  return new Promise((resolve) => {
    locks
      .request(name, { ifAvailable: true }, (lock) => {
        if (!lock) { resolve(false); return }
        resolve(true)
        return new Promise<void>(() => {}) // held for the life of the page
      })
      .catch(() => resolve(true))
  })
}

/** Tells other tabs that the saves changed so they can re-read the slot list. */
export function createSaveChannel(name = 'eccehomo-saves') {
  if (typeof BroadcastChannel === 'undefined') return undefined
  const channel = new BroadcastChannel(name)
  return {
    post: () => channel.postMessage('changed'),
    listen: (onChange: () => void) => { channel.onmessage = () => onChange() },
  }
}
