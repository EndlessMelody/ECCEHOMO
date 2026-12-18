import type { BacklogEntry } from '../contracts/view'

export const BACKLOG_LIMIT = 200

/** Keep a stable chronological snapshot for subscribers. */
export function appendBacklog(history: readonly BacklogEntry[], entry: BacklogEntry): readonly BacklogEntry[] {
  if (history.at(-1)?.key === entry.key) return history
  return [...history.slice(-(BACKLOG_LIMIT - 1)), entry]
}
