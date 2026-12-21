#!/usr/bin/env node
// eh-media checker: validates a cue sheet (JSON) and, optionally, a media request ledger (CSV) against it.
//
// Usage:   node check-media.mjs <cue-sheet.json> [media-ledger.csv]
// Input:   cue sheet shaped like ../assets/cue-sheet.starter.json; ledger with the header of
//          ../assets/media-ledger.starter.csv (no quoted commas). Read-only; no dependencies.
// Output:  "OK" and exit 0, or one "FAIL <rule> <detail>" line per violation and exit 1.
//          Exit 2 on usage or parse errors.
//
// Sheet rules  S1 sorted by atMs then id · S2 unique ids · S3 slot→class/channel · S4 durable rebuilds,
//              one-shot drops on Load · S5 blocking needs timeoutMs > 0 and onSkip · S6 clock owner ·
//              S7 assetId null or 1..128 chars, td:* only in testDouble sheets · S8 caption cue targets an
//              existing voice/video cue with the same atMs and clock · S9 non-null voice/video has a caption.
// Ledger rules L1 every request reaches exactly one terminal (settled xor cancelled), no hang ·
//              L2 null asset settles at start with 0 bytes and never writes · L3 no scene write after
//              cancel or after a newer epoch began (stale callback) · L4 restore rebuilds durable cues only ·
//              L5 one start per runId/epoch/seq/cueId · L6 row matches a sheet cue (asset, channel) ·
//              L7 unresolved/failed rows never write · L8 started ≤ terminal, numbers well formed ·
//              L9 no scene write strictly inside a reading pause (requester 'pause' rows, startedMs..settledMs).
// Clock: all ledger times are session wall ms (one clock), so a pause is an interval, not an instant.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const SLOT = {
  background: { class: 'durable', channels: ['stage'] },
  actor: { class: 'durable', channels: ['stage'] },
  bgm: { class: 'durable', channels: ['bgm'] },
  voice: { class: 'one-shot', channels: ['voice'] },
  video: { class: 'one-shot', channels: ['video'] },
  sheet: { class: 'one-shot', channels: ['stage', 'sfx', 'voice', 'video', 'caption'] },
}
const CLOCKS = ['active', 'audioContext', 'mediaTime']
const SKIP = ['complete', 'cut', 'keep']
const cmp = (a, b) => (a < b ? -1 : Number(a > b))

export function checkSheet(doc) {
  const errors = []
  const fail = (rule, detail) => errors.push(`${rule} ${detail}`)
  if (!doc || !Array.isArray(doc.sheets)) return ['S0 sheets array missing']
  for (const sheet of doc.sheets) {
    const at = `node ${sheet.nodeId}`
    const cues = Array.isArray(sheet.cues) ? sheet.cues : []
    const byId = new Map()
    cues.forEach((cue, i) => {
      const where = `${at} cue ${cue.id}`
      if (i > 0) {
        const prev = cues[i - 1]
        if (prev.atMs > cue.atMs || (prev.atMs === cue.atMs && cmp(prev.id, cue.id) > 0)) fail('S1', `${where} out of order`)
      }
      if (byId.has(cue.id)) fail('S2', `${where} duplicate id`)
      byId.set(cue.id, cue)
      const slot = SLOT[cue.slot]
      if (!slot) fail('S3', `${where} unknown slot ${cue.slot}`)
      else {
        if (cue.class !== slot.class) fail('S3', `${where} slot ${cue.slot} must be ${slot.class}`)
        if (!slot.channels.includes(cue.channel)) fail('S3', `${where} channel ${cue.channel} not allowed for ${cue.slot}`)
      }
      if (cue.class === 'durable' && cue.onLoad !== 'rebuild') fail('S4', `${where} durable must rebuild on Load`)
      if (cue.class === 'one-shot' && cue.onLoad !== 'drop') fail('S4', `${where} one-shot must drop on Load`)
      if (cue.blocking && !(Number.isInteger(cue.timeoutMs) && cue.timeoutMs > 0)) fail('S5', `${where} blocking cue needs timeoutMs > 0`)
      if (!SKIP.includes(cue.onSkip)) fail('S5', `${where} onSkip must be one of ${SKIP.join('|')}`)
      if (!CLOCKS.includes(cue.clockOwner)) fail('S6', `${where} clockOwner must be one of ${CLOCKS.join('|')}`)
      if (cue.class === 'durable' && cue.clockOwner !== 'active') fail('S6', `${where} durable cues use the active clock`)
      if (!Number.isInteger(cue.atMs) || cue.atMs < 0) fail('S6', `${where} atMs must be a non-negative integer`)
      if (cue.assetId !== null && (typeof cue.assetId !== 'string' || cue.assetId.length < 1 || cue.assetId.length > 128)) fail('S7', `${where} assetId must be null or 1..128 chars`)
      if (typeof cue.assetId === 'string' && cue.assetId.startsWith('td:') && !sheet.testDouble) fail('S7', `${where} test-double asset in a shipping sheet`)
    })
    for (const cue of cues) {
      if (cue.channel === 'caption') {
        const target = byId.get(cue.captionFor)
        if (!target || !['voice', 'video'].includes(target.channel)) fail('S8', `${at} cue ${cue.id} captionFor must name a voice/video cue`)
        else if (target.atMs !== cue.atMs || target.clockOwner !== cue.clockOwner) fail('S8', `${at} cue ${cue.id} must share atMs and clock with ${target.id}`)
      }
      if (['voice', 'video'].includes(cue.channel) && cue.assetId !== null &&
        !cues.some((c) => c.channel === 'caption' && c.captionFor === cue.id)) fail('S9', `${at} cue ${cue.id} has no caption cue`)
    }
  }
  return errors
}

