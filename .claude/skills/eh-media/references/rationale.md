---
type: reference
tags: [eccehomo, skills, eh-media]
---

# eh-media rationale (decision records)

Format and labels: [decision-record](../../../../docs/skills/shared/decision-record.md). Source IDs: [sources.md](sources.md). Repository facts checked on `feat/p-005-living-cathedral` @ `7169d9c` plus working tree, 2026-12-18.

### DR-eh-media-01 · Ownership token per dispatch, checked by the adapter after every await   (label: FACT for the dispatcher, PROPOSAL for future adapters)
- **What:** every port call gets a `MediaContext` (`src/ports/media.ts:11-15`) carrying the stamp, an `AbortSignal` and `isCurrent()`. The dispatcher flips `owner.live=false` before the actor publishes and aborts after (`src/app/mediaEffects.ts:91-111`, `src/app/createSession.ts:76,131-133`). A real adapter must check `isCurrent()` after each `await` and inside every event, promise or frame callback before writing.
- **Why:** a Load while a video or voice is unfinished is exactly when a late callback arrives. Without the guard an epoch-1 callback can restart audio, swap a frame or fire a caption into the epoch-2 scene (route-in case: "voice cũ phát lại").
- **Evidence:** FACT `mediaSession.test.ts:18` asserts the old context is invalid at abort time (`validityAtAbort` = `[false]`) and the restored view object is unchanged after the queued timer and the rejected old voice run. FACT the HTML standard rejects pending `play()` promises with `AbortError` on pause and on a new load (R10-S04), so late rejections are normal, not errors. FACT React documents the same "ignore flag set in cleanup" pattern for out-of-order async results (R10-S07). INTERPRETATION: `AbortSignal` alone is not enough because many media callbacks (rVFC, `ended`, `timeupdate`) do not observe it; hence the explicit `isCurrent()` (R10-S08 lists only fetch-style rejection).
- **How:** adapter skeleton: `await x; if (!ctx.isCurrent()) return;` and `ctx.signal.addEventListener('abort', release, { once: true })`, where `release` touches only handles this call created.
- **Alternative:** compare `ctx.epoch` with a global "current epoch" read from the session. Rejected: couples adapters to the session, and misses same-epoch replacement (durable background replaced on ADVANCE keeps the epoch but the old owner must die; `ownerFor`, `mediaEffects.ts:113-125`).
- **Cost and failure case:** the guard is a convention; an adapter that forgets one callback still leaks. Mitigated by the ledger rule L3 and a vitest that queues a stale callback.
- **Verification:** `node --test .claude/skills/eh-media/scripts/check-media.test.mjs` (L3 case) and `npx vitest run src/app/mediaSession.test.ts`.
- **Revisit when:** a real adapter lands, or `MediaContext` changes.

### DR-eh-media-02 · Durable presentation is rebuilt on Load; one-shot cues are never replayed   (label: FACT)
- **What:** background, actor, bgm are *durable* (state of the scene); voice, video and sheet cues (SFX) are *one-shot* (events). On `RESTORED` only durable candidates are built (`mediaEffects.ts:181-200`). Durable owners survive same-epoch steps while the asset id is unchanged and are released when the epoch changes (`:94-97`).
- **Why:** a loaded save must look and sound like the place you saved (background, music), but re-firing a door slam or a line of voice the player already heard is wrong and was the bug class named in the topic.
- **Evidence:** FACT design §12 "Mỗi lần load dựng lại trạng thái nền và BGM, không phát lại SFX cũ". FACT `mediaSession.test.ts:18` expects starts `[..., 'background']` only after Quick Load. FACT the save carries no media state (`RestoreRun`, `src/contracts/runtime.ts:15-21`), so durable state must be derivable from the node.
- **Alternative:** persist a media snapshot (current BGM position, playing voice offset) in the save. Rejected: changes `SaveV1` (forbidden side effect), and resuming voice mid-sentence after Load is worse UX than text-only.
- **Cost:** BGM restarts from 0 after Load (no position resume). Acceptable for the demo; PROPOSAL to revisit if Core wants seamless music.
- **Verification:** ledger rule L4; vitest above.
- **Revisit when:** BGM is attached to scenes instead of lines, or Core asks for position resume.

### DR-eh-media-03 · Null asset settles at enqueue; unresolved asset reports and never blocks   (label: FACT)
- **What:** `assetId: null` is skipped before resolve/subscribe/timer/AbortController allocation (`mediaEffects.ts:56`, test `mediaEffects.test.ts:47`). An id without a manifest mapping reports `unresolved` (`:74`). Null ports resolve immediately (`src/adapters/nullMedia.ts`, `src/stage/nullStage.ts`). A blocking null cue settles at once (§12).
- **Why:** CLAUDE.md forbids placeholder files, silent audio and `src=""`; T09 requires no hung promise and reaching End with no media.
- **Evidence:** FACT all 360 mock line nodes have null slots (checked with node on the gitignored mock, seed 42017). FACT `tests/e2e/multimodal.spec.ts` instruments `createElement`, `play`, `load`, `src`, `AudioContext` to prove nothing is created.
- **Alternative:** route null to a SilentAudio buffer that "plays" for `durationMs`. Rejected: allocates, needs a clock, and invents timing that no asset defines.
- **Verification:** `npx vitest run src/app/mediaEffects.test.ts`; `npm run e2e` multimodal spec.

