#!/usr/bin/env node
// triage-save.mjs — classify one ECCEHOMO save file offline, without importing app code.
//
// Purpose: a player or tester attaches a file to a bug report (an export from "Xuất bản lưu",
// a "<slot>.raw.json" from "download the damaged save", or a row copied from DevTools). This
// script says which row of the failure and recovery matrix it falls into, mirroring the order
// of src/storage/codec.ts (decodeRecord / decodePortable) and the limits and strictness of the
// Zod schemas in src/contracts/save.ts. It never writes anything.
//
// Usage:   node triage-save.mjs <file.json> [--graph-hash <64 hex>] [--json]
// Input:   a PortableSave ({format,schemaVersion,checksum,save}) or a StoredSlot row
//          ({slot,revision,writeSeq,savedAt,sum,body}).
// Output:  one line "<verdict>: <detail>" (or a JSON object with --json) on stdout. Untrusted
//          strings (node ids, key names) are JSON-quoted and truncated, so control characters
//          cannot forge output lines (R11 review F6).
// Verdicts: schema-ok | too-large | not-json | unsafe | future-schema | malformed
//           | checksum-mismatch | graph-mismatch | unknown-shape
//          "schema-ok" means: passes size, unsafe-key, strict schema, checksum and graph checks.
//          It does NOT mean loadable: the route is not replayed (engine/replay verifyRun), so
//          load it in the app (or a vitest with verifyRun) before routing to eh-runtime.
// Exit:    0 for schema-ok, 1 for every other verdict, 2 for usage errors (missing file or bad args).
//
// Mirrored constants: kept equal to src/contracts/save.ts by triage-save.test.mjs, which reads
// that file and fails if any value below drifts. Known approximation: savedAt uses a regex for
// Zod's z.iso.datetime() (UTC "Z", optional seconds and fraction).
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024
export const MAX_DECISIONS = 512
export const MAX_FLAGS = 256
export const MAX_SEQ = 100_000
export const MAX_JSON_DEPTH = 8
export const FORBIDDEN_KEYS = ['__proto__', 'constructor', 'prototype']
export const RE = {
  slot: /^(manual-(0[1-9]|1[0-2])|quick|auto-[0-2])$/,
  token: /^[A-Za-z0-9._-]{1,64}$/,
  hex64: /^[0-9a-f]{64}$/,
  flagKey: /^[a-z][a-z0-9_]{0,63}$/,
  isoUtc: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/,
}

/** Same rule as codec.ts canonicalJson: keys sorted at every level. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

export const sha256Hex = (text) => createHash('sha256').update(text, 'utf8').digest('hex')

/** Quote an untrusted value for display: JSON escapes control characters; length is bounded. */
export const q = (v) => JSON.stringify(String(v).slice(0, 64))

export function findUnsafe(value, depth = 0) {
  if (depth > MAX_JSON_DEPTH) return 'nested too deeply'
  if (!value || typeof value !== 'object') return null
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string') return 'symbol key'
    if (FORBIDDEN_KEYS.includes(key)) return `forbidden key ${key}`
    const problem = findUnsafe(value[key], depth + 1)
    if (problem) return problem
  }
  return null
}

// ---- strict schema checks (each returns an error string or null) ----
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const str = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max
function strict(obj, keys, where) {
  if (!isObj(obj)) return `${where}: expected object`
  for (const k of Object.keys(obj)) if (!keys.includes(k)) return `${where}: unknown key ${q(k)}`
  for (const k of keys) if (!(k in obj)) return `${where}.${k}: required`
  return null
}
const first = (...checks) => { for (const c of checks) { const r = c(); if (r) return r } return null }

export function checkRun(run) {
  return first(
    () => strict(run, ['runId', 'nodeId', 'seq', 'flags', 'decisions', 'activeMs'], 'run'),
    () => (str(run.runId, 1, 64) ? null : 'run.runId: invalid'),
    () => (str(run.nodeId, 1, 128) ? null : 'run.nodeId: invalid'),
    () => (int(run.seq, 0, MAX_SEQ) ? null : 'run.seq: out of range'),
    () => (int(run.activeMs, 0, Number.MAX_SAFE_INTEGER) ? null : 'run.activeMs: out of range'),
    () => (isObj(run.flags) ? null : 'run.flags: expected object'),
    () => (Object.keys(run.flags).length <= MAX_FLAGS ? null : 'run.flags: too many flags'),
    () => {
      for (const [k, v] of Object.entries(run.flags)) {
        if (!RE.flagKey.test(k) || FORBIDDEN_KEYS.includes(k)) return `run.flags: invalid key ${q(k)}`
        const okValue = typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 256)
        if (!okValue) return `run.flags.${k}: invalid value`
      }
      return null
    },
    () => (Array.isArray(run.decisions) ? null : 'run.decisions: expected array'),
    () => (run.decisions.length <= MAX_DECISIONS ? null : `run.decisions: ${run.decisions.length} > ${MAX_DECISIONS}`),
    () => {
      for (const [i, d] of run.decisions.entries()) {
        const e = strict(d, ['nodeId', 'optionId'], `run.decisions.${i}`)
        if (e) return e
        if (!str(d.nodeId, 1, 128) || !str(d.optionId, 1, 64)) return `run.decisions.${i}: invalid`
      }
      return null
    },
  )
}

