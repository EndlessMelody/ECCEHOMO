---
type: reference
tags: [eccehomo, skills, eh-media, example]
---

# Worked example · Quick Load while a cinematic and its voice are still running

Jargon on first use: an **epoch** is the counter the engine bumps on START, RESTORE (Load) and RETURN_TITLE (`src/engine/reduce.ts:31,41,49`); any stamp from an older epoch is stale. An **owner** is the dispatcher's per-dispatch record `{controller, live}` (`src/app/mediaEffects.ts:28-31`). A **durable** cue is scene state (background, actor, BGM); a **one-shot** cue is an event (voice, video, SFX). **rVFC** = `HTMLVideoElement.requestVideoFrameCallback`, a one-shot per-frame callback (R10-S05). **Null Object** = a port that does nothing and resolves at once.

Assets here are **test doubles** (`td:*` ids resolved only by a vitest fake `resolve`), mirroring `src/app/mediaSession.test.ts:18`. No file, URL or manifest entry is created; the shipped game still has all-null slots (`assets/cue-sheet.example.json` sheet 1). No story content is involved; the mock graph has none.

## Scenario
Line node `first` (test graph) starts a video `td:video-procession` with a WebVTT caption track, a voice `td:voice-line` and background `td:bg-nave`. At active time 10 ms the player Quick Saves; at 120 ms, before the video ends, they Quick Load the same save. Engine result: same `nodeId`, same `seq`, `epoch` 1 → 2, effect `RESTORED`. 30 ms later (t=150) the old video delivers its next rVFC frame and the old voice `play()` promise rejects with `AbortError` (R10-S04: pending play promises are rejected on pause/new load).

## Rejected version (a plausible first real VideoPort)
```ts
// REJECTED: writes from callbacks without checking ownership
async play(cue, ctx) {
  const video = attach(cue.assetId)            // creates <video>, sets src
  video.requestVideoFrameCallback(function frame(_, meta) {
    captions.show(cue.id, meta.mediaTime)      // writes caption DOM
    video.requestVideoFrameCallback(frame)     // re-registers forever
  })
  await video.play()                           // may reject: NotAllowedError / AbortError
  await once(video, 'ended')
}
```
Problems: (1) the rVFC loop never checks `ctx.isCurrent()` and never cancels, so at t=150 it writes an epoch-1 caption into the epoch-2 scene; (2) no abort listener, so the element keeps decoding after Load; (3) `AbortError` surfaces as a rejection → the dispatcher would report `adapter-failed` only if still current (it is not, so it is silent, but the element leaks); (4) `NotAllowedError` would leave the cue rejected with no enable-sound path; (5) awaiting `ended` makes the promise live as long as the video, so a Title return with no abort would hang it (T09).

## Improved version
`pause` is `{ isPaused, subscribePause }` from the reading controller. The composition root injects it into the adapter factory (DR-eh-media-06, added after the R09 review), so the port is unchanged.
```ts
async play(cue, ctx) {
  if (!ctx.isCurrent()) return
  const video = attach(cue.assetId)
  let frameId = 0
  const follow = () => { if (!ctx.isCurrent()) return; pause.isPaused() ? video.pause() : void video.play().catch(() => {}) }
  const unsubscribe = pause.subscribePause(follow)   // Settings / hidden tab pauses the picture and sound too
  const release = () => { unsubscribe(); video.cancelVideoFrameCallback(frameId); video.pause(); detach(video) }
  ctx.signal.addEventListener('abort', release, { once: true })   // once: harmless if the video ended earlier
  video.addEventListener('ended', () => ctx.signal.removeEventListener('abort', release), { once: true })
  const frame = (_: number, meta: VideoFrameCallbackMetadata) => {
    if (!ctx.isCurrent()) return                    // stale epoch: no write, no re-register
    captions.show(cue.id, meta.mediaTime)
    frameId = video.requestVideoFrameCallback(frame)
  }
  frameId = video.requestVideoFrameCallback(frame)
  if (pause.isPaused()) return                     // starts on resume via follow()
  try { await video.play() } catch (error) {
    if (!ctx.isCurrent() || (error as DOMException).name === 'AbortError') return   // cancelled, or our own pause(): not failed
    if ((error as DOMException).name === 'NotAllowedError') { offerSoundButton(); return } // rejected-autoplay
    throw error                                     // real failure → 'adapter-failed'
  }
}
```
It returns once playback has started (it does not await `ended`), guards every callback, releases only the element it created, and treats `AbortError` as cancellation.

