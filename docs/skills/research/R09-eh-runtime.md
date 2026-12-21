---
type: research-report
tags: [eccehomo, skills, research, runtime]
---

# R09 · eh-runtime · Narrative engine and timing

**ID:** R09 · **Skill:** `eh-runtime` · **Checkout:** `feat/p-005-living-cathedral` @ `7169d9c` + working tree, 2026-12-18 · **Peer (round 2):** R10 eh-media.

## Scope
Command pipeline intent → `dispatch` queue → session gates → `reduce`; stamps (runId/epoch/seq/nodeId); reducer transitions; reading modes manual/Auto/Skip(toggled, held); display states revealing/waiting/choosing/end; overlay and visibility pause on an active clock; typewriter reveal timing; rapid input; StrictMode remount; replay (`verifyRun`) and restore idempotency. Deliverables: transition matrix, command trace (starter + filled), fake-clock test skeletons.

## Non-goals
Choice-scene writing, UI styling, grapheme/screen-reader behavior, media cue lifetimes, SaveV1 storage, Psyche rules (PROTOTYPE). No source edits; skeleton tests are in references only.

## Existing overlaps
- eh-media (R10): same epoch/stale-callback rule; media uses `reading.activeNow/isPaused/subscribePause` (`createSession.ts:57-62`). Boundary: runtime owns *when the story moves*; media owns *what plays*.
- eh-vn-ui (R07): which control emits which intent; eh-a11y-i18n (R08): grapheme reveal content and reduced motion UX; eh-persistence (R12): RESTORE input; eh-verification (R15): e2e/regression packs; eh-psyche (R03): only the WIP `'psyche'` overlay pause.
- Installed plugin skills: `design-skills:interaction-design` (generic state machines), `engineering:testing-strategy`, `engineering:debug` — generic, no repo anchors.

## Files and symbols checked (FACT unless WIP)
- `src/contracts/runtime.ts:4-40` Stamp, Command, RestoreRun, RunState, Effect.
- `src/engine/reduce.ts:28-75` reduce; `src/engine/replay.ts:11-33` verifyRun.
- `src/app/createSession.ts` (WIP) `:65-81` machine, `:124-146` send, `:167-176` toCommand, `:180-218` dispatch/handleIntent.
- `src/app/readingController.ts` (WIP, only `'psyche'` overlay added) `:30` SKIP_INTERVAL_MS, `:102-151` schedulers, `:161-173` setPaused, `:196-210` connect, `:212-237` show, `:278-321` toggles/advance.
- `src/app/readingTiming.ts:6,12-30,107-130`; `src/app/settings.ts:55,57`; `src/contracts/settings.ts:103,109`; `src/app/readHistory.ts`.
- `src/app/testing/fakeClock.ts`, `src/adapters/browserClock.ts`, `src/app/locks.ts` (tab writer lock; not timing).
- `src/ui/readingInput.ts:23-28`, `src/ui/input/bindings.ts:41-45`, `src/ui/GameShell.tsx` (WIP) `:67,72-73,85,111-158,407,419-425`.
- Tests: `readingController.test.ts` (15 cases), `session.test.ts`, `playthrough.test.ts`, `reduce.test.ts`.
- `docs/system-design.md` §6 `:197-230`, §8 `:358-406`, §9 `:408-429`.
- Ran `npx vitest run src/engine src/app/readingTiming.test.ts` → **2 files, 24 tests passed** (vitest 5.1.2, 250 ms).

## Sources
| ID | Source | Status |
|---|---|---|
| R09-S01 | React `useEffect` reference | checked |
| R09-S02 | MDN Page Visibility API | checked |
| R09-S03 | MDN requestAnimationFrame | checked |
| R09-S04 | Stately XState v5 "Actors" (no version on page) | checked |
| R09-S05 | Vitest Timers guide v5.1.2 | checked |
| R09-S06 | Vitest `vi` API v5.1.2 | checked |
| R09-S07 | Node.js test runner (v26.15.1 docs) | checked |
| R09-S08 | ink "Writing with Ink" (comparison) | checked |
| R09-S09 | ink "Running Your Ink" (comparison) | checked |
| R09-S10 | Chrome 88 timer throttling (counterposition) | checked |
Primary/authoritative: S01, S04, S05-S07. Limitation/counterposition: S10 and the version gaps in S04/S07.

## Key findings
1. FACT · Single navigation owner with two stamp layers: controller `sameStamp` (silent drop) and reducer `REJECTED stale`.
2. FACT · Auto/Skip cannot pick options: choice view has no `line`, so no timer is armed. Defaults turn Auto off at choice (`autoAfterChoice=false`) and Skip off (`stopSkipAtChoices=true`).
3. FACT · READ_ADVANCE during reveal only completes the text and rebases the Auto deadline; a second press navigates.
4. FACT · Pause is a reason set on an active clock; resume schedules remaining time; no catch-up after hidden tabs.
5. FACT hazard · raw `ADVANCE` intent bypasses reveal and pause gates (`createSession.ts:171` vs `:196`); UI currently uses READ_ADVANCE only.
6. FACT test gap · CHOOSE dropped while paused (`:197`) has no unit test; no single test combines Auto + Settings + choice.