export function checkBody(b) {
  return first(
    () => strict(b, ['schemaVersion', 'buildId', 'contentVersion', 'graphHash', 'seed', 'locale', 'run'], 'body'),
    () => (b.schemaVersion === 1 ? null : 'body.schemaVersion: expected 1'),
    () => (typeof b.buildId === 'string' && RE.token.test(b.buildId) ? null : 'body.buildId: invalid'),
    () => (typeof b.contentVersion === 'string' && RE.token.test(b.contentVersion) ? null : 'body.contentVersion: invalid'),
    () => (typeof b.graphHash === 'string' && RE.hex64.test(b.graphHash) ? null : 'body.graphHash: invalid'),
    () => (int(b.seed, 0, 0xffffffff) ? null : 'body.seed: out of range'),
    () => (b.locale === 'vi' || b.locale === 'en' ? null : 'body.locale: invalid'),
    () => checkRun(b.run),
  )
}

const checkStoredSlot = (r) => first(
  () => strict(r, ['slot', 'revision', 'writeSeq', 'savedAt', 'sum', 'body'], 'row'),
  () => (typeof r.slot === 'string' && RE.slot.test(r.slot) ? null : 'row.slot: invalid'),
  () => (int(r.revision, 1, Number.MAX_SAFE_INTEGER) ? null : 'row.revision: invalid'),
  () => (int(r.writeSeq, 1, Number.MAX_SAFE_INTEGER) ? null : 'row.writeSeq: invalid'),
  () => (typeof r.savedAt === 'string' && RE.isoUtc.test(r.savedAt) ? null : 'row.savedAt: invalid'),
  () => (typeof r.sum === 'string' && RE.hex64.test(r.sum) ? null : 'row.sum: invalid'),
)
const checkPortable = (p) => first(
  () => strict(p, ['format', 'schemaVersion', 'checksum', 'save'], 'file'),
  () => (p.format === 'eccehomo-save' && p.schemaVersion === 1 ? null : 'file: wrong format or version'),
  () => (typeof p.checksum === 'string' && RE.hex64.test(p.checksum) ? null : 'file.checksum: invalid'),
  () => checkBody(p.save),
)

const future = (b) => (b && Number.isInteger(b.schemaVersion) && b.schemaVersion > 1 ? b.schemaVersion : null)

/** Returns { verdict, detail, kind }. Pure: text in, classification out. Order mirrors codec.ts. */
export function triage(text, graphHash) {
  const bytes = Buffer.byteLength(text, 'utf8')
  if (bytes > MAX_IMPORT_BYTES) return { verdict: 'too-large', detail: `${bytes} bytes`, kind: null }
  let raw
  // JSON.parse turns "__proto__" into an own key, so findUnsafe still sees it.
  try { raw = JSON.parse(text) } catch { return { verdict: 'not-json', detail: 'JSON.parse failed', kind: null } }
  const unsafe = findUnsafe(raw)
  if (unsafe) return { verdict: 'unsafe', detail: unsafe, kind: null }
  let kind, body, sum, shapeError
  if (isObj(raw) && raw.format === 'eccehomo-save') {
    // decodePortable: future-schema before the strict envelope.
    kind = 'portable'
    const v = future(raw) ?? future(raw.save)
    if (v) return { verdict: 'future-schema', detail: `schemaVersion ${v}`, kind }
    shapeError = checkPortable(raw); body = raw.save; sum = raw.checksum
  } else if (isObj(raw) && 'slot' in raw && 'body' in raw) {
    // decodeRecord: strict row, then future-schema, then strict body.
    kind = 'stored'
    shapeError = checkStoredSlot(raw)
    if (!shapeError) {
      const v = future(raw.body)
      if (v) return { verdict: 'future-schema', detail: `schemaVersion ${v}`, kind }
      shapeError = checkBody(raw.body)
    }
    body = raw.body; sum = raw.sum
  } else return { verdict: 'unknown-shape', detail: 'neither a portable file nor a stored row', kind: null }
  if (shapeError) return { verdict: 'malformed', detail: shapeError, kind }
  if (sha256Hex(canonicalJson(body)) !== sum) return { verdict: 'checksum-mismatch', detail: 'body changed after it was written', kind }
  if (graphHash && body.graphHash !== graphHash) return { verdict: 'graph-mismatch', detail: `save ${body.graphHash.slice(0, 12)}… build ${graphHash.slice(0, 12)}…`, kind }
  return { verdict: 'schema-ok', detail: `node ${q(body.run.nodeId)}, seq ${body.run.seq}, ${body.run.decisions.length} decisions (route not replayed)`, kind }
}

function main(argv) {
  const args = argv.slice(2)
  const json = args.includes('--json')
  const gi = args.indexOf('--graph-hash')
  const graphHash = gi >= 0 ? args[gi + 1] : undefined
  const file = args.find((a, i) => !a.startsWith('--') && (gi < 0 || i !== gi + 1))
  if (!file || (gi >= 0 && !RE.hex64.test(graphHash ?? ''))) {
    console.error('usage: node triage-save.mjs <file.json> [--graph-hash <64 hex>] [--json]')
    return 2
  }
  let r
  try {
    // Size first, like persistence.ts:357, so a huge file is never read (R11 review F7).
    const size = statSync(file).size
    r = size > MAX_IMPORT_BYTES ? { verdict: 'too-large', detail: `${size} bytes`, kind: null } : triage(readFileSync(file, 'utf8'), graphHash)
  } catch (e) { console.error(`cannot read ${q(file)}: ${e.code ?? 'error'}`); return 2 }
  console.log(json ? JSON.stringify(r) : `${r.verdict}: ${r.detail}`)
  return r.verdict === 'schema-ok' ? 0 : 1
}

// Run only as a CLI, not when imported by the test.
if (process.argv[1]?.replace(/\\/g, '/').endsWith('/triage-save.mjs')) {
  process.exitCode = main(process.argv)
}
