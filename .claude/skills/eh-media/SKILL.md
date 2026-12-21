---
name: eh-media
description: >-
  Plan, review or debug ECCEHOMO stage, voice, BGM, SFX, video and caption synchronization through the media port; cue timing on the active clock, epoch-guarded adapter callbacks, null assets that settle at once, autoplay rejection, AbortController cleanup, and rebuilding durable background or BGM after Load while one-shot voice and SFX are never replayed. Use when a Load, Title or Advance leaves old voice or video playing, a cue fires twice, a media promise hangs, or a real audio or video adapter is being designed. Produces a cue sheet, a cue lifetime diagram and a media request ledger checked by a script. Not for engine transition rules or Auto timing (use eh-runtime), WebGL frame cost (use eh-performance), or save schema (use eh-persistence). Vietnamese - dong bo voice, BGM, video khi Load; am thanh cu phat lai sau khi tai save.
---

# eh-media · Stage, voice and cinematic synchronization

## When to use
- A Load, Quick Load, Title or Advance lets an old voice, SFX, video or transition keep running or write into the new scene.
- A cue fires twice, fires after a restore, or never settles (hung promise, test T09).
- Designing a real `StagePort` / `AudioPort` / `VideoPort` adapter, a caption track, or an autoplay-blocked path.
- Writing or reviewing a cue sheet for a line node (`background`, `actor`, `bgm`, `voice`, `video`, `cues[]`).
- Vietnamese cues: "voice cũ phát lại sau khi Load", "video chưa xong mà đã tải save", "dong bo am thanh voi thoai".

## Do not use
- Command ownership, stamps, Auto/Skip pacing, pause/resume of the reading clock → **eh-runtime** (R09). eh-media only consumes `reading.activeNow` (frozen while paused), `reading.isPaused` (any overlay, `hidden` or `disconnected`) and `reading.subscribePause` (wired at `createSession.ts:57-62`). Never use `performance.now()` for sheet cues; media never calls `reading.advance` or dispatches.
- GPU, frame time, cathedral quality tiers, texture budget → **eh-performance**.
- `SaveV1` fields, slot integrity, IndexedDB transactions → **eh-persistence**.
- Caption wording, contrast, reduced motion, Vietnamese text rendering → **eh-a11y-i18n** (eh-media only times captions).
- HTTP caching of media files → **eh-cache**. Choosing a new audio library (howler) or renderer (PixiJS) → write a proposal for Core; this skill does not approve dependencies.

## Prerequisite checks
1. Read `CLAUDE.md` asset rules: `assets-empty/` stays empty; no placeholder files, silent audio files, external URLs or `src=""`; a null asset resolves immediately.
2. Confirm `src/content/media.json` is still the empty manifest and `src/main.tsx` wires `createNullStage` / `createSilentAudio` / `createNullVideo` with no `resolve`. If a real manifest or adapter now exists, re-read `docs/system-design.md` §12 first.
3. Check `package.json`: no howler/PixiJS unless an ACCEPTed proposal exists in `docs/proposals/`. STOP if a change needs one; draft the proposal instead.
4. Know the engine facts: `RESTORE` and `START` bump `epoch` (`src/engine/reduce.ts:31,41`); `Stamp = {runId, epoch, seq, nodeId}` (`src/contracts/runtime.ts:4`).

## Inputs and outputs
- **In:** the line node(s) involved, the triggering command (START / ADVANCE / CHOOSE / RESTORE / RETURN_TITLE), the adapter under change, and a bug report with seed, graphHash, buildId, seq, input, browser (§11).
- **Out:** (a) a cue sheet (`assets/cue-sheet.starter.json`), (b) a lifetime diagram (`assets/cue-lifetime.md`), (c) a media request ledger CSV (`assets/media-ledger.starter.csv`) that passes `scripts/check-media.mjs`, (d) a test that pins the behaviour.

## Procedure
1. **Classify every slot** of the node as *durable* (background, actor, bgm: rebuilt on Load, kept across lines while the asset id is unchanged) or *one-shot* (voice, video, sheet cues incl. SFX: started once on `NODE_ENTERED`, never on `RESTORED`). This mirrors `isDurable` and the `restored` branch in `src/app/mediaEffects.ts:25,181-200`. If a new slot does not fit either class, STOP and ask Core.
2. **Fill the cue sheet**: one row per cue with `id`, `nodeId`, `channel`, `class`, `atMs`, `assetId|null`, `clockOwner`, `blocking`, `timeoutMs`, `onSkip`, `onLoad`, `caption`. Sort by `atMs`, then `id`. Note: the shipped `Cue` contract has only `id/atMs/assetId` (`src/contracts/graph.ts:6-10`); the extra §12 fields are PROPOSAL until Core extends the contract.
3. **Pick one clock owner per cue** (§12): text and sheet offsets → the reading controller's active clock (`activeNow`); voice sync → `AudioContext.currentTime`; inside video → media time via `requestVideoFrameCallback` where supported. Never frame counts. If two clocks would both drive one cue, split it into two cues.
4. **Null and unresolved assets**: `assetId: null` is skipped before routing, subscribing or scheduling (`mediaEffects.ts:56`, test `mediaEffects.test.ts:47`). An id the manifest cannot resolve is reported `unresolved` and never dispatched (`:74`). A blocking null cue settles at once. Never create an element or request to "represent" a missing asset.
5. **Epoch guard every write.** The dispatcher gives each dispatch a `MediaContext` with `signal` and `isCurrent()` (`src/ports/media.ts:10-15`). An adapter must check `context.isCurrent()` (or `signal.aborted`) **after every await and in every event/rVFC/promise callback before touching DOM, audio graph or scene state**. Decision branch:
   - Adapter already guards → add a ledger row test only.
   - Adapter writes in a callback without a guard → reject the change (see `references/worked-example.md`).
