#!/usr/bin/env node
// dominance-audit.mjs · eh-game-theory · read-only, no dependencies (Node 24, ESM).
//
// PURPOSE
//   Audits a single-player choice model for meaningful-choice failures. It does NOT compute
//   equilibria: a one-player tree with authored NPCs has no strategic interdependence.
//
// INPUT (path to a JSON file, first CLI argument)
//   {
//     "model": "id", "label": "PROTOTYPE" | "CANON" | ...,
//     "attributes": ["fides", ...],                       // outcome attributes (numbers)
//     "plans": [{ "id": "aa", "path": [["q0","a"],["q1","a"]], "outcome": { "fides": 5, ... } }],
//     "profiles": [                                      // ordinal preference profiles
//       { "id": "loyal", "lex": [{ "attr": "fides", "dir": "max" }, ...] },   // lexicographic, or
//       { "id": "x", "rank": [["aa"], ["ab", "ba"], ["bb"]] }                 // explicit tiers, best first
//     ],
//     "variants": [{ "id": "loyal-fides-only", "profiles": [ ...replacements by id... ] }]  // optional
//   }
//
// OUTPUT (stdout)
//   Human-readable report, or JSON with --json. For the base model and each variant:
//     - per profile: ordinal tiers of plans and the optimal first move(s) (backward induction
//       on a one-player tree, which equals choosing an optimal plan when preferences are stable);
//     - cross-profile dominance: plan A weakly dominates B if every profile ranks A at least as
//       high as B and at least one ranks it strictly higher (strict: every profile strictly);
//     - findings: UNIVERSAL_BEST (one plan best for every profile: "obviously better" option),
//       NEVER_CHOSEN (plan optimal for no profile), DOMINATED (cross-profile weakly dominated).
//
// EXIT CODES
//   0 = audit ran, no DOMINATED or UNIVERSAL_BEST findings in the base model
//   1 = audit ran, findings present in the base model (review needed, not necessarily a bug)
//   2 = invalid input or usage error
//
// Usage: node dominance-audit.mjs <model.json> [--json]

import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function validate(model) {
  const errors = []
  if (!model || typeof model !== 'object') return ['model must be an object']
  if (!Array.isArray(model.plans) || model.plans.length < 2) errors.push('plans must have at least 2 entries')
  if (!Array.isArray(model.profiles) || model.profiles.length < 1) errors.push('profiles must have at least 1 entry')
  const ids = new Set()
  for (const p of model.plans ?? []) {
    if (typeof p.id !== 'string' || !p.id) errors.push('plan without id')
    else if (ids.has(p.id)) errors.push(`duplicate plan id ${p.id}`)
    ids.add(p.id)
    if (!Array.isArray(p.path) || p.path.length < 1) errors.push(`plan ${p.id} has no path`)
    if (!p.outcome || typeof p.outcome !== 'object') errors.push(`plan ${p.id} has no outcome`)
  }
  for (const pr of [...(model.profiles ?? []), ...(model.variants ?? []).flatMap((v) => v.profiles ?? [])]) {
    if (!pr.id) errors.push('profile without id')
    if (!pr.lex === !pr.rank) errors.push(`profile ${pr.id} needs exactly one of lex or rank`)
    for (const k of pr.lex ?? []) {
      if (!['max', 'min'].includes(k.dir)) errors.push(`profile ${pr.id}: dir must be max or min`)
      for (const p of model.plans ?? []) {
        if (typeof p.outcome?.[k.attr] !== 'number') errors.push(`plan ${p.id} lacks numeric ${k.attr} for ${pr.id}`)
      }
    }
    if (pr.rank) {
      const seen = pr.rank.flat()
      if (seen.length !== ids.size || seen.some((id) => !ids.has(id)) || new Set(seen).size !== seen.length) {
        errors.push(`profile ${pr.id}: rank must list every plan exactly once`)
      }
    }
  }
  return errors
}

/** Returns a score function: higher tier number = worse. Ties share a tier. Ordinal only. */
function tiersFor(profile, plans) {
  if (profile.rank) {
    const tier = new Map()
    profile.rank.forEach((group, i) => group.forEach((id) => tier.set(id, i)))
    return tier
  }
  const cmp = (a, b) => {
    for (const { attr, dir } of profile.lex) {
      const d = a.outcome[attr] - b.outcome[attr]
      if (d !== 0) return dir === 'max' ? -d : d
    }
    return 0
  }
  const sorted = [...plans].sort((a, b) => cmp(a, b) || a.id.localeCompare(b.id))
  const tier = new Map()
  let t = 0
  sorted.forEach((p, i) => {
    if (i > 0 && cmp(sorted[i - 1], p) !== 0) t++
    tier.set(p.id, t)
  })
  return tier
}

