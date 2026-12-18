import { expect, it } from 'vitest'
import type { BacklogEntry } from '../contracts/view'
import { appendBacklog, BACKLOG_LIMIT } from './readingBacklog'

it('keeps the latest 200 entries in order without changing previous snapshots', () => {
  let history: readonly BacklogEntry[] = []
  const entry = (i: number) => ({ key: String(i), speaker: 'SPK', text: `Lời thoại ${i}` })
  for (let i = 0; i < BACKLOG_LIMIT; i++) history = appendBacklog(history, entry(i))
  const previous = history
  history = appendBacklog(history, entry(200))
  expect(history).toHaveLength(200)
  expect(history.map(({ key }) => Number(key))).toEqual(Array.from({ length: 200 }, (_, i) => i + 1))
  expect(previous[0].key).toBe('0')
  expect(appendBacklog(history, entry(200))).toBe(history)
})
