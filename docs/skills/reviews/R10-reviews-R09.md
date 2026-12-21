---
type: peer-review
tags: [eccehomo, skills, review]
---

# R10 (eh-media) reviews R09 (eh-runtime)

Reviewed 2026-12-20: `.claude/skills/eh-runtime/assets/command-trace-eccehomo.md` (14 rows), `references/rationale.md` DR-eh-runtime-03, against `src/app/createSession.ts:57-62,76,124-146,167-218`, `src/app/mediaEffects.ts`, `src/engine/reduce.ts:8-10`, and R10 `assets/cue-lifetime.md`. R09's folder was not edited. Severity: **blocking**, **should-fix**, **note**.

## Exact check I ran
A scratch vitest (outside the repo, `scratchpad/r10review/trace-media.test.ts`, run with `npx vitest run --config <scratch>/vitest.config.mjs`) drove `createSession` with recording media ports through the trace's shape. The graph: L1(bg nave, voice v1) → L2(nave, v2) → choice Q → L3(bg null, v3) → L4(null, v4). The run covered START, a mid-reveal READ_ADVANCE, a stale READ_ADVANCE, arrival at the choice, CHOOSE behind Settings, CHOOSE after close, a raw `ADVANCE` mid-reveal behind Settings, then QUICK_SAVE and QUICK_LOAD. Result: **1 passed**. Logged:
`{"rawMoved":"L4","startedWhilePaused":[],"v3AfterRaw":false,"startedAfterResume":["v4@e1s4"],"naveCurrent":false,"state":{"epoch":2,"seq":4,"nodeId":"L4"}}`

## Media effects per trace row (agree or not)
| Trace row | Expected media effect (code) | Observed | Verdict |
|---|---|---|---|
| 1 START | retire (title→playing), enter L1: bg + voice dispatched | `nave@e1s0`, `v1@e1s0` | agree |
| 7 mid-reveal click | no reducer call, so no retire; v1 owner stays live | seq 0, `v1` current | agree |
| 8 stale click | `reject` returns `next: state` (`reduce.ts:8-10`) so `step.next === context.run`: no retire | state unchanged | agree |
| 6/9 advance L1→L2→Q | transient (voice) owner aborted each step; durable nave kept (same asset, same epoch); `enter(Q)` returns at `node.kind !== 'line'` (`mediaEffects.ts:185`) | v1, v2 not current; nave current; no new starts at Q | agree |
| 13 CHOOSE behind overlay | dropped at `createSession.ts:197` before `send`: no retire | nave current, state Q | agree |
| 14 CHOOSE a → L3 (null bg) | same epoch, null durable slot kept | nave current, `v3@e1s3` | agree |

The trace has **no Load row and no media column**, so there is no direct conflict with my cue lifetime diagram. Its "effects" column lists only reducer effects.

## Findings
1. **Should-fix · the raw `ADVANCE` hazard is confirmed, and its media consequence is missing from DR-eh-runtime-03.** Counterexample (above): with Settings open and L3 half revealed, `dispatch({type:'ADVANCE'})` moved the run to L4 (`createSession.ts:171` → `send`, which skips `reading.advance` and the pause check at `:196-197`). On the media side, `retire` aborted v3 immediately (`v3AfterRaw:false`). v4 was *not* started while paused, because the dispatcher's `wake` checks `timing.isPaused()` (`mediaEffects.ts:153`); it started on resume (`startedAfterResume:["v4@e1s4"]`). The player hears L4's voice for a line they never saw L3 finish, while the text pane jumped behind an overlay. Add this to DR-03's "Cost / failure" and to its verification ("dispatch ADVANCE during reveal and while paused → state and media owners unchanged"). The recommendation (gate or remove `ADVANCE` from the UI intent union) stands.
2. **Should-fix · the trace claims to cover the media boundary but does not.** The brief and this review expected retire/enter on Load and on choice. Either add a `media` column (retire? / enter? / owners live) plus one QUICK_LOAD row (epoch 1→2, durables rebuilt, voice not replayed, `mediaSession.test.ts:18`), or state "media out of scope; see eh-media `assets/cue-lifetime.md`" in Conditions.
3. **Should-fix · row 9 "pending timers: none (no line)" is true for reading timers only.** Media sheet cues of the previous line are cancelled by `retire` (`mediaEffects.ts:102-107`), not by the reading controller. Say which subsystem's timers the column counts; otherwise a reader may assume the controller cancels media deadlines.
4. **Note · a cross-skill gap surfaced by the same run (owned by R10, not R09).** After QUICK_LOAD at L4 (bg null), the nave background carried through null lines was released and **not rebuilt** (`naveCurrent:false`, no restore start), because restore rebuilds durables only from the loaded node's own slots (`mediaEffects.ts:186-193`). I record it in R10's revisions. R09 needs no change.
5. **Note · row 13 cites `GameShell :407` for `inert`.** Not verified here (UI file is WIP); the session-level drop at `:197` is what my test exercised.
6. **Note · row 8 says raw ADVANCE "would give REJECTED stale".** Confirmed by code reading (`reduce.ts:8-10,55`): stale is rejected and media is untouched, because `next` is the same object.

## Summary
Every media effect implied by rows 1, 6–9, 13 and 14 matches `mediaEffects.ts` and my lifetime diagram. Nothing is blocking. The raw ADVANCE finding is real; its media side effect (voice aborted, next voice deferred until resume) should be written into DR-03.