export function audit(model, profiles = model.profiles) {
  const plans = model.plans
  const perProfile = profiles.map((pr) => {
    const tier = tiersFor(pr, plans)
    const groups = []
    for (const p of plans) (groups[tier.get(p.id)] ??= []).push(p.id)
    const best = groups[0] ?? []
    const firstMoves = [...new Set(plans.filter((p) => best.includes(p.id)).map((p) => p.path[0].join(':')))]
    return { id: pr.id, tiers: groups.filter(Boolean).map((g) => g.sort()), best: [...best].sort(), firstMoves, tier }
  })
  const dominance = []
  for (const a of plans) for (const b of plans) {
    if (a.id === b.id) continue
    const atLeast = perProfile.every((p) => p.tier.get(a.id) <= p.tier.get(b.id))
    const strictCount = perProfile.filter((p) => p.tier.get(a.id) < p.tier.get(b.id)).length
    if (atLeast && strictCount === perProfile.length) dominance.push({ dominant: a.id, dominated: b.id, kind: 'strict' })
    else if (atLeast && strictCount > 0) dominance.push({ dominant: a.id, dominated: b.id, kind: 'weak' })
  }
  const findings = []
  const bestEverywhere = plans.filter((p) => perProfile.every((pp) => pp.best.includes(p.id))).map((p) => p.id)
  if (bestEverywhere.length && perProfile.length > 1) findings.push({ code: 'UNIVERSAL_BEST', plans: bestEverywhere })
  const never = plans.filter((p) => perProfile.every((pp) => !pp.best.includes(p.id))).map((p) => p.id)
  if (never.length) findings.push({ code: 'NEVER_CHOSEN', plans: never })
  const dominated = [...new Set(dominance.map((d) => d.dominated))].sort()
  if (dominated.length) findings.push({ code: 'DOMINATED', plans: dominated })
  return {
    profiles: perProfile.map(({ tier, ...rest }) => rest),
    dominance,
    findings,
  }
}

export function runAll(model) {
  const base = audit(model)
  const variants = (model.variants ?? []).map((v) => {
    const byId = new Map(v.profiles.map((p) => [p.id, p]))
    const profiles = model.profiles.map((p) => byId.get(p.id) ?? p)
    for (const p of v.profiles) if (!model.profiles.some((q) => q.id === p.id)) profiles.push(p)
    return { id: v.id, ...audit(model, profiles) }
  })
  return { model: model.model, label: model.label ?? 'UNKNOWN', base, variants }
}

function format(result) {
  const lines = [`Dominance audit · ${result.model} · label ${result.label}`,
    'Scope: single-player decision model; no equilibrium is computed (no strategic interdependence).']
  const block = (title, r) => {
    lines.push('', `== ${title}`)
    for (const p of r.profiles) {
      lines.push(`  ${p.id}: ${p.tiers.map((t) => t.join('~')).join(' > ')}   optimal first move ${p.firstMoves.join(' | ')}`)
    }
    if (!r.dominance.length) lines.push('  cross-profile dominance: none')
    for (const d of r.dominance) lines.push(`  cross-profile ${d.kind} dominance: ${d.dominant} over ${d.dominated}`)
    for (const f of r.findings) lines.push(`  FINDING ${f.code}: ${f.plans.join(', ')}`)
  }
  block('base profiles', result.base)
  for (const v of result.variants) block(`variant ${v.id}`, v)
  return lines.join('\n')
}

export function exitCodeFor(result) {
  return result.base.findings.some((f) => f.code === 'DOMINATED' || f.code === 'UNIVERSAL_BEST') ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, flag] = process.argv.slice(2)
  if (!file) {
    console.error('usage: node dominance-audit.mjs <model.json> [--json]')
    process.exit(2)
  }
  let model
  try {
    model = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    console.error(`cannot read ${file}: ${e.message}`)
    process.exit(2)
  }
  const errors = validate(model)
  if (errors.length) {
    console.error(errors.map((e) => `invalid: ${e}`).join('\n'))
    process.exit(2)
  }
  const result = runAll(model)
  console.log(flag === '--json' ? JSON.stringify(result, null, 2) : format(result))
  process.exit(exitCodeFor(result))
}
