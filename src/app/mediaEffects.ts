import type { Graph } from '../contracts/graph'
import type { RunState, Stamp, Step } from '../contracts/runtime'
import type { MediaChannel, MediaContext, MediaCue, MediaPorts, MediaSource } from '../ports/media'

type Diagnostic = 'unresolved' | 'conflicting-id' | 'scheduler-unavailable' | 'adapter-failed'
type DurableSource = 'background' | 'actor' | 'bgm'
type Candidate = { cue: MediaCue; source: MediaSource }
type Work = Candidate & { channel: MediaChannel }
type Timing = {
  activeNow(): number
  isPaused(): boolean
  subscribePause(listener: () => void): () => void
  scheduleDelay?: (delay: number, listener: () => void) => () => void
}

export type MediaEnvironment = MediaPorts & {
  /** Optional explicit asset mapping. The empty production manifest has no resolvable entries. */
  resolve?: (assetId: string, source: MediaSource) => MediaChannel | undefined
  report?: (diagnostic: Diagnostic, cueId: string) => void
}

const slotChannels = { background: 'stage', actor: 'stage', bgm: 'bgm', voice: 'voice', video: 'video' } as const
const compareId = (a: string, b: string) => a < b ? -1 : Number(a > b)
const noop = () => {}
const isDurable = (source: MediaSource): source is DurableSource =>
  source === 'background' || source === 'actor' || source === 'bgm'

type Owner = {
  controller: AbortController
  live: boolean
}

type Entry = {
  stamp: Stamp
  work: Work[]
  start: number
  generation: number
  draining: boolean
  transient?: Owner
  cancel?: () => void
  unsubscribe?: () => void
}

function disarm(entry: Entry) {
  entry.generation++
  const cancel = entry.cancel
  entry.cancel = undefined
  cancel?.()
}

function resolveWork(candidates: Candidate[], media: MediaEnvironment, report: (code: Diagnostic, id: string) => void) {
  const identities = new Map<string, Candidate>()
  const conflicts = new Set<string>()
  for (const candidate of candidates) {
    const { cue, source } = candidate
    if (cue.assetId === null) continue
    const key = source === 'sheet' ? 'sheet:' + cue.id : source
    const previous = identities.get(key)
    if (!previous) identities.set(key, candidate)
    else if (previous.cue.atMs !== cue.atMs || previous.cue.assetId !== cue.assetId) conflicts.add(key)
  }
  const ordered = [...identities.entries()].sort(([keyA, a], [keyB, b]) =>
    a.cue.atMs - b.cue.atMs || compareId(a.cue.id, b.cue.id) || compareId(keyA, keyB))
  const work: Work[] = []
  for (const [key, { cue, source }] of ordered) {
    if (conflicts.has(key)) {
      report('conflicting-id', cue.id)
      continue
    }
    const assetId = cue.assetId
    if (assetId === null) continue
    let channel: MediaChannel | undefined
    try { channel = media.resolve?.(assetId, source) } catch { /* Treat resolver failures as unresolved references. */ }
    if (!channel || (source !== 'sheet' && channel !== slotChannels[source])) report('unresolved', cue.id)
    else work.push({ cue, source, channel })
  }
  return work
}