export function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
  if (lines.length === 0) throw new Error('empty ledger')
  const header = lines[0].split(',')
  return lines.slice(1).map((line, i) => {
    const cells = line.split(',')
    if (cells.length !== header.length) throw new Error(`ledger line ${i + 2} has ${cells.length} cells, expected ${header.length}`)
    return Object.fromEntries(header.map((h, j) => [h, cells[j]]))
  })
}

const num = (v) => (v === '' || v === undefined ? null : Number(v))

export function checkLedger(rows, doc) {
  const errors = []
  const fail = (rule, detail) => errors.push(`${rule} ${detail}`)
  const cueOf = (row) => doc.sheets.find((s) => s.nodeId === row.nodeId)?.cues.find((c) => c.id === row.cueId)
  const epochs = rows.filter((r) => r.requester === 'epoch').map((r) => ({ epoch: num(r.epoch), at: num(r.startedMs) }))
  const pauses = rows.filter((r) => r.requester === 'pause').map((r) => ({ from: num(r.startedMs), to: num(r.settledMs), id: r.requestId }))
  const seen = new Set()
  for (const row of rows) {
    const id = `request ${row.requestId}`
    for (const k of ['epoch', 'seq', 'startedMs', 'bytes']) if (!Number.isFinite(num(row[k]))) fail('L8', `${id} ${k} must be a number`)
    if (row.requester === 'epoch') continue
    if (row.requester === 'pause') {
      if (num(row.settledMs) === null || num(row.settledMs) < num(row.startedMs)) fail('L9', `${id} pause needs settledMs ≥ startedMs (resume time)`)
      continue
    }
    if (!['enter', 'restore'].includes(row.requester)) { fail('L8', `${id} unknown requester ${row.requester}`); continue }
    const started = num(row.startedMs); const settled = num(row.settledMs)
    const cancelled = num(row.cancelledMs); const applied = num(row.appliedMs)
    if ((settled === null) === (cancelled === null)) fail('L1', `${id} needs exactly one of settledMs/cancelledMs (hung or double terminal)`)
    for (const t of [settled, cancelled, applied]) if (t !== null && t < started) fail('L8', `${id} time before startedMs`)
    if (row.assetId === '') {
      if (row.outcome !== 'null' || settled !== started || num(row.bytes) !== 0 || applied !== null) fail('L2', `${id} null asset must settle at start, 0 bytes, no write`)
    }
    if (applied !== null) {
      if (cancelled !== null && applied > cancelled) fail('L3', `${id} wrote at ${applied} after cancel at ${cancelled}`)
      const newer = epochs.find((e) => e.epoch > num(row.epoch) && e.at <= applied)
      if (newer) fail('L3', `${id} epoch ${row.epoch} wrote at ${applied} after epoch ${newer.epoch} began at ${newer.at}`)
      const inPause = pauses.find((p) => p.from < applied && applied < p.to)
      if (inPause) fail('L9', `${id} wrote at ${applied} while paused (${inPause.id} ${inPause.from}..${inPause.to})`)
      if (['unresolved', 'failed', 'rejected-autoplay'].includes(row.outcome)) fail('L7', `${id} ${row.outcome} request must not write`)
    }
    const cue = cueOf(row)
    if (!cue) { fail('L6', `${id} no sheet cue ${row.nodeId}/${row.cueId}`); continue }
    if ((cue.assetId ?? '') !== row.assetId || cue.channel !== row.channel) fail('L6', `${id} asset/channel differ from sheet`)
    if (row.requester === 'restore' && cue.class !== 'durable') fail('L4', `${id} one-shot ${cue.id} replayed on restore`)
    const key = [row.runId, row.epoch, row.seq, row.cueId].join('|')
    if (seen.has(key)) fail('L5', `${id} duplicate start for ${key}`)
    seen.add(key)
  }
  return errors
}

export function run(argv) {
  if (argv.length < 1 || argv.length > 2) return { code: 2, out: ['usage: check-media.mjs <cue-sheet.json> [media-ledger.csv]'] }
  let doc, rows
  try {
    doc = JSON.parse(readFileSync(argv[0], 'utf8'))
    if (argv[1]) rows = parseCsv(readFileSync(argv[1], 'utf8'))
  } catch (error) {
    return { code: 2, out: [`ERROR ${error.message}`] }
  }
  const errors = [...checkSheet(doc), ...(rows ? checkLedger(rows, doc) : [])]
  return errors.length ? { code: 1, out: errors.map((e) => `FAIL ${e}`) } : { code: 0, out: ['OK'] }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { code, out } = run(process.argv.slice(2))
  for (const line of out) (code ? console.error : console.log)(line)
  process.exit(code)
}
