---
name: eh-runtime
description: >-
  Diagnose or change ECCEHOMO narrative runtime timing, meaning the reducer command pipeline, Stamp checks (runId, epoch, seq, nodeId), reading modes manual / Auto / Skip, typewriter reveal, overlays and hidden tabs pausing Auto, rapid or stale input, replay and restore idempotency. Use when Auto keeps running after a panel closes, a click skips a half-revealed line, an old click moves the story after Load, Skip passes an unread line, or a fake-clock test is needed. Produces a transition matrix, a command trace and fake-clock vitest cases. Not for writing choice scenes (eh-story), button styling (eh-vn-ui), grapheme or screen-reader reveal (eh-a11y-i18n), media cue cancellation (eh-media) or save schema (eh-persistence). Tieng Viet, sửa lỗi Auto nhảy qua lựa chọn, auto van chay sau khi dong cai dat, chữ chạy bị bỏ qua khi bấm nhanh.
---

# eh-runtime · narrative engine and timing

Advisory procedure. It never grants write permission; `CLAUDE.md`, `.claude/settings.json` and the branch guard still apply. Labels follow [decision-record](../../../docs/skills/shared/decision-record.md).

## When to use
- A bug or change in *when* the story moves: Auto, Skip (toggled or held), manual advance, reveal completion, choice arrival, overlay pause/resume, tab hide/show, Load/Restore, Return to title.
- Review of a diff touching `src/engine/reduce.ts`, `src/contracts/runtime.ts`, `src/app/createSession.ts` (dispatch, `handleIntent`, `send`), `src/app/readingController.ts`, `src/app/readingTiming.ts`, `src/adapters/browserClock.ts`, or keyboard/pointer paths in `src/ui/GameShell.tsx` that dispatch intents.
- Writing deterministic timing tests with `createFakeClock` and an injected scheduler.

## Do not use
- Writing or restructuring a choice scene, dialogue or branch content → `eh-story` / `eh-continuity`.
- Visual state of the Auto/Skip buttons, HUD layout, icon captions → `eh-vn-ui`.
- Vietnamese grapheme splitting, live-region announcements, reduced-motion UX copy → `eh-a11y-i18n`.
- Voice/BGM/video cue timing and stale media callbacks → `eh-media` (share the epoch rule, see Related skills).
- `SaveV1` shape, slots, revisions, migrations → `eh-persistence`.
- Psyche stat/item rules (PROTOTYPE content) → `eh-psyche`; only its overlay pause belongs here.

## Prerequisite checks
1. `git status --short` and label every file you rely on FACT (committed) or WIP (modified/untracked). On 2026-12-18 `createSession.ts`, `readingController.ts` and `contracts/view.ts` were WIP (Psyche overlay added).
2. Confirm versions in `package.json` before citing library behavior (xstate 5.33.5, vitest 5.1.2, React 19.3.1).
3. Run the runtime suite (see Verification for the exact command) and record the actual result (baseline 2026-12-21: 5 files, 43 tests passed). `src/app/readingController.test.ts` is mandatory: it holds "stops Auto at a choice" (`:194`), reveal-before-navigate (`:65`, `:136`) and pause/resume (`:80`, `:167`).
4. If the task changes engine rules, a contract, or adds a dependency (e.g. a timer library): STOP and draft a proposal for Core.

## Inputs and outputs
- **Inputs:** symptom or diff; mode (manual/auto/skip/skipHeld); display state (revealing/waiting/choosing/end); pause reasons; the stamp in the view and in the input; seed 42017 when using the mock.
- **Outputs:** (a) the relevant rows of the [transition matrix](references/transition-matrix.md); (b) a filled command trace from [the starter](assets/command-trace-starter.md) (see [filled example](assets/command-trace-eccehomo.md)); (c) one or more fake-clock tests following [fake-clock-tests](references/fake-clock-tests.md); (d) a decision record for any rule change.

## Procedure
1. **Find the single owner.** Every navigation goes intent → `dispatch` queue (`createSession.ts:180-193`) → `handleIntent` gates (`:195-197`) → `reduce` (`engine/reduce.ts:28`). If the change navigates anywhere else (a component calling `reduce`, a timer calling `send`), STOP: route it through `dispatch` instead.
2. **Classify the input** as one of: player READ_ADVANCE, player CHOOSE, Auto/Skip timer (also READ_ADVANCE via `requestAutoAdvance`), overlay/visibility change, settings change, session command (START, RETURN_TITLE, LOAD/RESTORE). Raw `ADVANCE` intent: see step 6.
3. **Check the stamp at both layers.** Controller: `sameStamp` in `advance()` and in timer callbacks (`readingController.ts:40-42,128,143,315`). Reducer: stale check (`reduce.ts:53-60`), RETURN_TITLE epoch (`:48`). RESTORE always bumps epoch (`:41`). A stale input dropped by the controller emits *no* `REJECTED` effect; say so in traces.
4. **Locate the row** in the transition matrix for (mode × display × input). Branches:
   - Revealing + READ_ADVANCE → must only `finishReveal` and rebase Auto; no reducer call.
   - Waiting + READ_ADVANCE (fresh, unpaused) → reducer `ADVANCE`, then `show(view,'advance')`.
   - Choosing → Auto/Skip never pick; Auto stays on only if `gameplay.autoAfterChoice` (default false, `contracts/settings.ts:109`).
   - Any paused reason → READ_ADVANCE and CHOOSE ignored; timers invalidated; active clock frozen.
   - Reset (START/RESTORE) → Auto off, Skip off, backlog cleared.
   If the observed behavior has no row, add one and mark it PROPOSAL.
