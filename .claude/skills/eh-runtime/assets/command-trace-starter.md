# Command trace · <bug or change title>

Fill one row per input, timer callback or state publication. Keep active and wall time separate: the active clock stops while any pause reason is held. Use labels FACT / OBSERVATION / INTERPRETATION / PROPOSAL / UNKNOWN from `docs/skills/shared/decision-record.md`.

## Conditions
| Field | Value |
|---|---|
| Branch @ commit (+ WIP files) | |
| Seed / graphHash | 42017 / `2f6126…7981` (or fixture name) |
| buildId | |
| Browser / viewport / device | (or "vitest, injected env") |
| Settings that matter | speed, autoDelay, autoAfterChoice, stopSkipAtChoices, reducedMotion |
| Read history state | which nodeIds are read |
| Reproduction command | |

## Trace
| # | active ms | wall ms | source | input / callback | stamp carried (runId·epoch·seq·nodeId) | current stamp | gate | verdict | RunState after (phase·epoch·seq·nodeId) | auto / skip / pause reasons | reveal | pending timers (due, token) | effects | matrix row |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | | | player / Auto timer / Skip timer / overlay / visibility / session | | | | controller `advance` / session `isPaused` / reducer | accepted / ignored / REJECTED(reason) | | | R / W / C / E | | | |

## Expected vs observed
| Invariant | Expected | Observed | Label |
|---|---|---|---|
| Auto stops at choice | no `requestAutoAdvance` while display C | | |
| ADVANCE during reveal | completes text, no seq change | | |
| Stale stamp | no navigation (controller silent, reducer `REJECTED stale`) | | |
| Resume after pause | remaining active time, no catch-up | | |
| Restore | Auto/Skip off, epoch+1, no replayed `NODE_ENTERED` | | |

## Test that pins it
- File / test name:
- Command: `npx vitest run <file>`
- Actual output (paste counts, not the whole log):

## Decision (if behavior changes)
Link a DR in the shared format, or "none: bug fix restoring documented behavior".
