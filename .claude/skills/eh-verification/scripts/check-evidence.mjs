#!/usr/bin/env node
// check-evidence.mjs · eh-verification · read-only, no dependencies (Node 24).
//
// Checks an evidence manifest (JSON) before anyone writes "verified" on a bug or a task report.
// It does not run tests and does not judge whether the app is correct; it checks that the claims
// in the manifest are ones the listed artifacts can actually support.
//
// Usage:   node check-evidence.mjs <manifest.json> [--json]
// Input:   a manifest shaped like ../assets/evidence-manifest-load-game.json
// Output:  one line per finding (or a JSON object with --json): {"ok":bool,"errors":[{rule,message}]}
// Exit:    0 no findings · 1 findings · 2 usage, unreadable file or invalid JSON
//
// Rules (see ../references/rationale.md DR-eh-verification-02):
//   R1 repro block has every CLAUDE.md §11 field with a valid type (seed, graphHash, buildId, mask, seq, input, browser)
//   R2 buildId "dev" (the fallback in src/main.tsx:31) is not unique: a gitSha must accompany it
//   R3 every evidence item names artifact, kind, proves[], cannotProve[] and conditions{}
//   R4 a "no-network" claim needs a request log, HAR or trace, never a screenshot or video
//   R5 an "audio" claim needs an audio capture or an API call log, or a video with audioTrack: true
//   R6 a "gpu" claim needs a renderer string that is not a software rasterizer (mirrors src/stage/cathedral/quality.ts:13)
//   R7 a self-report (a model or person saying "looks fine") cannot back any claim
//   R8 decisions on mock choice nodes q<i> must match bit i of the mask (0 → a, 1 → b; docs/system-design.md §11)
//   R9 verdict "pass" needs at least one executed oracle (vitest, playwright-result, node-test)
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i
const NETWORK_KINDS = new Set(['request-log', 'har', 'trace'])
const AUDIO_KINDS = new Set(['audio-capture', 'api-log'])
const EXECUTED_KINDS = new Set(['vitest', 'playwright-result', 'node-test'])

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const nonEmpty = (v) => (typeof v === 'string' && v.trim() !== '') || (Array.isArray(v) && v.length > 0)

/** Option id the mock graph takes at choice q<index> for a given mask (system-design §11). */
export function optionForMask(mask, index) {
  return ((mask >> index) & 1) === 1 ? 'b' : 'a'
}

export function checkManifest(m) {
  const errors = []
  const fail = (rule, message) => errors.push({ rule, message })
  if (!m || typeof m !== 'object' || Array.isArray(m)) {
    fail('R1', 'manifest must be a JSON object')
    return { ok: false, errors }
  }
  const r = m.repro ?? {}
  if (!isInt(r.seed, 0, 0xffffffff)) fail('R1', 'repro.seed must be an integer 0..4294967295')
  if (typeof r.graphHash !== 'string' || !/^[0-9a-f]{64}$/.test(r.graphHash)) fail('R1', 'repro.graphHash must be 64 lowercase hex chars')
  if (!nonEmpty(r.buildId)) fail('R1', 'repro.buildId is missing')
  if (!isInt(r.mask, 0, 4095)) fail('R1', 'repro.mask must be an integer 0..4095')
  if (!isInt(r.seq, 0, Number.MAX_SAFE_INTEGER)) fail('R1', 'repro.seq must be a nonnegative integer')
  if (!nonEmpty(r.input)) fail('R1', 'repro.input is missing')
  if (!nonEmpty(r.browser)) fail('R1', 'repro.browser is missing')
  if (r.buildId === 'dev' && !nonEmpty(r.gitSha)) fail('R2', 'buildId "dev" is the fallback value; add repro.gitSha')

  const evidence = Array.isArray(m.evidence) ? m.evidence : []
  if (evidence.length === 0) fail('R3', 'evidence[] is empty')
  evidence.forEach((e, i) => {
    const at = `evidence[${i}]${e?.artifact ? ` (${e.artifact})` : ''}`
    if (!nonEmpty(e?.artifact)) fail('R3', `${at}: artifact is missing`)
    if (!nonEmpty(e?.kind)) fail('R3', `${at}: kind is missing`)
    if (!nonEmpty(e?.proves)) fail('R3', `${at}: proves[] is empty`)
    if (!nonEmpty(e?.cannotProve)) fail('R3', `${at}: cannotProve[] is empty; every artifact has limits`)
    if (!e?.conditions || typeof e.conditions !== 'object' || Object.keys(e.conditions).length === 0) {
      fail('R3', `${at}: conditions{} is empty (viewport, browser, renderer, seed, build…)`)
    }
    const claims = Array.isArray(e?.claims) ? e.claims : []
    if (claims.includes('no-network') && !NETWORK_KINDS.has(e.kind)) {
      fail('R4', `${at}: a ${e.kind} cannot show that no request was made; use a request log, HAR or trace`)
    }
    if (claims.includes('audio') && !AUDIO_KINDS.has(e.kind) && !(e.kind === 'video' && e.audioTrack === true)) {
      fail('R5', `${at}: a ${e.kind} without an audio track cannot show audio behavior`)
    }
    if (claims.includes('gpu')) {
      if (!nonEmpty(e.renderer)) fail('R6', `${at}: a gpu claim needs the WebGL renderer string`)
      else if (SOFTWARE_RENDERER.test(e.renderer)) fail('R6', `${at}: renderer "${e.renderer}" is a software fallback, not GPU evidence`)
    }
    if (e?.kind === 'self-report' && claims.length > 0) fail('R7', `${at}: self-reported confidence is not a test`)
  })

  if (Array.isArray(m.decisions) && isInt(r.mask, 0, 4095)) {
    for (const d of m.decisions) {
      const match = /^q(\d+)$/.exec(d?.nodeId ?? '')
      if (!match) continue
      const expected = optionForMask(r.mask, Number(match[1]))
      if (d.optionId !== expected) fail('R8', `decision ${d.nodeId}:${d.optionId} contradicts mask ${r.mask} (bit ${match[1]} → ${expected})`)
    }
  }

  if (m.verdict === 'pass' && !evidence.some((e) => EXECUTED_KINDS.has(e?.kind))) {
    fail('R9', 'verdict "pass" without any executed test result (vitest, playwright-result, node-test)')
  }
  return { ok: errors.length === 0, errors }
}

function main(argv) {
  const file = argv.find((a) => !a.startsWith('--'))
  const json = argv.includes('--json')
  if (!file) {
    console.error('usage: node check-evidence.mjs <manifest.json> [--json]')
    return 2
  }
  let manifest
  try {
    manifest = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    console.error(`cannot read ${file}: ${error.message}`)
    return 2
  }
  const result = checkManifest(manifest)
  if (json) console.log(JSON.stringify(result, null, 2))
  else if (result.ok) console.log(`ok · ${file}`)
  else for (const e of result.errors) console.log(`${e.rule} ${e.message}`)
  return result.ok ? 0 : 1
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main(process.argv.slice(2))