## Observable difference
| Check | Rejected | Improved |
|---|---|---|
| Ledger `r4` (video) `appliedMs` | 150 (written after cancel 120 and after epoch 2 began) | 40 (last frame before Load) |
| `check-media.mjs` | `FAIL L3 request r4 wrote at 150 after cancel at 120` and `... after epoch 2 began at 120` | `OK` |
| Caption DOM after Load | epoch-1 cue text flashes on the restored line | unchanged; `session.getView()` is the same object |
| Video element after Load | still in DOM, decoding | detached; e2e media observer sees no `mounted:video` left |
| Voice after Load | (dispatcher drops it on RESTORED) not replayed | not replayed |
| Background after Load | rebuilt once (`r8`) | rebuilt once (`r8`) |

## Test
1. Ledger: `node --test .claude/skills/eh-media/scripts/check-media.test.mjs` contains "L3 rejects a stale epoch-1 video frame callback"; it sets `r4.appliedMs=150` and expects both L3 failures. The shipped `assets/media-ledger.example.csv` is the improved trace and returns `OK`.
2. Unit (proposal for the adapter PR): vitest beside the adapter with a fake video whose `requestVideoFrameCallback` queues callbacks. Steps: START, Quick Save, Quick Load, then run the queued callback; expect `captions.show` called only with epoch-1 timing before the Load, `cancelVideoFrameCallback` called once, and `session.getView()` `toBe` the restored view (same pattern as `mediaSession.test.ts:18`).
3. Browser: extend `tests/e2e/multimodal.spec.ts` only once a real asset is ACCEPTed; today it must keep proving zero media elements.

## Second failure scenario · durable background replaced on a same-epoch Advance
Line A shows `td:bg-nave`; the player advances to line B with `td:bg-crypt` while A's image is still decoding. Epoch is unchanged, so an epoch comparison would accept A's late `decode()` and swap the nave back in over the crypt. The dispatcher already handles this: `ownerFor` aborts and marks the previous durable owner dead when the asset id changes (`mediaEffects.ts:116-123`), so `isCurrent()` is false for A even in the same epoch. Lesson: guard on the owner, not on the epoch number.

## When to avoid the technique
Do not build cue sheets, ledgers or rVFC loops for content that has no asset: with the empty manifest every cue is null and settles at enqueue; adding scheduling or a "silent" stand-in would violate CLAUDE.md asset rules and `mediaEffects.test.ts:47`. Likewise, do not use rVFC for durable backgrounds or BGM; they have no in-media timing to follow. And do not use this skill to change when Auto advances; that is eh-runtime.

## Contradictory evidence
Design §12 lists cue fields `nodeId, channel, durationMs, blocking, skip policy`, but the shipped `Cue` contract has only `id, atMs, assetId` (`src/contracts/graph.ts:6-10`). Per the shared ranking, committed code wins: the extra fields stay PROPOSAL in the cue sheet and are not added to the contract without Core. Second conflict: W3C Media Timed Events asks for 20 ms event accuracy (R10-S01) while WHATWG allows `timeupdate` at up to 250 ms (R10-S04). Both are kept: the Note states a goal, the Standard states current behaviour; we pick rVFC/media time where supported and treat any ms budget as a proposed budget to calibrate on desktop and iPhone 13.
