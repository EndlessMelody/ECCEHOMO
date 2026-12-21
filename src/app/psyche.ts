// Psyche (Glass UI §5): Eliora's stats, inventory and memories, derived from accepted decisions.
// Pure and deterministic: the same decisions always give the same view, so a save that restores
// its decisions restores the psyche exactly (no save-schema change, nothing extra persisted).
import type { Graph } from '../contracts/graph'
import type { PsycheStat, PsycheStatId, PsycheView } from '../contracts/view'
import type { PsycheOption, PsycheOutcome, PsycheRules, PsycheStatKey } from '../content/psyche'

type DecisionLike = { readonly nodeId: string; readonly optionId: string }
const statOrder: readonly PsycheStatKey[] = ['fides', 'voluntas', 'memoria']

/** Keeps only rules whose node is a choice in this graph and whose option ids exist there. */
export function checkPsycheRules(rules: PsycheRules, graph: Graph): { rules: PsycheRules; dropped: string[] } {
  const dropped: string[] = []
  const decisions: Record<string, Record<string, PsycheOption>> = {}
  for (const [nodeId, options] of Object.entries(rules.decisions)) {
    const node = graph.nodes[nodeId]
    for (const [optionId, option] of Object.entries(options)) {
      if (node?.kind === 'choice' && node.options.some((o) => o.id === optionId)) {
        (decisions[nodeId] ??= {})[optionId] = option
      } else dropped.push(`${nodeId}:${optionId}`)
    }
  }
  return { rules: { ...rules, decisions }, dropped }
}

/** Resolves an option against what Eliora holds at that moment. */
function resolve(option: PsycheOption, items: Map<string, string>, rules: PsycheRules): PsycheOutcome {
  if (option.requires && items.get(option.requires) !== rules.items[option.requires]?.held) {
    return option.fallback ?? { label: option.label, effects: [] }
  }
  return option
}

export function derivePsyche(rules: PsycheRules, decisions: readonly DecisionLike[], at?: { nodeId: string; options?: readonly { id: string }[] }): PsycheView {
  const values = new Map<PsycheStatKey, { value: number; lastDelta: number; lastCause?: string }>(
    statOrder.map((key) => [key, { value: rules.stats[key].base, lastDelta: 0 }]))
  const items = new Map<string, string>()
  const memories = new Set<string>()
  const history: string[] = []
  for (const decision of decisions) {
    const option = rules.decisions[decision.nodeId]?.[decision.optionId]
    if (!option) continue
    const outcome = resolve(option, items, rules)
    history.push(outcome.label)
    for (const effect of outcome.effects) {
      if ('stat' in effect) {
        const stat = values.get(effect.stat)!
        stat.value = Math.max(0, Math.min(rules.max, stat.value + effect.delta))
        stat.lastDelta = effect.delta
        stat.lastCause = outcome.label
      } else if ('item' in effect) items.set(effect.item, effect.state)
      else memories.add(effect.memory)
    }
  }
  const stats: PsycheStat[] = statOrder.map((key) => ({
    id: key as PsycheStatId, label: rules.stats[key].label, latin: rules.stats[key].latin, max: rules.max, ...values.get(key)!,
  }))
  const offers: Record<string, string> = {}
  const node = at && rules.decisions[at.nodeId]
  if (node) for (const option of at.options ?? []) {
    const rule = node[option.id]
    if (rule) offers[option.id] = resolve(rule, items, rules).label
  }
  return {
    character: rules.character,
    stats,
    items: [...items].map(([id, state]) => {
      const meta = rules.items[id]
      return { id, label: meta?.label ?? id, state, count: state === meta?.held ? 1 : 0, note: meta?.notes[state] ?? '' }
    }),
    memories: Object.entries(rules.memories).map(([id, meta]) => ({
      id, label: meta.label, unlocked: memories.has(id), note: memories.has(id) ? meta.note : meta.locked,
    })),
    offers,
    history,
  }
}