## Second plausible design
Move reading modes, overlays and delays into the XState statechart as §6/§8 describe. Rejected for now: parallel regions multiply states, `after` delays are wall-time while the rule is active-time, and the closure is well tested. Revisit if overlays nest or more consumers need mode transitions. Details: `.claude/skills/eh-runtime/references/rationale.md`.

## One unsupported assumption
`actor.send` followed by `getSnapshot()` reflects the step synchronously (`createSession.ts:127-128`). XState docs (S04) do not state it; only passing repo tests support it (OBSERVATION).

## One hard edge case
A cancelled Auto timeout that is already queued fires after a same-node restore (same nodeId and seq, new epoch). Guarded by token + full stamp (`readingController.ts:143`), tested at `readingController.test.ts:65,293`. Related open edge: an imperatively opened panel survives a `connect()` re-run that clears overlay reasons (INTERPRETATION; reachability UNKNOWN).

## What would change the recommendation
- Core accepts the §6 statechart design for modes → rewrite matrix around XState states.
- A background-audio or "Auto while hidden" feature → contradicts §8 step 6; new DR.
- xstate/vitest/React major upgrades → re-verify S01/S04-S06 claims.
- Real-device evidence (iOS Safari) of timer or visibility behavior differing from MDN.

## Unresolved decisions for Core
1. Skip rate: design ≤10 lines/s vs code 60 ms (~16.7/s). Change code or doc?
2. `autoAfterChoice` / `stopSkipAtChoices` opt-ins vs §8 "always stop" — confirm as intended.
3. Read-history key nodeId-only vs §9 `contentVersion/locale/nodeId/textHash`.
4. DR-eh-runtime-03: gate or remove raw `ADVANCE` from the UI-facing `Intent`.
5. Extract `testEnvironment()` to `src/app/testing/` (PROPOSAL).

## Confidence
| Claim cluster | Confidence |
|---|---|
| Reducer matrix (Layer 1) | high (code + tests) |
| Controller matrix rows 1-26 | high for tested rows; med for rows 12, 20, 25 (code reading only) |
| Filled trace numbers | med (derived arithmetic; individual segments asserted by existing tests) |
| Browser background behavior | med (MDN/Chrome summaries, not device-tested) |
| XState synchronous send | low-med (observation only) |
| Vitest fake-timer defaults for `performance` | low (docs silent) |

## Negative triggers (must NOT route to eh-runtime)
1. Draft a new choice scene for chapter two → eh-story.
2. Viết lời thoại cho lựa chọn ở nhà nguyện → eh-story.
3. Đổi màu nút Tự động trên HUD → eh-vn-ui.
4. Load lúc video chưa kết thúc làm voice cũ phát lại → eh-media.
5. Migrate save cu va xu ly ghi dong thoi hai tab → eh-persistence.
6. Dấu tiếng Việt vỡ khi chạy chữ → eh-a11y-i18n.
7. Reduce draw calls when Settings is open → eh-performance.

## Positive triggers (must route to eh-runtime)
1. Auto tiếp tục chạy khi đóng mở panel và làm nhảy choice.
2. auto van chay sau khi dong cai dat.
3. Clicking during the typewriter skips the whole line instead of completing it.
4. An old click after Quick Load moves the story forward.
5. Skip passes a line I have never read.
6. Tab ẩn rồi quay lại thì Auto nhảy nhiều dòng.
7. Write a fake-clock test that Auto stops at a choice.

## Files written
- `.claude/skills/eh-runtime/SKILL.md`
- `.claude/skills/eh-runtime/references/{transition-matrix,fake-clock-tests,rationale,worked-example,review-rubric,sources}.md`
- `.claude/skills/eh-runtime/assets/command-trace-starter.md`, `assets/command-trace-eccehomo.md`
- `docs/skills/research/R09-eh-runtime.md`, `docs/skills/research/R09-sources.json`
- No scripts (no deterministic check added real value beyond vitest).

## Revisions
### 2026-12-21 · revision round
- **R15 F1 (blocking) fixed.** The Verification command in `SKILL.md` (Prerequisite step 3 and Verification) left out `src/app/readingController.test.ts`, which holds "stops Auto at a choice" (`:194`). The new command is `npx vitest run src/engine src/app/readingTiming.test.ts src/app/readingController.test.ts src/app/session.test.ts src/app/playthrough.test.ts`. Rubric C5 now fails any run that leaves that file out.
- **Actual output (vitest 5.1.2):** `Test Files 5 passed (5)`, `Tests 43 passed (43)`, duration 2.38 s. This replaces the earlier baseline of 2 files and 24 tests, which did not cover the choice invariant.
- **R10 review of R09:** no blocking findings. Should-fixes applied:
  - Finding 1: DR-eh-runtime-03 now records the media consequence of a raw `ADVANCE` (voice aborted; next voice deferred to resume). Its verification now checks media owners as well.
  - Findings 2–3: the filled trace's Conditions now state that media is out of scope and that "pending timers" counts reading-controller timers only. Media cancellation goes through `retire`.
  - Findings 4–6 are notes; no change.
- **From my review of R10 (finding 3):** the Auto deadline passes voice duration 0 (`readingController.ts:114`), against §9. This is still an open item for Core and is not changed here.
- Files touched: `.claude/skills/eh-runtime/SKILL.md`, `references/review-rubric.md`, `references/rationale.md`, `assets/command-trace-eccehomo.md`, and this report.
