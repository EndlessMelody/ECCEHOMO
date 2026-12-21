#!/usr/bin/env node
// check-ledger.mjs · eh-continuity · read-only continuity checker (no dependencies).
//
// Usage:   node .claude/skills/eh-continuity/scripts/check-ledger.mjs <ledger.json> [--json]
// Input:   a ledger JSON (format "eh-continuity-ledger/1", see ../references/ledger-format.md):
//            initial         { "<fact key>": value }             every key used anywhere must be declared here
//            transitions     { "<fact key>": { from: [to...] } }  optional allowed changes (e.g. item states)
//            guardsSupported boolean, default false. Today the graph has no condition field
//                            (src/contracts/graph.ts:12-29), so a guarded line is a PROPOSAL, not shippable.
//            events          [{ id, set: {key: value}, requires?: {key: value|[values]}, ...metadata }]
//            routes          [{ id, events: [eventId...] }]      events in story order up to the join
//            sharedLines     [{ id, join, incoming: [routeId...], text, asserts: {key: value|[values]},
//                               guard?: {key: value|[values]} }]
//          A "join" is any node whose incoming routes can carry different state, including an option
//          branch reached both by its normal outcome and by a `fallback` (e.g. mock a1.0 after q1:a).
// Output:  one line per finding (FAIL / GUARD / WARN) then a summary; with --json, a JSON report.
// Exit:    0 OK (every line holds unguarded, or guardsSupported is true)
//          1 at least one FAIL
//          2 unreadable/invalid ledger or bad usage
//          3 no FAIL, but at least one line holds only behind a guard the graph cannot express
//            ("GUARD (needs contract change)": REWRITE or MOVE it, or get Core to accept conditional text)
// Checks:  (1) shared-line: assertions hold on EVERY incoming route on which the guard holds (must rule);
//          (2) prerequisite: each event's `requires` holds on every route that contains it;
//          (3) transition: each `set` respects `transitions` (a spent key cannot come back);
//          (4) re-set: an event re-sets a transition-tracked item to the state it already has
//              (e.g. picking up a held key again; count cannot exceed 1, psyche.ts:69);
//          (5) unknown-key: a key in guard/asserts/requires/set that `initial` does not declare (typos);
//          (6) dead-line WARN: a guard that excludes every incoming route.
// The script never writes files and never touches the game graph or saves.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const asList = (v) => (Array.isArray(v) ? v : [v])
const show = (v) => JSON.stringify(v)
const matches = (actual, expected) => asList(expected).some((e) => Object.is(e, actual))

export class LedgerError extends Error {}

function validate(ledger) {
  if (!ledger || typeof ledger !== 'object') throw new LedgerError('ledger is not an object')
  if (ledger.schema !== 'eh-continuity-ledger/1') throw new LedgerError('schema must be "eh-continuity-ledger/1"')
  for (const k of ['events', 'routes', 'sharedLines']) {
    if (!Array.isArray(ledger[k])) throw new LedgerError(`${k} must be an array`)
  }
  const ids = new Set()
  for (const item of [...ledger.events, ...ledger.routes, ...ledger.sharedLines]) {
    if (!item || typeof item.id !== 'string' || !item.id) throw new LedgerError('every event, route and line needs an id')
    if (ids.has(item.id)) throw new LedgerError(`duplicate id ${item.id}`)
    ids.add(item.id)
  }
  const events = new Map(ledger.events.map((e) => [e.id, e]))
  const routes = new Map(ledger.routes.map((r) => [r.id, r]))
  for (const r of ledger.routes) {
    if (!Array.isArray(r.events)) throw new LedgerError(`route ${r.id} needs an events array`)
    for (const e of r.events) if (!events.has(e)) throw new LedgerError(`route ${r.id} names unknown event ${e}`)
  }
  for (const l of ledger.sharedLines) {
    if (!Array.isArray(l.incoming) || l.incoming.length < 2) throw new LedgerError(`line ${l.id} needs 2+ incoming routes (it sits at a join)`)
    for (const r of l.incoming) if (!routes.has(r)) throw new LedgerError(`line ${l.id} names unknown route ${r}`)
    if (!l.asserts || typeof l.asserts !== 'object') throw new LedgerError(`line ${l.id} needs an asserts object (use {} if it asserts nothing)`)
  }
  return { events, routes }
}

