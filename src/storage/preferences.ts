// PreferencesPort over Web Storage (localStorage) and in memory (P-005; settings v2 and read history in Phase III).
// localStorage is synchronous, so the stored choice is known before the first render.
import { PREFERENCES_KEY } from '../contracts/preferences'
import type { PreferencesPort } from '../ports/preferences'

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>

export class WebStoragePreferences implements PreferencesPort {
  private readonly storage: KeyValue | undefined
  private readonly key: string

  constructor(storage: KeyValue | undefined, key = PREFERENCES_KEY) {
    this.storage = storage
    this.key = key
  }

  read(): unknown {
    try {
      const text = this.storage?.getItem(this.key)
      return text == null ? undefined : JSON.parse(text)
    } catch {
      // Blocked storage, or a value that is not JSON: treat as nothing stored.
      return undefined
    }
  }

  write(record: unknown): boolean {
    if (!this.storage) return false
    try {
      this.storage.setItem(this.key, JSON.stringify(record))
      return true
    } catch {
      return false
    }
  }
}

/** Unit tests, and the fallback when Web Storage is unavailable: nothing survives a reload. */
export class MemoryPreferences implements PreferencesPort {
  record: unknown = undefined

  read(): unknown {
    return structuredClone(this.record)
  }

  write(record: unknown): boolean {
    this.record = structuredClone(record)
    return true
  }
}

/** `window.localStorage` itself throws when storage is disabled, so probe it once here. */
export function browserPreferences(key = PREFERENCES_KEY): PreferencesPort {
  let storage: Storage | undefined
  try {
    storage = globalThis.localStorage
  } catch {
    storage = undefined
  }
  return storage ? new WebStoragePreferences(storage, key) : new MemoryPreferences()
}