6. **Cancellation path**: `retire(next)` marks owners `live=false` before the actor publishes, then the returned release aborts controllers after publication (`mediaEffects.ts:91-111`; wiring `src/app/createSession.ts:76,131-133`). On abort an adapter releases only handles it owns: `pause()`, detach source, disconnect nodes, `cancelVideoFrameCallback`, revoke blob URLs. Expect `play()` promises to reject with `AbortError` and treat that as cancelled, not failed.
6b. **Started media must follow the reading pause** (R09 review, blocking). The dispatcher pauses only *queued* work (`mediaEffects.ts:153,206`); `MediaContext` has no pause signal (`src/ports/media.ts:11-15`). A real voice/video adapter must pause on `isPaused()` becoming true and resume on false, using the session's `reading.isPaused` / `reading.subscribePause` injected by the composition root (`src/main.tsx`) into the adapter factory. A pause is not a cancel: an `AbortError` from the adapter's own `pause()` while the owner is live is ignored, not treated as cancelled. Extending `MediaContext` with `isPaused/onPause` instead is a port change: PROPOSAL for Core. STOP: do not ship a time-based adapter that ignores pause.
7. **Autoplay rejection**: a real audio/video adapter must treat a `NotAllowedError` from `play()` or a `suspended` AudioContext as "muted, text continues", surface an enable-sound control, and settle the cue. Never block progression on it, never retry in a loop.
8. **Captions**: every voiced line or video with speech gets a caption cue with the same `atMs` and clock owner; WebVTT for video (`<track>`), DOM text for voice. Null voice → no caption cue (the line text is already shown).
9. **Write the ledger** for the scenario (one row per request) and run `node .claude/skills/eh-media/scripts/check-media.mjs <sheet.json> <ledger.csv>`. Fix until exit 0.
10. **Pin it** with a vitest beside the code (fake clock, queued stale callback, assert view identity unchanged) and, for browser-visible behaviour, the `tests/e2e/multimodal.spec.ts` observer. STOP and report if a fix needs `SaveV1` or engine changes; route to eh-persistence / eh-runtime.

## Repository anchors
- `src/ports/media.ts` · `MediaContext`, `StagePort`, `AudioPort`, `VideoPort`, `MediaChannel`, `MediaSource`.
- `src/app/mediaEffects.ts` · `createMediaEffects` (`retire`, `enter`, `dispose`), `resolveWork`, `ownerFor`, `dispatch`, `wake`, diagnostics `unresolved | conflicting-id | scheduler-unavailable | adapter-failed`.
- `src/app/createSession.ts:57-62,76,131-143` · timing wiring, retire before publish, release then `enter`.
- `src/adapters/nullMedia.ts`, `src/stage/nullStage.ts` · Null Object ports that resolve at once.
- `src/content/media.json` · empty manifest (version 1). `src/main.tsx:23-26` · production wiring, no `resolve`.
- `src/contracts/graph.ts:4-23` · `AssetRef`, `Cue`, `LineNode`. `src/engine/reduce.ts:41` · RESTORE epoch bump.
- Tests: `src/app/mediaEffects.test.ts`, `src/app/mediaSession.test.ts:18` (restore without one-shot replay), `:85` (30 cycles, queued timeout rejected), `tests/e2e/multimodal.spec.ts` (no media element/request observer).
- Design: `docs/system-design.md` §12 (cue sheet, clocks, resources), §15 T09/T10.

## Verification
- `node --test .claude/skills/eh-media/scripts/check-media.test.mjs` → all tests pass.
- `node .claude/skills/eh-media/scripts/check-media.mjs .claude/skills/eh-media/assets/cue-sheet.example.json .claude/skills/eh-media/assets/media-ledger.example.csv` → `OK`, exit 0.
- `npx vitest run src/app/mediaEffects.test.ts src/app/mediaSession.test.ts` → green; a new test must fail on the rejected adapter and pass on the fixed one.
- Before commit: `npm run verify`; after: `npm run e2e` (multimodal spec must still observe zero media elements/requests with the empty manifest).
- Review with `references/review-rubric.md`.

## Rollback
Media changes are presentation-only. Revert the adapter or dispatcher commit on the `feat/*` branch; the null ports in `src/main.tsx` are the known-good fallback. Never roll back by editing saves or the mock graph. If a manifest entry broke playback, remove the entry (asset resolves as `unresolved`, text continues).

## Related skills
eh-runtime (clock, stamps, pause), eh-persistence (what a Load restores), eh-performance (decode/texture cost), eh-a11y-i18n (caption text and controls), eh-verification (regression trace), eh-cache (media file versioning).

## References
- [rationale.md](references/rationale.md): decision records, rejected second design. Open when changing a rule.
- [worked-example.md](references/worked-example.md): Load during an unfinished video; rejected vs fixed adapter. Open when debugging.
- [review-rubric.md](references/review-rubric.md): pass/fail checklist. Open when reviewing a diff.
- [sources.md](references/sources.md): W3C, WHATWG, MDN, React sources and limits.
- Shared: [project-facts](../../../docs/skills/shared/project-facts.md), [decision-record](../../../docs/skills/shared/decision-record.md).
