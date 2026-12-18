// Autosave, save/load and recovery for one session (P-002).
// All writes go through one FIFO queue. Each job carries the epoch that created it:
// a Load drops queued jobs from older epochs, and a job that finishes after a Load
// never changes the status line. Load also aborts the superseded transaction.
import type { Graph } from '../contracts/graph'
import type { RestoreRun, RunState } from '../contracts/runtime'
import { MAX_IMPORT_BYTES, SlotId, type SaveBody } from '../contracts/save'
import type { ShellView, SlotView } from '../contracts/view'
import { verifyRun } from '../engine/replay'
import type { CommitTarget, Committed, Result, SaveError, SavePort } from '../ports/save'
import { canonicalJson, decodePortable, encodePortable, sha256Hex } from '../storage/codec'
import { pickContinue, readSlots, type Slots, type SlotState } from '../storage/selectors'

type Live = Extract<RunState, { phase: 'playing' | 'finished' }>
const isLive = (s: RunState): s is Live => s.phase !== 'title'

export type Meta = { buildId: string; contentVersion: string; locale: 'vi' | 'en' }

export type PersistenceDeps = {
  port: SavePort
  graph: Graph
  graphHash: Promise<string>
  meta: Meta
  now: () => string
  sessionId: string
  /** Resolves false when another tab holds the writer lock. */
  writer: Promise<boolean>
  channel?: { post(): void; listen(onChange: () => void): void }
  getState: () => RunState
  /** Sends RESTORE through the reducer; returns the new state, or null if the reducer rejected it.
   *  `activeMs` is the saved play time, so the playtime clock continues from it. */
  restore: (run: RestoreRun, activeMs: number) => Live | null
  onChange: () => void
  /** Active play time of the current run (Phase III); saves record it. Defaults to 0. */
  playMs?: () => number
  /** The player's Autosave setting (Phase III). When it returns false, no automatic save is written. */
  autosave?: () => boolean
}

type AnnounceKind = NonNullable<ShellView['announce']>['kind']
const ANNOUNCE: Record<AnnounceKind, string> = {
  save: 'Đã lưu trò chơi',
  quick: 'Đã lưu nhanh',
  auto: 'Đã tự động lưu',
  load: 'Đã tải trò chơi',
  missing: 'Không tìm thấy dữ liệu lưu',
}
const EXCERPT_MAX = 96
function excerptOf(text: string) {
  return text.length <= EXCERPT_MAX ? text : `${text.slice(0, EXCERPT_MAX).replace(/\s+\S*$/u, '')}…`
}

const MESSAGES: Record<SaveError['code'], string> = {
  conflict: 'Ô này vừa thay đổi ở nơi khác. Hãy xem lại danh sách rồi chọn lại.',
  stale: 'Tiến độ đang được lưu ở tab khác. Tab này chỉ đọc.',
  'read-only': 'Trò chơi đang mở ở tab khác. Tab này chỉ đọc.',
  quota: 'Phiên này chỉ lưu tạm. Hãy xuất file để giữ tiến độ.',
  blocked: 'Hãy đóng các tab khác của trò chơi rồi tải lại trang.',
  unavailable: 'Phiên này chỉ lưu tạm. Hãy xuất file để giữ tiến độ.',
  corrupt: 'Bản lưu bị hỏng.',
  'future-schema': 'Bản lưu đến từ phiên bản mới hơn.',
  'graph-mismatch': 'Bản lưu thuộc nội dung khác của trò chơi.',
  'too-large': 'Tệp quá lớn (tối đa 2 MiB).',
  'not-found': 'Không tìm thấy bản lưu.',
}
export const describeError = (e: SaveError) => MESSAGES[e.code]

export type Persistence = ReturnType<typeof createPersistence>

