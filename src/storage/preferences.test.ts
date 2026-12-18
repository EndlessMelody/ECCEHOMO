import { describe, expect, it } from 'vitest'
import { PREFERENCES_KEY } from '../contracts/preferences'
import { MemoryPreferences, WebStoragePreferences } from './preferences'

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
  }
}

describe('WebStoragePreferences (P-005)', () => {
  it('writes JSON under the versioned key and reads it back', () => {
    const storage = fakeStorage()
    const store = new WebStoragePreferences(storage)
    expect(store.read()).toBeUndefined()
    expect(store.write({ v: 1, graphics: 'low' })).toBe(true)
    expect(storage.data.get(PREFERENCES_KEY)).toBe('{"v":1,"graphics":"low"}')
    expect(store.read()).toEqual({ v: 1, graphics: 'low' })
  })

  it('reads corrupt JSON as nothing stored', () => {
    expect(new WebStoragePreferences(fakeStorage({ [PREFERENCES_KEY]: '{"v":1,' })).read()).toBeUndefined()
  })

  it('never throws when storage is blocked, full or missing', () => {
    const blocked = {
      getItem: () => { throw new DOMException('denied', 'SecurityError') },
      setItem: () => { throw new DOMException('full', 'QuotaExceededError') },
    }
    const store = new WebStoragePreferences(blocked)
    expect(store.read()).toBeUndefined()
    expect(store.write({ v: 1, graphics: 'off' })).toBe(false)
    const none = new WebStoragePreferences(undefined)
    expect(none.read()).toBeUndefined()
    expect(none.write({ v: 1, graphics: 'off' })).toBe(false)
  })
})

describe('MemoryPreferences', () => {
  it('keeps a copy, not the caller’s object', () => {
    const store = new MemoryPreferences()
    const record = { v: 1, graphics: 'high' }
    store.write(record)
    record.graphics = 'low'
    expect(store.read()).toEqual({ v: 1, graphics: 'high' })
  })
})
