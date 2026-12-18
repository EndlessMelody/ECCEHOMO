// Read history (Phase III): which line nodes the player has finished reading, across runs and visits.
// Keyed by graph node id, so Skip never depends on text. Never reset by Settings.
import { MAX_READ_NODES, ReadHistoryV1 } from '../contracts/preferences'
import type { PreferencesPort } from '../ports/preferences'

export type ReadHistory = ReturnType<typeof createReadHistory>

export function createReadHistory(port?: PreferencesPort) {
  const parsed = port ? ReadHistoryV1.safeParse(port.read()) : null
  const nodes = new Set<string>(parsed?.success ? parsed.data.nodes : [])
  return {
    has: (nodeId: string) => nodes.has(nodeId),
    size: () => nodes.size,
    /** Returns true when the node was new. Best-effort write; a full store simply stops growing. */
    mark(nodeId: string) {
      if (nodes.has(nodeId) || nodes.size >= MAX_READ_NODES) return false
      nodes.add(nodeId)
      port?.write({ v: 1, nodes: [...nodes] } satisfies ReadHistoryV1)
      return true
    },
  }
}
