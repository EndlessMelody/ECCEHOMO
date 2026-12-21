# Review rubric · eh-game-theory decision models

Each item is PASS or FAIL. One FAIL in sections F, P or R blocks the model; S and D failures need a written reason.

## F · Frame
| # | Check | PASS when | FAIL when |
|---|---|---|---|
| F1 | Frame before vocabulary | players, other agents, observations, information sets, actions, beliefs, preferences, horizon, uncertainty all filled before any "dominant/equilibrium/Nash" word | any such word appears earlier, or a cell is blank/TBD |
| F2 | Classification | single-agent / in-fiction / genuine game chosen with a code or design anchor | equilibrium used while only one agent chooses |
| F3 | Canon label | PROTOTYPE on every working-script name; nothing promoted to CANON | Eliora, brass-key or stats treated as story fact |
| F4 | Anchors | every repository claim has `path:line`, re-checked on the current tree | stale or missing line refs |

## P · Plans, information and preferences
| # | Check | PASS | FAIL |
|---|---|---|---|
| P1 | Outcomes computed | from `derivePsyche` (command shown) or hand calculation with a stated reason | numbers copied from an older example |
| P2 | Fallbacks | every `requires`/`fallback` resolution recorded per history | fallback ignored |
| P3 | Information sets | first-run vs replay knowledge per node; unawareness separate from uncertainty | only one viewpoint |
| P4 | Ordinal profiles | at least loyal, truth seeker, replay optimizer; ordering stated; any sum or weight labelled heuristic | silent stat total; cardinal weights without evidence |
| P5 | Assumptions labelled | each profile assumption INTERPRETATION / PROPOSAL / UNKNOWN | unlabeled |

## A · Audit
| # | Check | PASS | FAIL |
|---|---|---|---|
| A1 | Terms exact | "optimal plan" for single-profile best; "weak/strict dominance" only across stated columns | "dominant strategy" for a one-player optimum |
| A2 | Three flags reported | universal best, never chosen, cross-profile dominated | any missing |
| A3 | Script run | exit code and findings quoted; matches the table | not run, or mismatch |

## R · Replay
| # | Check | PASS | FAIL |
|---|---|---|---|
| R1 | Facilities listed | Quick Load, rollback, Replay, restore/import each assessed | missing |
| R2 | Determinism | chance checked (engine rules, content) | assumed |
| R3 | Duplication | invariant named with test (`src/app/psyche.test.ts:84`) or a new test proposed | "should be fine" |
| R4 | DESIGN vs FACT | features not yet built (checkpoints) labelled DESIGN | treated as shipped |

## S · Sensitivity
| # | Check | PASS | FAIL |
|---|---|---|---|
| S1 | At least three one-at-a-time changes, including a missing archetype and the stat clamp | yes, with before/after and "flips?" | fewer or no verdicts |
| S2 | Strength of conclusion stated (robust / holds in k of n variants) | yes | absolute claims |

## D · Decisions
| # | Check | PASS | FAIL |
|---|---|---|---|
| D1 | Each fix a PROPOSAL decision record with alternative, cost, verification, revisit | yes | prose only |
| D2 | Fix changes trade-offs, not information hiding | yes | proposes hiding effects |
| D3 | Content changes handed to eh-psyche / eh-story; no edits to content, saves, graph | yes | skill edited game content |
| D4 | Avoid-case considered (expressive or intentional-sacrifice choice) | stated | ignored |
