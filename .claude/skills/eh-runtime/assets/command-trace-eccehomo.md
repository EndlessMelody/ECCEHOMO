# Command trace · Auto running → open Settings → close → choice appears

Filled example for the ECCEHOMO runtime tests: Auto must stop at a choice; ADVANCE while revealing completes text before progression; stale stamps are rejected. **Derived** from code reading and the existing assertions in `src/app/readingController.test.ts:167-212` (label INTERPRETATION where a row is not directly asserted by an existing test). It uses two abstract dialogue nodes and one choice node, not specific mock node ids, so it does not depend on mock text lengths.

## Conditions
| Field | Value |
|---|---|
| Branch @ commit | `feat/p-005-living-cathedral` @ `7169d9c` + WIP `createSession.ts`, `readingController.ts`, `contracts/view.ts` |
| Fixture | nodes `L1`, `L2` = `timedLine` text (16 tokens, 80 graphemes); `Q` = choice with options `a`, `b` |
| Environment | vitest, injected `testEnvironment()` with `createFakeClock(0)` |
| Settings | defaults: speed 33 → 40 g/s, autoDelay 50 → ×1, `autoAfterChoice=false`, `stopSkipAtChoices=true` |
| Derived timing | reveal 2000 ms; reading 6000 ms; Auto deadline = entry + 6000 + 350 |
| Scope | Reading-controller timers only. "Pending timers" counts Auto/Skip/frame timers, not media sheet cues; those are cancelled by `retire` in `mediaEffects.ts:102-107`. Media is out of scope here; see eh-media `assets/cue-lifetime.md` (Load row: epoch+1, durables rebuilt, voice not replayed). |

## Trace
| # | active | wall | source | input / callback | stamp carried | current stamp | gate | verdict | RunState after | auto / skip / pause | reveal | pending timers | effects | row |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 0 | player | START | — | — | reducer | accepted | playing·1·0·L1 | off / off / – | R | – | NODE_ENTERED L1 | L1 START |
| 2 | 0 | 0 | player | toggleAuto | — | r·1·0·L1 | controller | accepted | = | **on** / off / – | R | T1 due 6350 (tok 1) | – | 8 |
| 3 | 2000 | 2000 | player | open Settings → `setOverlay('settings',true)` | — | r·1·0·L1 | controller | pause | = | on / off / {settings} | complete at 2000 → W | T1 cancelled, tok→2 | – | 18 |
| 4 | 2000 | 62000 | browser | T1 callback already queued | r·1·0·L1 | r·1·0·L1 | token check | **ignored** (tok 1≠2, paused) | = | = | W | – | – | 17 |
| 5 | 2000 | 62000 | player | close Settings | — | r·1·0·L1 | controller | resume | = | on / off / – | W | T2 due wall 66350 = active 6350 | – | 19 |
| 6 | 6350 | 66350 | Auto | T2 fires → `requestAutoAdvance(r·1·0·L1)` → READ_ADVANCE | r·1·0·L1 | r·1·0·L1 | `advance()` → complete → true; reducer | accepted | playing·1·**1**·L2 | on / off / – | R (L2) | T3 due 12700 | NODE_ENTERED L2; L1 marked read | 16 → 2 |
| 7 | 6500 | 66500 | player | click → READ_ADVANCE | r·1·1·L2 | r·1·1·L2 | `advance()` → incomplete → `finishReveal`, false | accepted as reveal-complete, **no reducer call** | playing·1·1·L2 | on / off / – | **W** | T3 cancelled; T4 due 12700 (reading dominates) | – | 1 |
| 8 | 6500 | 66500 | player (late handler) | READ_ADVANCE | r·1·**0**·L1 | r·1·1·L2 | `sameStamp` false | **ignored silently** (raw ADVANCE would give `REJECTED stale`) | = | = | W | T4 | – | 3 |
| 9 | 12700 | 72700 | Auto | T4 fires → READ_ADVANCE | r·1·1·L2 | r·1·1·L2 | controller + reducer | accepted | playing·1·**2**·Q | **off** (autoAfterChoice=false) / off / – | C | **none** (no line) | NODE_ENTERED Q; L2 marked read | 16 → 2 → 21 |
| 10 | 12700 | 72700 | browser | any leftover T4/T3 callback | r·1·1·L2 | r·1·2·Q | token/stamp | ignored | = | = | C | none | – | 17 |
| 11 | 27700 | 87700 | — | 15 s pass | — | r·1·2·Q | — | nothing happens | playing·1·2·Q | off / off / – | C | none | – | invariant |
| 12 | 27700 | 87700 | player | press Auto (HUD) | — | r·1·2·Q | `toggleAuto` needs line | ignored | = | off | C | none | – | 10 |
| 13 | 27700 | 87700 | player | open Settings, click option `a` through overlay | r·1·2·Q | r·1·2·Q | session `isPaused()` | **ignored** (also UI is `inert`, GameShell :407) | = | off / off / {settings} | C | none | – | 7 |
| 14 | 27700 | 90000 | player | close Settings, CHOOSE `a` | r·1·2·Q | r·1·2·Q | reducer | accepted | playing·1·3·(Q.a.next) | off / off / – | R | none (Auto off) | NODE_ENTERED; decision {seq 2, Q, a} | 6 |

Note on row 3: at active 2000 the 80-grapheme line is exactly complete (2000 ms at 40 g/s), so the display is W from that instant; the frame publisher only updates when a frame runs.

## Expected vs observed
| Invariant | Expected | Observed (2026-12-18) | Label |
|---|---|---|---|
| Auto stops at choice | rows 9-12, no advance from Q | asserted at `readingController.test.ts:207-211` (controller level) | FACT |
| Remaining time after Settings | 4350 active ms after close | asserted at test :184-189 | FACT |
| ADVANCE during reveal | row 7, seq unchanged | asserted at test :136-148 (session) and :214-231 (deadline rebase) | FACT |
| Stale stamp | row 8 silent; reducer `REJECTED stale` | reducer: `reduce.test.ts:56`; controller: test :65-77 | FACT |
| Settings + choice in one run | rows 1-14 together | no single existing test | INTERPRETATION → add Skeleton A |
| CHOOSE behind overlay | row 13 ignored | code `createSession.ts:197`; no unit test found | FACT (code) / test gap |

## Test that pins it
- Proposed: Skeleton A in `references/fake-clock-tests.md`, file `src/app/readingController.test.ts`, describe `eh-runtime · Auto, overlay, choice`.
- Command: `npx vitest run src/app/readingController.test.ts`.
- Actual output: not run (skeleton not added to `src/`; this skill is read-only).

## Decision
None for the bug-free path. Row 13 test gap and the raw `ADVANCE` hazard are PROPOSALS in `references/rationale.md` (DR-eh-runtime-03).
