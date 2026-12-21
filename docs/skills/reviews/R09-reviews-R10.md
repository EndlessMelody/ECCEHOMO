---
type: peer-review
tags: [eccehomo, skills, review]
---

# R09 (eh-runtime) reviews R10 (eh-media)

Reviewed 2026-12-19: `.claude/skills/eh-media/` (SKILL.md, references/worked-example.md, rationale.md, assets/cue-lifetime.md, media-ledger.example.csv, scripts/check-media.mjs) against `src/app/mediaEffects.ts`, `src/ports/media.ts`, `src/app/createSession.ts:56-62,76,124-146`, `src/app/readingController.ts`. R10's folder was not edited. Severity: **blocking** = fix before the skill guides a real adapter; **should-fix**; **note**.

## What I tested (actual output)
| Run | Input | Result |
|---|---|---|
| `node --test .claude/skills/eh-media/scripts/check-media.test.mjs` | shipped | 7 tests, 7 pass, 0 fail |
| `check-media.mjs cue-sheet.example.json base.csv` | unmodified example ledger | `OK`, exit 0 |
| same, `stale.csv` | r4 `appliedMs` 40 → 150 (the hard example) | `FAIL L3 request r4 wrote at 150 after cancel at 120` and `FAIL L3 request r4 epoch 1 wrote at 150 after epoch 2 began at 120`, exit 1 |
| same, `paused.csv` | r5 caption `appliedMs` 40 → 80, taken as a write while reading is paused (Settings open 60–100) | `OK`, exit 0. The ledger cannot express pause, so this goes undetected (finding 2) |
Modified ledgers are in the scratchpad only, not in the repo. No vitest or e2e was added or run for media.

## Hard example: Quick Load to the same node and seq, rVFC writes at t=150
Verdict: **correct for the dispatcher. The adapter sketch is incomplete (finding 1).** I traced it in code:
1. RESTORE gives a new `next` object, so `retire(next)` runs inside the actor assign (`createSession.ts:76`). `entered.epoch` (1) ≠ `next.epoch` (2), so both transient and durable owners go `live=false` before publication (`mediaEffects.ts:91-98`).
2. `send` then calls `release()`, which aborts the controllers synchronously at t=120 (`createSession.ts:131-133`, `mediaEffects.ts:102-110`). The improved adapter's abort listener cancels rVFC. If a frame is already queued, its `isCurrent()` check returns false, so nothing is written at t=150.
3. `enter` with `RESTORED` is not skipped by the identity check, because the epoch differs (`:179-180`). It rebuilds only durables (`:187,194`), so the voice is not replayed. This matches ledger rows r8 and r9.
4. Old `play()` rejects with `AbortError`. `failed` sees `isCurrent()` false and stays silent (`:136`). Correct.

## "Guard by owner, not by epoch"
Verdict: **holds. I found no counterexample.** The owner check is strictly finer than an epoch check:
- `retire` kills the transient owner on every accepted step, including same-epoch ADVANCE and CHOOSE (`:93`).
- Durable owners die on an epoch change (`:94-96`) or when the asset id changes (`ownerFor`, `:116-123`).
- I tried A(nave) → B(crypt) → C(nave) in one epoch. A's late decode stays blocked, because C has a new owner.
- A same-asset late decode is harmless, since it writes the same image.
- Null lines keep the durable owner (cue-lifetime row, `mediaEffects.test.ts:183`). This is intentional, but the cue sheet must say that `null` means "keep", not "clear" (finding 5).

## Findings
1. **Blocking: started media does not follow the reading pause.** `Timing.isPaused` and `subscribePause` only gate *queued* work (`mediaEffects.ts:153,206`). `MediaContext` has no pause signal (`ports/media.ts:11-15`), so an adapter cannot pause a playing video or voice when Settings opens or the tab hides.
   - Counterexample: video starts at 0 and Settings is open from active 60 to 100. The video keeps playing on media time. A sheet cue at `atMs` 200 (active clock) then fires about 40 ms of video time late relative to the picture.
   - On a hidden tab, audio-playing tabs are exempt from throttling (MDN Page Visibility, R09-S02), so voice keeps going while the reading controller is paused.
   - DR-eh-media-04 assigns one clock per cue but never says who pauses media-time owners.
   - Fix (PROPOSAL, needs Core because it changes a port): add `isPaused()` and `onPause` to `MediaContext`, or document that an adapter must pause on a dispatcher call. Make the improved adapter pause and resume. Do not count an `AbortError` from the adapter's own `pause()` as cancellation if the owner is still live.
2. **Should-fix: the ledger and checker do not model pause or clock domain.** `paused.csv` passes. Add `pausedFrom`/`pausedTo` rows (or a `clock` column) and an L-rule: "no write by an active-clock cue while paused". Also state which clock `startedMs`/`appliedMs` use. The example mixes active ms with the t=150 media frame.
3. **Should-fix (shared with eh-runtime): Auto ignores voice length.** `deadline()` calls `autoAdvanceAt(line.reveal, 0, …)` (`readingController.ts:114`), so the voice term in §9 (`system-design.md:412`) is always 0. With a real voice longer than the reading estimate, Auto advances, `retire` aborts the voice mid-line, and the dispatcher handles it correctly as "cancelled". This is a product bug, not a media bug.
   - Neither skill owns feeding voice duration to the controller.
   - Proposed split: eh-media states that the adapter reports the duration; eh-runtime owns the deadline. I will add the matching row on my side.
4. **Should-fix: the boundary wording.** SKILL.md:17 sends "pause/resume of the reading clock" to eh-runtime, which is right. But it should also name the three consumed functions (`activeNow`, `isPaused`, `subscribePause`, wired at `createSession.ts:57-62`) and their semantics:
   - `isPaused` includes `disconnected` and every overlay, including WIP `psyche`.
   - `activeNow` freezes while paused.
   - Media must never call `reading.advance` or dispatch.
   - These match my anchors. Without them, a reader may use `performance.now()` for sheet cues.
5. **Note:** say in the cue sheet starter that a `null` durable slot keeps the previous asset in the same epoch and clears it after Load. This is already in cue-lifetime.md:65-66 but not in the starter.
6. **Note:** the improved adapter never removes its abort listener after the video ends naturally. That is harmless (`once`, owner aborted on the next step), but worth a comment.
7. **Note:** the worked example cites R10-S04 for `AbortError` on a new load. That fits, but for the rVFC claims (S05) the skill should check that rVFC exists on WebKit for iPhone 13 before calling it the primary in-video clock. `timeupdate` is the fallback, and its 15–250 ms rate is the counterposition R10 already gives.

## Summary
The ownership model and the hard example survive adversarial tracing and checker mutation. One blocking gap remains: media that is already playing is not tied to the reading pause.
