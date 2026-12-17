import { z } from 'zod'

const NodeId = z.string().min(1).max(128)
const AssetRef = z.string().min(1).max(128).nullable()

export const Cue = z.strictObject({
  id: z.string().min(1),
  atMs: z.number().int().nonnegative(),
  assetId: AssetRef,
})

export const LineNode = z.strictObject({
  kind: z.literal('line'),
  speaker: z.string().min(1).max(64),
  text: z.string().min(1),
  next: NodeId,
  background: AssetRef,
  actor: AssetRef,
  bgm: AssetRef,
  voice: AssetRef,
  video: AssetRef,
  cues: z.array(Cue),
})

export const ChoiceOption = z.strictObject({
  id: z.string().min(1).max(64),
  label: z.string().min(1),
  next: NodeId,
})

export const ChoiceNode = z.strictObject({
  kind: z.literal('choice'),
  options: z.array(ChoiceOption).min(2).refine(
    (opts) => new Set(opts.map((o) => o.id)).size === opts.length,
    { message: 'option ids must be unique within a node' },
  ),
})

export const EndNode = z.strictObject({ kind: z.literal('end') })

export const GraphNode = z.discriminatedUnion('kind', [LineNode, ChoiceNode, EndNode])

export const Graph = z.strictObject({
  schema: z.literal(1),
  seed: z.number().int().min(0).max(0xffffffff),
  entry: NodeId,
  assets: z.record(z.string(), z.unknown()),
  nodes: z.record(NodeId, GraphNode),
})

export type Graph = z.infer<typeof Graph>
export type GraphNode = z.infer<typeof GraphNode>

function successors(node: GraphNode): string[] {
  if (node.kind === 'line') return [node.next]
  if (node.kind === 'choice') return node.options.map((o) => o.next)
  return []
}

/**
 * Parse with Zod, then check graph-level invariants (§7.3):
 * every `next` exists, every node is reachable from `entry`,
 * and an end node is reachable from every reachable node.
 */
export function parseGraph(input: unknown): Graph {
  const graph = Graph.parse(input)
  const ids = Object.keys(graph.nodes)
  if (!(graph.entry in graph.nodes)) throw new Error(`entry ${graph.entry} missing`)

  for (const id of ids) {
    for (const next of successors(graph.nodes[id])) {
      if (!(next in graph.nodes)) throw new Error(`${id} -> missing node ${next}`)
    }
  }

  const reachable = new Set<string>([graph.entry])
  const stack = [graph.entry]
  while (stack.length) {
    for (const next of successors(graph.nodes[stack.pop()!])) {
      if (!reachable.has(next)) { reachable.add(next); stack.push(next) }
    }
  }
  const unreachable = ids.filter((id) => !reachable.has(id))
  if (unreachable.length) throw new Error(`unreachable nodes: ${unreachable.slice(0, 5).join(', ')}`)

  const reverse = new Map<string, string[]>()
  for (const id of ids) {
    for (const next of successors(graph.nodes[id])) {
      reverse.set(next, [...(reverse.get(next) ?? []), id])
    }
  }
  const canEnd = new Set(ids.filter((id) => graph.nodes[id].kind === 'end'))
  const queue = [...canEnd]
  while (queue.length) {
    for (const prev of reverse.get(queue.pop()!) ?? []) {
      if (!canEnd.has(prev)) { canEnd.add(prev); queue.push(prev) }
    }
  }
  const stuck = ids.filter((id) => !canEnd.has(id))
  if (stuck.length) throw new Error(`no path to end from: ${stuck.slice(0, 5).join(', ')}`)

  return graph
}