export function createPersistence(d: PersistenceDeps) {
  const ALWAYS = Number.MAX_SAFE_INTEGER
  let slots: Slots | null = null
  let saveState: ShellView['saveState'] = 'idle'
  let savedMark: { epoch: number; seq: number } | null = null
  let announce: ShellView['announce'] = null
  let announceId = 0
  let durability: ShellView['durability'] = d.port.durable ? 'durable' : 'volatile'
  let readOnly = false
  let problem: string | null = null
  let claimedEpoch = -1
  let dropBelow = 0
  let pendingTitleSaveEpoch: number | null = null
  let continueNeedsRefresh = false
  let pendingCommit: AbortController | undefined
  let tail: Promise<void> = Promise.resolve()
  let cached: ShellView | null = null

  const changed = () => { cached = null; d.onChange() }
  const autosaveOn = () => d.autosave?.() ?? true
  const epochNow = () => d.getState().epoch
  const leaseFor = (epoch: number) => `${d.sessionId}:${epoch}`
  const verify = (run: RestoreRun) => { const r = verifyRun(d.graph, run); return r.ok ? null : r.reason }

  function enqueue<T>(epoch: number, job: () => Promise<T>) {
    const result = tail.then(() => (epoch < dropBelow ? undefined : job())).catch(() => {
      if (epoch === epochNow()) { fail({ code: 'unavailable' }); changed() }
      return undefined
    })
    tail = result.then(() => {})
    return result
  }

  const fail = (error: SaveError) => {
    if (error.code === 'stale' || error.code === 'read-only') readOnly = true
    if (error.code === 'quota' || error.code === 'unavailable' || error.code === 'blocked') durability = 'volatile'
    saveState = 'error'
    announce = null
    problem = describeError(error)
  }

  async function refresh() {
    let hash: string
    try {
      hash = await d.graphHash
    } catch {
      slots ??= await readSlots({ profile: undefined, records: [] }, { graphHash: '', verifyRun: verify })
      fail({ code: 'unavailable' })
      changed()
      return false
    }
    const snap = await d.port.load()
    if (!snap.ok) {
      fail(snap.error)
      slots ??= await readSlots({ profile: undefined, records: [] }, { graphHash: hash, verifyRun: verify })
    } else {
      slots = await readSlots(snap.value, { graphHash: hash, verifyRun: verify })
      continueNeedsRefresh = false
    }
    changed()
    return snap.ok
  }

  const capturePlaytime = () => Math.max(0, Math.round(d.playMs?.() ?? 0))

  const bodyOf = (run: Live, graphHash: string, activeMs: number): SaveBody => ({
    schemaVersion: 1,
    ...d.meta,
    graphHash,
    seed: d.graph.seed,
    run: {
      runId: run.runId,
      nodeId: run.nodeId,
      seq: run.seq,
      flags: {},
      decisions: run.decisions.map(({ nodeId, optionId }) => ({ nodeId, optionId })),
      activeMs,
    },
  })

  /** A return-to-Title autosave reports its outcome on the Title screen that requested it. */
  function write(epoch: number, target: CommitTarget, makeBody: (hash: string) => SaveBody, opts: {
    announce: AnnounceKind | false
    runSeq?: number
    titleEpoch?: number
  }) {
    return enqueue(epoch, async (): Promise<Result<Committed> | undefined> => {
      const controller = new AbortController()
      pendingCommit = controller
      try {
        if (!(await d.writer)) readOnly = true
        const current = () => (opts.titleEpoch ?? epoch) === epochNow()
        if (readOnly) {
          if (current()) { fail({ code: 'read-only' }); changed() }
          return { ok: false, error: { code: 'read-only' } }
        }
        if (current()) {
          saveState = 'saving'
          if (opts.announce) announce = null
          changed()
        }
        let result: Result<Committed>
        try {
          const body = makeBody(await d.graphHash)
          const sum = await sha256Hex(canonicalJson(body))
          const lease = leaseFor(epoch)
          if (controller.signal.aborted) return undefined
          result = await d.port.commit({
            target, lease, claim: epoch > claimedEpoch, body, sum, savedAt: d.now(), signal: controller.signal,
          })
          if (result.ok) claimedEpoch = Math.max(claimedEpoch, epoch)
        } catch (e) {
          result = { ok: false, error: { code: 'unavailable', detail: String(e) } }
        }
        if (controller.signal.aborted) return undefined
        if (result.ok) {
          // A committed write changed the pointer. Keep Continue off the old snapshot
          // until a successful refresh, even if reading the new snapshot fails.
          continueNeedsRefresh = true
          const refreshed = await refresh()
          if (current() && refreshed) {
            saveState = 'saved'
            durability = d.port.durable ? 'durable' : 'volatile'
            problem = null
            if (opts.runSeq !== undefined) savedMark = { epoch, seq: opts.runSeq }
            if (opts.announce) announce = { id: ++announceId, text: ANNOUNCE[opts.announce], kind: opts.announce }
          }
        } else if (current()) {
          fail(result.error)
        }
        if (result.ok) d.channel?.post()
        if (!result.ok && result.error.code === 'conflict') await refresh()
        else changed()
        return result
      } finally {
        pendingCommit = undefined
      }
    })
  }

  function saveRun(run: Live, target: CommitTarget, announceIt: AnnounceKind | false, titleEpoch?: number) {
    const activeMs = capturePlaytime()
    return write(run.epoch, target, (hash) => bodyOf(run, hash, activeMs), { announce: announceIt, runSeq: run.seq, titleEpoch })
  }

  const isDirty = (s: RunState) => isLive(s) && !(savedMark?.epoch === s.epoch && savedMark.seq === s.seq)

  /** Called after every reducer step. Save points: run start, entering a choice, right after a choice, the end, leaving to Title. */
  function onStep(prev: RunState, next: RunState, effects: readonly { type: string }[]) {
    if (effects.some((e) => e.type === 'RESTORED')) return changed()
    if (isLive(prev) && next.phase === 'title') {
      announce = null
      if (isDirty(prev) && autosaveOn()) {
        const titleEpoch = next.epoch
        pendingTitleSaveEpoch = titleEpoch
        saveState = 'saving'
        void saveRun(prev, { kind: 'auto' }, false, titleEpoch).then((result) => {
          if (pendingTitleSaveEpoch !== titleEpoch) return
          pendingTitleSaveEpoch = null
          if (!result && titleEpoch === epochNow()) fail({ code: 'unavailable' })
          changed()
        })
      }
      return changed()
    }
    if (!isLive(next) || !effects.some((e) => e.type === 'NODE_ENTERED')) return changed()
    const node = d.graph.nodes[next.nodeId]
    const started = prev.phase === 'title'
    const afterChoice = isLive(prev) && next.decisions.length > prev.decisions.length
    if (autosaveOn() && (started || node.kind === 'choice' || afterChoice || next.phase === 'finished')) {
      void saveRun(next, { kind: 'auto' }, 'auto')
    }
    changed()
  }

  function missing() {
    announce = { id: ++announceId, text: ANNOUNCE.missing, kind: 'missing' }
    changed()
  }

  function load(slotId: string) {
    const slot = slots?.slots.find((s) => s.slot === slotId)
    if (!slot || slot.state !== 'valid' || !slot.save) {
      if (!slot || slot.state === 'empty') return missing()
      fail(slot?.error ?? { code: 'not-found' })
      return changed()
    }
    const { runId, nodeId, seq, decisions, activeMs } = slot.save.run
    const next = d.restore({ runId, nodeId, seq, decisions }, activeMs)
    if (!next) {
      fail({ code: 'corrupt', detail: 'Restore rejected the saved run' })
      return changed()
    }
    // Discard earlier jobs before the new epoch changes the Continue pointer.
    dropBelow = next.epoch
    pendingCommit?.abort()
    savedMark = { epoch: next.epoch, seq: next.seq }
    saveState = 'idle'
    announce = { id: ++announceId, text: ANNOUNCE.load, kind: 'load' }
    if (!readOnly) problem = durability === 'volatile' ? problem : null
    changed()
    if (readOnly) return
    void enqueue(next.epoch, async () => {
      if (!(await d.writer)) { readOnly = true; return changed() }
      const r = await d.port.point({ lease: leaseFor(next.epoch), slot: slot.slot })
      if (r.ok) claimedEpoch = Math.max(claimedEpoch, next.epoch)
      else if (next.epoch === epochNow()) fail(r.error)
      await refresh()
    })
  }

  function save(slotId: string, expectedRevision: number) {
    const state = d.getState()
    const slot = SlotId.safeParse(slotId)
    if (!isLive(state) || !slot.success) return
    void saveRun(state, { kind: 'slot', slot: slot.data, expectedRevision }, slot.data === 'quick' ? 'quick' : 'save')
  }

  function quickSave() {
    const state = d.getState()
    if (isLive(state)) void saveRun(state, { kind: 'quick' }, 'quick')
  }

  const continueBlocked = () => continueNeedsRefresh || pendingTitleSaveEpoch === epochNow()
  const continueTarget = () => (slots && !continueBlocked() ? pickContinue(slots) : null)

  function slotView(s: SlotState): SlotView {
    const run = s.save?.run
    const node = run ? d.graph.nodes[run.nodeId] : undefined
    return {
      writeSeq: s.state === 'valid' ? s.writeSeq : undefined,
      speaker: node?.kind === 'line' ? node.speaker : undefined,
      excerpt: node?.kind === 'line' ? excerptOf(node.text) : node?.kind === 'choice' ? 'Trước một lựa chọn' : undefined,
      playMs: run?.activeMs,
      slot: s.slot,
      kind: s.kind,
      state: s.state,
      revision: s.revision,
      savedAt: s.save?.savedAt,
      nodeId: run?.nodeId,
      seq: run?.seq,
      finished: run ? d.graph.nodes[run.nodeId]?.kind === 'end' : undefined,
      problem: s.error ? describeError(s.error) : undefined,
    }
  }

  function getShell(): ShellView {
    if (cached) return cached
    const target = continueTarget()
    const state = d.getState()
    const views = slots?.slots.map(slotView) ?? []
    cached = {
      ready: slots !== null,
      canContinue: target !== null,
      titleSavePending: pendingTitleSaveEpoch === epochNow(),
      continueSlot: target ? views.find((v) => v.slot === target.slot) ?? null : null,
      recovery: slots !== null && !continueBlocked() && target === null && slots.slots.some((s) => s.state === 'invalid'),
      saveState,
      savedSeq: savedMark && savedMark.epoch === state.epoch ? savedMark.seq : null,
      announce,
      durability,
      readOnly,
      problem,
      dirty: isDirty(state),
      slots: views,
    }
    return cached
  }

  const files = {
    async exportCurrent() {
      const state = d.getState()
      if (!isLive(state)) return null
      const activeMs = capturePlaytime()
      return encodePortable(bodyOf(state, await d.graphHash, activeMs))
    },
    async exportSlot(slotId: string) {
      const save = slots?.slots.find((s) => s.slot === slotId && s.state === 'valid')?.save
      if (!save) return null
      const { slot: _slot, revision: _revision, savedAt: _savedAt, ...body } = save
      return encodePortable(body)
    },
    exportRaw(slotId: string) {
      const raw = slots?.slots.find((s) => s.slot === slotId)?.raw
      return raw === undefined ? null : JSON.stringify(raw, null, 2)
    },
    async importText(read: () => Promise<string>, bytes: number, slotId: string, expectedRevision: number) {
      if (bytes > MAX_IMPORT_BYTES) return MESSAGES['too-large']
      const slot = SlotId.safeParse(slotId)
      if (!slot.success) return MESSAGES['not-found']
      let decoded: Result<SaveBody>
      try {
        decoded = await decodePortable(await read(), await d.graphHash)
      } catch {
        return MESSAGES.unavailable
      }
      if (!decoded.ok) return describeError(decoded.error)
      const body = decoded.value
      if (verify(body.run)) return MESSAGES.corrupt
      const r = await write(epochNow(), { kind: 'slot', slot: slot.data, expectedRevision }, () => body, { announce: false })
      if (!r) return MESSAGES.unavailable
      return r.ok ? `Đã nhập vào ${slot.data}.` : describeError(r.error)
    },
  }

  void d.writer.then((ok) => {
    if (!ok) { readOnly = true; problem = MESSAGES['read-only']; changed() }
  })
  d.channel?.listen(() => void enqueue(ALWAYS, refresh))
  void enqueue(ALWAYS, refresh)

  return {
    onStep,
    load,
    continue: () => { const t = continueTarget(); if (t) load(t.slot); else missing() },
    quickLoad: () => load('quick'),
    save,
    quickSave,
    /** Best-effort save when the tab is hidden; never relied on for correctness. */
    flush: () => { const s = d.getState(); if (autosaveOn() && isDirty(s) && isLive(s)) void saveRun(s, { kind: 'auto' }, false) },
    /** Resolves once every queued write and refresh has finished (tests). */
    idle: async () => { let t; do { t = tail; await t } while (t !== tail) },
    getShell,
    files,
  }
}