/** Pure: returns { findings, routeStates }. Throws LedgerError on malformed input. */
export function checkLedger(ledger) {
  const { events, routes } = validate(ledger)
  const initial = ledger.initial ?? {}
  const transitions = ledger.transitions ?? {}
  const findings = []
  const routeStates = {}

  const declared = (key, where, id) => {
    if (Object.hasOwn(initial, key)) return true
    findings.push({ level: 'FAIL', kind: 'unknown-key', id,
      message: `${where} ${id} uses ${key}, which initial does not declare (typo?)` })
    return false
  }
  for (const e of ledger.events) {
    for (const k of Object.keys(e.requires ?? {})) declared(k, 'event', e.id)
    for (const k of Object.keys(e.set ?? {})) declared(k, 'event', e.id)
  }
  for (const l of ledger.sharedLines) {
    for (const k of Object.keys({ ...l.guard, ...l.asserts })) declared(k, 'line', l.id)
  }

  for (const route of ledger.routes) {
    const state = { ...initial }
    for (const eventId of route.events) {
      const event = events.get(eventId)
      for (const [key, want] of Object.entries(event.requires ?? {})) {
        if (!matches(state[key], want)) {
          findings.push({ level: 'FAIL', kind: 'prerequisite', id: eventId, route: route.id,
            message: `event ${eventId} requires ${key}=${show(want)} but route ${route.id} has ${show(state[key])}` })
        }
      }
      for (const [key, value] of Object.entries(event.set ?? {})) {
        const rule = transitions[key]
        if (rule && Object.is(state[key], value)) {
          findings.push({ level: 'FAIL', kind: 're-set', id: eventId, route: route.id,
            message: `event ${eventId} re-sets ${key} to ${show(value)} on route ${route.id}, which it already is (a second copy cannot exist)` })
        } else if (rule) {
          const allowed = rule[String(state[key])] ?? []
          if (!allowed.some((a) => Object.is(a, value))) {
            findings.push({ level: 'FAIL', kind: 'transition', id: eventId, route: route.id,
              message: `event ${eventId} moves ${key} ${show(state[key])} -> ${show(value)} on route ${route.id}; allowed from ${show(state[key])}: ${show(allowed)}` })
          }
        }
        state[key] = value
      }
    }
    routeStates[route.id] = state
  }

  for (const line of ledger.sharedLines) {
    const guard = line.guard ?? {}
    const guarded = Object.keys(guard).length > 0
    const shownOn = line.incoming.filter((r) => Object.entries(guard).every(([k, v]) => matches(routeStates[r][k], v)))
    if (shownOn.length === 0) {
      findings.push({ level: 'WARN', kind: 'dead-line', id: line.id,
        message: `line ${line.id} at ${line.join}: guard ${show(guard)} excludes every incoming route` })
      continue
    }
    let failed = false
    for (const [key, want] of Object.entries(line.asserts)) {
      for (const r of shownOn) {
        if (!matches(routeStates[r][key], want)) {
          failed = true
          findings.push({ level: 'FAIL', kind: 'shared-line', id: line.id, route: r,
            message: `line ${line.id} at ${line.join} asserts ${key}=${show(want)} but route ${r} has ${show(routeStates[r][key])}` })
        }
      }
    }
    if (!failed && guarded && ledger.guardsSupported !== true) {
      findings.push({ level: 'GUARD', kind: 'needs-contract', id: line.id,
        message: `line ${line.id} at ${line.join} holds only behind guard ${show(guard)}; the graph has no condition field, so this is GUARD (needs contract change), not shippable` })
    }
  }
  return { findings, routeStates }
}

/** 0 OK · 1 FAIL · 3 only guarded passes remain. */
export function exitCodeFor(findings) {
  if (findings.some((f) => f.level === 'FAIL')) return 1
  if (findings.some((f) => f.level === 'GUARD')) return 3
  return 0
}

function main(argv) {
  const args = argv.filter((a) => a !== '--json')
  if (args.length !== 1) {
    console.error('usage: node check-ledger.mjs <ledger.json> [--json]')
    return 2
  }
  let ledger
  try { ledger = JSON.parse(readFileSync(args[0], 'utf8')) } catch (e) {
    console.error(`cannot read ${args[0]}: ${e.message}`)
    return 2
  }
  let result
  try { result = checkLedger(ledger) } catch (e) {
    if (e instanceof LedgerError) { console.error(`invalid ledger: ${e.message}`); return 2 }
    throw e
  }
  const count = (lvl) => result.findings.filter((f) => f.level === lvl).length
  const code = exitCodeFor(result.findings)
  const verdict = code === 0 ? 'OK' : code === 1 ? 'FAILED' : 'GUARD-ONLY (needs contract change)'
  if (argv.includes('--json')) console.log(JSON.stringify({ verdict, exit: code, ...result }, null, 2))
  else {
    for (const f of result.findings) console.log(`${f.level} [${f.kind}] ${f.message}`)
    console.log(`${verdict}: ${ledger.sharedLines.length} shared line(s), ${ledger.routes.length} route(s), ${count('FAIL')} fail, ${count('GUARD')} guard, ${count('WARN')} warn`)
  }
  return code
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2))
}
