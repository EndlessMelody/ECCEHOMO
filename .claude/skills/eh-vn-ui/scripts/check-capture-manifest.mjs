#!/usr/bin/env node
// check-capture-manifest.mjs · eh-vn-ui (R07)
// Validates a matched-capture manifest for the ECCEHOMO UI state matrix (shared artifact #5).
// Input:  path to a JSON file { "sets": [ { "id", "surface", "conditions": {...}, "captures": [ { "phase", "file", "conditions"? } ], "skip"?: { "<phase>": "reason" } } ] }
// Output: prints "OK <n> sets" and exits 0, or prints one line per problem and exits 1. Exit 2 on unreadable input.
// Read-only: never writes files. No dependencies. Node 24.

import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const PHASES = ['rest', 'hover-focus', 'pressed', 'after']
export const REQUIRED = ['viewport', 'device', 'browser', 'seed', 'graphHash', 'buildId', 'renderer', 'reducedMotion']

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** Returns a list of problem strings; empty means the manifest is valid. */
export function checkManifest(manifest) {
  const problems = []
  if (!manifest || !Array.isArray(manifest.sets) || manifest.sets.length === 0) return ['manifest has no "sets"']
  const ids = new Set()
  for (const set of manifest.sets) {
    const id = set?.id ?? '(no id)'
    if (ids.has(id)) problems.push(`${id}: duplicate id`)
    ids.add(id)
    const base = set?.conditions ?? {}
    for (const key of REQUIRED) if (base[key] === undefined || base[key] === '') problems.push(`${id}: missing condition "${key}"`)
    if (base.seed !== undefined && base.seed !== 42017) problems.push(`${id}: seed ${base.seed} is not the mock baseline 42017`)
    const skip = set?.skip ?? {}
    const captures = Array.isArray(set?.captures) ? set.captures : []
    for (const phase of PHASES) {
      const found = captures.filter((c) => c.phase === phase)
      if (found.length === 0 && !(typeof skip[phase] === 'string' && skip[phase].trim())) problems.push(`${id}: phase "${phase}" missing and no skip reason`)
    }
    for (const c of captures) {
      if (!PHASES.includes(c.phase) && !String(c.phase).startsWith('after-')) problems.push(`${id}: unknown phase "${c.phase}"`)
      if (!c.file) problems.push(`${id}/${c.phase}: no file`)
      // A capture may restate conditions; if it does, every restated value must match the set.
      for (const [key, value] of Object.entries(c.conditions ?? {})) {
        if (!same(value, base[key])) problems.push(`${id}/${c.phase}: condition "${key}" differs (${JSON.stringify(value)} vs ${JSON.stringify(base[key])})`)
      }
    }
  }
  return problems
}

function main(argv) {
  const file = argv[2]
  if (!file) { console.error('usage: check-capture-manifest.mjs <manifest.json>'); return 2 }
  let manifest
  try { manifest = JSON.parse(readFileSync(file, 'utf8')) } catch (error) { console.error(`cannot read ${file}: ${error.message}`); return 2 }
  const problems = checkManifest(manifest)
  if (problems.length) { for (const p of problems) console.log(p); return 1 }
  console.log(`OK ${manifest.sets.length} sets`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv)