export function createMediaEffects(graph: Graph, timing: Timing, media: MediaEnvironment) {
  let entry: Entry | undefined
  let entered: RunState | undefined
  let disposed = false
  const durable = new Map<DurableSource, { owner: Owner; assetId: string }>()

  function report(code: Diagnostic, cueId: string) {
    try { media.report?.(code, cueId) } catch { /* Diagnostics are isolated from playback and navigation. */ }
  }

  /** Mark old handles inactive before actor publication. Release them after publication. */
  function retire(next?: RunState) {
    const outgoing = entry
    const owners: Owner[] = outgoing?.transient ? [outgoing.transient] : []
    if (!next || next.phase !== 'playing' || entered?.epoch !== next.epoch) {
      for (const { owner } of durable.values()) owners.push(owner)
      durable.clear()
    }
    for (const owner of owners) owner.live = false
    entered = undefined
    entry = undefined
    if (!outgoing && owners.length === 0) return noop
    return () => {
      if (outgoing) {
        disarm(outgoing)
        outgoing.unsubscribe?.()
        outgoing.unsubscribe = undefined
        outgoing.work.length = 0
      }
      for (const owner of owners) owner.controller.abort()
    }
  }

  function ownerFor(active: Entry, item: Work): Owner | undefined {
    if (!isDurable(item.source)) return active.transient ??= { controller: new AbortController(), live: true }
    const assetId = item.cue.assetId!
    const previous = durable.get(item.source)
    if (previous?.assetId === assetId) return
    const owner = { controller: new AbortController(), live: true }
    durable.set(item.source, { assetId, owner })
    if (previous) {
      previous.owner.live = false
      previous.owner.controller.abort()
    }
    return owner
  }

  function dispatch(active: Entry, item: Work) {
    const { cue, channel, source } = item
    const owner = ownerFor(active, item)
    if (!owner?.live || entry !== active) return
    const context: MediaContext = {
      ...active.stamp, source,
      signal: owner.controller.signal,
      isCurrent: () => owner.live,
    }
    const failed = () => { if (context.isCurrent()) report('adapter-failed', cue.id) }
    try {
      const result = channel === 'stage' ? media.stage.show([cue], context)
        : channel === 'video' ? media.video.play(cue, context)
        : media.audio.play(channel, cue, context)
      void Promise.resolve(result).catch(failed)
    } catch {
      failed()
    }
  }

  function wake(active: Entry) {
    if (entry !== active || active.draining) return
    active.draining = true
    try {
      disarm(active)
      // An adapter can synchronously pause or resume. The drain owns rearming and rechecks pause after each start.
      while (entry === active && !timing.isPaused() && active.work.length > 0) {
        const item = active.work[0]
        const remaining = active.start + item.cue.atMs - timing.activeNow()
        if (remaining > 0 && timing.scheduleDelay) {
          const generation = active.generation
          active.cancel = timing.scheduleDelay(remaining, () => {
            if (active.generation === generation) wake(active)
          })
          return
        }
        active.work.shift()
        if (remaining > 0) report('scheduler-unavailable', item.cue.id)
        else dispatch(active, item)
      }
      if (active.work.length === 0) {
        active.unsubscribe?.()
        active.unsubscribe = undefined
      }
    } finally {
      active.draining = false
    }
  }

  function enter(step: Step, start = timing.activeNow()) {
    const { next, effects } = step
    if (disposed || next.phase !== 'playing') return
    if (entered?.phase === 'playing' && entered.runId === next.runId && entered.epoch === next.epoch &&
      entered.seq === next.seq && entered.nodeId === next.nodeId) return
    const restored = effects.some((effect) => effect.type === 'RESTORED')
    if (!restored && !effects.some((effect) => effect.type === 'NODE_ENTERED')) return
    entered = next
    const node = graph.nodes[next.nodeId]
    if (node.kind !== 'line') return
    const durablePresent = node.background !== null || node.actor !== null || node.bgm !== null
    const transientPresent = !restored && (node.voice !== null || node.video !== null || node.cues.some((cue) => cue.assetId !== null))
    if (!durablePresent && !transientPresent) return
    const candidates: Candidate[] = [
      { cue: { id: 'background', atMs: 0, assetId: node.background }, source: 'background' },
      { cue: { id: 'actor', atMs: 0, assetId: node.actor }, source: 'actor' },
      { cue: { id: 'bgm', atMs: 0, assetId: node.bgm }, source: 'bgm' },
    ]
    if (!restored) {
      candidates.push(
        { cue: { id: 'voice', atMs: 0, assetId: node.voice }, source: 'voice' },
        { cue: { id: 'video', atMs: 0, assetId: node.video }, source: 'video' },
      )
      for (const cue of node.cues) candidates.push({ cue, source: 'sheet' })
    }
    const work = resolveWork(candidates, media, report)
    if (work.length === 0 || entered !== next || disposed) return
    const { runId, epoch, seq, nodeId } = next
    const active: Entry = { stamp: { runId, epoch, seq, nodeId }, work, start, generation: 0, draining: false }
    entry = active
    active.unsubscribe = timing.subscribePause(() => wake(active))
    wake(active)
  }

  return {
    retire,
    enter,
    dispose() {
      if (disposed) return
      disposed = true
      retire()()
      for (const port of [media.stage, media.audio, media.video]) {
        try { port.dispose() } catch { /* A failing adapter must not prevent disposal of the others. */ }
      }
    },
  }
}