### DR-eh-media-04 · One clock owner per cue   (label: PROPOSAL extending design §12)
- **What:** sheet offsets run on the reading controller's active clock (pauses with Settings/hidden tab, `mediaSession.test.ts:121`); voice-synced captions on `AudioContext.currentTime`; in-video events on media time via `requestVideoFrameCallback` when present, `timeupdate` fallback only for coarse UI.
- **Evidence:** FACT `timeupdate` fires every 15–250 ms (R10-S04), and the W3C Media Timed Events note reports browsers delaying "time marches on" up to about 250 ms and asks for 20 ms (R10-S01, an Interest Group Note: requirements, not a standard). FACT rVFC is Baseline 2024 but best-effort, may fire one v-sync late (R10-S05). FACT Web Audio recommends `AudioParam` scheduling for timing-sensitive work (R10-S02).
- **Alternative:** drive everything from one wall clock (`performance.now`). Rejected: drifts from media time when video stalls (`waiting`) and keeps running while the reading clock is paused.
- **Revisit when:** a real video or voice asset is accepted; measure caption offset on desktop + iPhone 13 and record as OBSERVATION.

### DR-eh-media-05 · Autoplay rejection degrades to text, never blocks   (label: PROPOSAL)
- **What:** a real adapter treats `NotAllowedError` or a `suspended` AudioContext as outcome `rejected-autoplay`: settle the cue, show one enable-sound control, resume the context inside that click.
- **Evidence:** FACT R10-S02 (create/resume inside a user gesture), R10-S03 (rules vary by browser; `getAutoplayPolicy` is not universal), R10-S04 (`play()` rejects with NotAllowedError when not allowed to play).
- **Alternative:** wait for the user gesture before entering the node. Rejected: blocks reading and violates T09.

### DR-eh-media-06 · Started voice and video follow the reading pause   (label: PROPOSAL; added after R09 review, blocking)
- **What:** an adapter whose media runs on its own clock (voice, video) pauses when the reading controller pauses (Settings, Save/Load, Psyche panel, hidden tab, disconnected) and resumes after. Interim, no port change: the composition root injects `reading.isPaused` and `reading.subscribePause` into the adapter factory. Long term, Core may add `isPaused()` / `onPause` to `MediaContext`.
- **Why:** the dispatcher gates only queued work (`mediaEffects.ts:153,206`). R09's counterexample: Settings open from active 60 to 100 while a video plays → media time runs on, active time freezes, and a sheet cue at `atMs` 200 lands about 40 ms late against the picture. Audio-playing tabs are also exempt from background throttling (R09-S02), so voice keeps playing on a hidden tab.
- **How:** on pause call `pause()` on owned elements / `AudioContext.suspend()` for owned graphs; on resume `play()` / `resume()`. An `AbortError` caused by the adapter's own `pause()` while `isCurrent()` is true is ignored, not treated as cancellation.
- **Alternative:** let media run and re-sync sheet cues from media time. Rejected: violates design §8 (overlay holds state) and keeps audio playing under the Settings dialog.
- **Verification:** ledger rule L9 (`check-media.test.mjs`, "L9 rejects a caption write while Settings pauses reading"); an adapter vitest asserts `pause` on `setOverlay('settings', true)` and `play` on close.
- **Revisit when:** Core decides on the `MediaContext` extension.

### DR-eh-media-07 · Durable state carried through null lines is lost on Load   (label: FACT gap, PROPOSAL fix; found during the R10→R09 review)
- **What:** restore rebuilds durables only from the loaded node's own slots (`mediaEffects.ts:186-193`). If line N has `background: null` and inherited a background from line N−k, a Load at N shows no background. Scratch vitest, 2026-12-20: L1/L2 had bg `nave`, L3/L4 had null; QUICK_LOAD at L4 → nave released, nothing rebuilt (`naveCurrent:false`).
- **Fix options:** (a) authoring rule: every line that may be a save point names its durable slots explicitly, with `null` meaning "none" (cheap, checkable in the graph); (b) derive the effective durable state by walking the accepted path at restore (`RestoreRun.decisions` plus graph). Recommend (a) for the demo. (b) needs eh-runtime/eh-persistence and Core.
- **Note for authors:** within one epoch, `null` currently means "keep the previous asset"; after a Load it means "none". The starter cue sheet notes this ambiguity.

## Second plausible design (rejected)
**Media as React effects in the UI tree.** Each `<Voice>`/`<Video>` component starts playback in `useEffect` and stops it in cleanup, keyed by node id. It is plausible: React guarantees cleanup before re-run and on unmount (R10-S07), and Strict Mode double-invocation would surface missing cleanups. Rejected because (1) `src/ui/` must not own effects that the app layer dispatches (CLAUDE.md module boundaries: UI gets ViewModel + dispatch); (2) a Quick Load to the *same* node and seq can produce an equal key, so React would not re-run the effect and the old voice would keep playing; (3) restore-vs-enter (replay or not) is a runtime fact (`RESTORED` effect), invisible to a component that only sees the view; (4) timing would follow render, not the paused active clock. The React cleanup rule is still adopted *inside* future stage components (e.g. cathedral) for resources they own.

## Failure scenarios to keep in mind
- Same node, same seq, new epoch (Quick Load right after Quick Save): identity by nodeId alone fails; owners must be per epoch (handled by `retire`).
- Adapter writes in an `ended` listener registered before the abort: listener must be removed or guarded.
- Synchronous pause/resume inside an adapter start (handled, `mediaEffects.test.ts:215`).
- Diagnostics thrower: `report` is isolated (`mediaEffects.ts:86-88`).