5. **Check cancellation and resume.** Every scheduled callback must carry a generation token *and* the stamp (`readingController.ts:104-106,126-128,140-143`). Resume must schedule `deadline - activeNow`, never the full delay and never catch-up (`setPaused` → `reschedule`, `:161-173`). Hidden tab = pause reason `'hidden'` (`browserClock.ts:16-18`); held Skip is released on hide (`GameShell.tsx:111`).
6. **Raw `ADVANCE` intent hazard (FACT).** `toCommand` maps `ADVANCE` straight to the reducer (`createSession.ts:171`) without the reveal or pause gate that `READ_ADVANCE` gets (`:196`). UI code must dispatch `READ_ADVANCE` (it does, `GameShell.tsx:153,424`). If a diff adds a UI path using `ADVANCE`, flag it as a blocker.
7. **StrictMode / remount.** `connect()` returns a detach that pauses with `'disconnected'` and clears overlay reasons (`readingController.ts:196-210`); `GameShell.tsx:67` uses it as an effect cleanup. Any new subscription must mirror setup in cleanup ([why](references/rationale.md#dr-eh-runtime-04)).
8. **Write the trace** with active-ms and wall-ms columns, then **write the test** (step order: arrange env → show → act → elapse → assert advances/controls/timers). Prefer the injected scheduler over `vi.useFakeTimers` ([why](references/rationale.md#dr-eh-runtime-05)).
9. **Compare with design** (`docs/system-design.md` §8 input pipeline lines 399-406, §9 lines 408-415). Known divergences are listed in [worked-example](references/worked-example.md#contradictory-evidence); never silently "fix" code toward the doc. Ask Core when the divergence changes player-visible behavior.
10. STOP conditions: mock hash changes; a fix needs a new dependency; a change would persist XState snapshots or timers; the bug reproduces only on a real device you cannot test (report UNKNOWN with the conditions needed).

## Repository anchors
- `src/contracts/runtime.ts:4` `Stamp`; `:6-11` `Command`; `:34-38` `Effect` incl. `REJECTED{stale|guard|invalid}`.
- `src/engine/reduce.ts:28-75` `reduce`; `src/engine/replay.ts:11` `verifyRun`.
- `src/app/createSession.ts:65-81` XState machine holding only `{run,last}`; `:124-146` `send`; `:167-176` `toCommand`; `:180-218` `dispatch`/`handleIntent`.
- `src/app/readingController.ts:30` `SKIP_INTERVAL_MS = 60`; `:118-134` `scheduleSkip`; `:136-151` `scheduleAuto`; `:161-173` `setPaused`; `:212-237` `show`; `:278-300` toggles; `:314-321` `advance`.
- `src/app/readingTiming.ts:6` `AUTO_BUFFER_MS = 350`; `:12-30` `createActiveClock`; `:115-118` `finishReveal`; `:122-130` `autoAdvanceAt`.
- `src/app/testing/fakeClock.ts:4` `createFakeClock`; test env pattern `src/app/readingController.test.ts:18-62`.
- `src/adapters/browserClock.ts:4-26`; `src/ui/readingInput.ts:23-28` `followsChoice` (400 ms / 8 px double-click guard); `src/ui/input/bindings.ts:41-45` `ownsKeys`.

## Verification
- `npx vitest run src/engine src/app/readingTiming.test.ts src/app/readingController.test.ts src/app/session.test.ts src/app/playthrough.test.ts` → 5 files pass (43 tests on 2026-12-21; record the actual count). A run without `readingController.test.ts` does not verify "Auto stops at a choice" and must not be reported as passing this skill.
- Before commit (by whoever commits): `npm run verify` must pass; `npm run e2e` for input changes (`tests/e2e/reading-controls.spec.ts`).
- Review checks (see [rubric](references/review-rubric.md)): Auto stops at choice; READ_ADVANCE during reveal completes text without navigating; stale stamp yields no navigation; overlay close resumes remaining active time; hidden tab produces no catch-up; restore resets Auto/Skip.

## Rollback
Runtime changes are code-only: revert the commit on the feature branch (`git revert <sha>`), re-run `npx vitest run src/app src/engine`. Never "roll back" by editing saves or the mock graph. Read history in preferences is keyed by nodeId; if a change corrupted it, the store's `safeParse` drops it on next load (`src/app/readHistory.ts:9-10`).

## Related skills
`eh-media` (same epoch/stale-callback rule for cues; peer reviewer R10), `eh-vn-ui` (which control emits which intent), `eh-a11y-i18n` (grapheme reveal, reduced motion), `eh-persistence` (RESTORE input validity), `eh-verification` (e2e and regression), `eh-psyche` (PROTOTYPE overlay only).

## References
- [references/transition-matrix.md](references/transition-matrix.md) — open first for any behavior question.
- [references/fake-clock-tests.md](references/fake-clock-tests.md) — when writing or reviewing tests.
- [references/worked-example.md](references/worked-example.md) — Auto vs Settings vs choice; failure cases; contradictory evidence.
- [references/rationale.md](references/rationale.md) — decision records and the rejected statechart design.
- [references/review-rubric.md](references/review-rubric.md) — reviewer checklist.
- [references/sources.md](references/sources.md) — external sources R09-S01…S10.
- [assets/command-trace-starter.md](assets/command-trace-starter.md), [assets/command-trace-eccehomo.md](assets/command-trace-eccehomo.md).
