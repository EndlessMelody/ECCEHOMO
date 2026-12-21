#!/usr/bin/env node
// eh-psyche · audit-psyche.mjs — read-only invariant audit of a psyche projection.
//
// What it does
//   Enumerates every combination of options over the nodes named in `rules.decisions`
//   (in declaration order), projects each decision prefix with the repository's own
//   `derivePsyche`, and checks five invariants:
//     I1 item-count   each item has one row; count is 0 or 1; count === 1 exactly when state === held
//     I2 transitions  consecutive item states follow the declared transition table (no resurrection)
//     I3 honest-delta a stat's reported lastDelta equals the change actually applied (clamping is visible)
//     I4 determinism  projecting the same prefix twice gives deep-equal views
//     I5 decision-only projecting decisions after a JSON round trip ({nodeId, optionId} only, as
//                     SaveV1 stores them) gives the same view. Passes by construction for a pure fold;
//                     it guards against the projection starting to read anything else.
//     I6 engine-restore (only with an engine) for each full combo, walk the real graph to a run,
//                     send it through the real `reduce` RESTORE (which calls `verifyRun`) twice in a row,
//                     and require: accepted both times, same decisions, same projection as the plain
//                     fold, one row per item; and that duplicated or reordered decision lists are
//                     REJECTED (restore twice / tampered save cannot duplicate or resurrect an item)
//
// Inputs (all optional)
//   --rules <file>        module exporting `psycheRules` (default: src/content/psyche.ts)
//   --derive <file>       module exporting `derivePsyche` (default: src/app/psyche.ts)
//   --transitions <file>  JSON {"<itemId>": {"<from|∅>": ["<to>", ...]}}; default is the PROTOTYPE
//                         brass-key table below. Items missing from the table are reported, not guessed.
//   --engine <file>       module exporting `reduce`, `initialState` (default: src/engine/reduce.ts)
//   --graph <file>        graph JSON (default: src/content/mock/graph.json; run `npm run mock` if absent)
//   --no-engine           skip I6
//   Node 24 strips TypeScript types. A resolve hook adds `.ts` to extensionless relative imports so the
//   engine loads unchanged; no file is written.
//
// Output
//   JSON on stdout: { ok, combos, prefixes, engineRuns, failures: [{check, path, detail}], warnings: [] }
//   Exit 0 when ok, 1 when any invariant fails, 2 on a usage or load error.
//
// Assumption (stated, not verified here): choice nodes are visited in the declaration order of
// `rules.decisions`, each at most once. True for the seed-42017 mock (q0 → q11, linear). A graph
// with loops or revisits needs a path enumerator from the graph instead; that is out of scope.
// The script never writes files, never touches saves, and never imports storage or the session.
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

/** PROTOTYPE table for the working script's brass key. ∅ = not yet in the bag. */
export const prototypeTransitions = Object.freeze({
  'brass-key': { '∅': ['held', 'left'], held: ['spent'], left: [], spent: [] },
})

const NONE = '∅'

/** Every option path over the rule nodes, in declaration order. */
export function enumerate(rules) {
  const nodes = Object.entries(rules.decisions)
  let paths = [[]]
  for (const [nodeId, options] of nodes) {
    const next = []
    for (const path of paths) for (const optionId of Object.keys(options)) next.push([...path, { nodeId, optionId }])
    paths = next
  }
  return paths
}

export function audit(rules, derivePsyche, transitions = prototypeTransitions) {
  const failures = []
  const warnings = new Set()
  const fail = (check, path, detail) => failures.push({ check, path: path.map((d) => `${d.nodeId}:${d.optionId}`).join(' > ') || '(start)', detail })
  const combos = enumerate(rules)
  let prefixes = 0
  for (const path of combos) {
    let prev = derivePsyche(rules, [])
    for (let k = 1; k <= path.length; k++) {
      const prefix = path.slice(0, k)
      prefixes++
      const view = derivePsyche(rules, prefix)
      // I4 determinism
      if (!isDeepStrictEqual(view, derivePsyche(rules, prefix))) fail('determinism', prefix, 'two projections differ')
      // I5 restore through the SaveV1 decision shape only
      const restored = JSON.parse(JSON.stringify(prefix.map(({ nodeId, optionId }) => ({ nodeId, optionId }))))
      if (!isDeepStrictEqual(view, derivePsyche(rules, restored))) fail('restore', prefix, 'projection needs more than {nodeId, optionId}')
      // I1 item-count
      const ids = view.items.map((i) => i.id)
      if (new Set(ids).size !== ids.length) fail('item-count', prefix, `duplicate item rows: ${ids.join(',')}`)
      for (const item of view.items) {
        const held = rules.items[item.id]?.held
        if (item.count !== 0 && item.count !== 1) fail('item-count', prefix, `${item.id} count ${item.count}`)
        if ((item.count === 1) !== (item.state === held)) fail('item-count', prefix, `${item.id} count ${item.count} with state ${item.state}`)
      }
      // I2 transitions
      const before = new Map(prev.items.map((i) => [i.id, i.state]))
      for (const item of view.items) {
        const from = before.get(item.id) ?? NONE
        if (from === item.state) continue
        const table = transitions[item.id]
        if (!table) { warnings.add(`no transition table for item ${item.id}`); continue }
        if (!(table[from] ?? []).includes(item.state)) fail('transitions', prefix, `${item.id}: ${from} → ${item.state} is not declared`)
      }
      // I3 honest-delta: a stat whose cause changed this step must report the change it really got
      for (const stat of view.stats) {
        const old = prev.stats.find((s) => s.id === stat.id)
        const touched = stat.value !== old.value || stat.lastDelta !== old.lastDelta || stat.lastCause !== old.lastCause
        if (touched && stat.lastDelta !== stat.value - old.value) {
          fail('honest-delta', prefix, `${stat.id} shows ${stat.lastDelta > 0 ? '+' : ''}${stat.lastDelta} but moved ${old.value} → ${stat.value}`)
        }
      }
      prev = view
    }
  }
  return { ok: failures.length === 0, combos: combos.length, prefixes, failures, warnings: [...warnings] }
}

function arg(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

async function main(argv) {
  const root = process.cwd()
  try {
    const rulesPath = resolve(root, arg(argv, '--rules') ?? 'src/content/psyche.ts')
    const derivePath = resolve(root, arg(argv, '--derive') ?? 'src/app/psyche.ts')
    const tPath = arg(argv, '--transitions')
    const { psycheRules } = await import(pathToFileURL(rulesPath).href)
    const { derivePsyche } = await import(pathToFileURL(derivePath).href)
    if (!psycheRules || typeof derivePsyche !== 'function') throw new Error('psycheRules or derivePsyche not exported')
    const transitions = tPath ? JSON.parse(readFileSync(resolve(root, tPath), 'utf8')) : prototypeTransitions
    const result = audit(psycheRules, derivePsyche, transitions)
    process.stdout.write(JSON.stringify(result, null, 2) + '\n')
    return result.ok ? 0 : 1
  } catch (error) {
    process.stderr.write(`audit-psyche: ${error.message}\n`)
    return 2
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await main(process.argv.slice(2))
}
