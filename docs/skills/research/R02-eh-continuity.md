---
type: research
tags: [eccehomo, skills, research, R02]
---

# R02 · eh-continuity · return object

**Researcher:** R02 · **Skill:** `eh-continuity` · **Date:** 2026-12-18/19 · **Checkout:** `feat/p-005-living-cathedral` @ `7169d9c` + uncommitted tree · **Second-round peer:** R01 (eh-story).
Everything about Eliora, `brass-key`, the chapel and `fides/voluntas/memoria` is **PROTOTYPE** (uncommitted `src/content/psyche.ts`). No CANON exists.

## Scope
Branch logic at joins: what each route establishes (events, prerequisites, postconditions), who knows what (world truth / character belief and knowledge / speaker knowledge / player knowledge), item possession across states, reveal timing, and whether a line shared after a merge is true on every incoming route. Owns shared artifact **#2 Continuity ledger**, plus a knowledge matrix and a branch counterexample.

## Non-goals
Writing prose or voice (eh-story); stat/item rule design and code-level invariants (eh-psyche); reducer guards and replay mechanics (eh-runtime); save storage and transactions (eh-persistence); religious or philosophical meaning (eh-theology, eh-existential); promoting anything to canon.

## Existing overlaps
- **eh-psyche:** both touch `brass-key`. Split: eh-psyche owns the item's state machine and the restore invariant in code; eh-continuity owns whether *text* after a join may presuppose a state. Its description also claims "prove that save and reload cannot duplicate or resurrect an item"; my dry-run proof is a cross-check, not ownership.
- **eh-persistence:** its description lists "restore twice duplicates the key" as a cue. Routing collision to watch: if the cause is storage → persistence; if a line asserts possession → continuity.
- **eh-story:** rewrites flagged here go to eh-story for voice. **eh-game-theory:** "information set" overlaps with player knowledge; game-theory owns incentives, not facts.
- **Installed plugins:** `engineering:debug` only if a contradiction is a code defect (A1 taxonomy line 31). No plugin covers narrative continuity.

## Exact checked files and symbols
| File:line | Symbol / fact |
|---|---|
| `src/contracts/graph.ts:54-58` | `successors()` (line → next, choice → option.next) |
| `src/contracts/graph.ts:65-103` | `parseGraph`: missing next, reachability, path-to-end. No content-fact check. |
| `src/engine/reduce.ts:34-44` | RESTORE accepted only if `verifyRun` ok; new epoch |
| `src/engine/reduce.ts:70-74` | CHOOSE appends `{seq,nodeId,optionId}` |
| `src/engine/replay.ts:11-33` | `verifyRun` replays decisions from entry along the real graph |
| `src/contracts/runtime.ts:16-21` | `RestoreRun` = runId, nodeId, seq, decisions (no inventory) |
| `src/contracts/save.ts:31-38` | `SavedRun.flags` exists in schema |
| `src/app/persistence.ts:144` | saves `flags: {}` |
| `src/app/psyche.ts:27-32` | `resolve`: `requires` unmet → `fallback` |
| `src/app/psyche.ts:34-54` | `derivePsyche` folds decisions; `:51` item `Map.set` last-write-wins; `:69` `count` ∈ {0,1} |
| `src/app/createSession.ts:51-53, 106-117` | rules checked once, unknown rules dropped with `console.warn`; psyche derived from `state.decisions` |
| `src/content/psyche.ts:43-75` | PROTOTYPE brass-key notes (held/left/spent), chapel memory, q0/q1 effects incl. `requires`+`fallback` |
| `src/app/psyche.test.ts:84-105` | save → spend → load yields one held key (read, not run) |
| `scripts/mock.mjs:26-32, 41` | join topology `q_i → a_i/b_i (5 lines) → m_{i+1}.0`; acyclic per route |
| `docs/system-design.md` §9 (l.415), §10 (l.431-472), §11 (l.474-550) | replay at choice via checkpoints (DESIGN), SaveV1 + load validation, mock has no story |

## Sources
| ID | Source | Status | Use |
|---|---|---|---|
| R02-S01 | inkle, *Writing with Ink* (GitHub master) | checked | primary: gathers, conditional text/choices, knowledge chains |
| R02-S02 | inkle, ink product page | checked | publisher claim only |
| R02-S03 | Fabulich, "By the Numbers", Choice of Games 2011 | checked | branching cost; **counterposition** on specific callbacks |
| R02-S04 | Ashwell, "Standard Patterns in Choice-Based Games" 2015 | checked | branch-and-bottleneck needs state-tracking |
| R02-S05 | Short, "Beyond Branching" 2016 | checked | alternative (state-gated storylets), bookkeeping cost |
| R02-S06 | Wikipedia, "Data-flow analysis" | checked | union vs intersection at joins (secondary) |
| R02-S07 | Rochester CSC 255/455 "05-avail.pdf" | failed | PDF text not extractable |
| R02-S08 | EPFL CS-420 dataflow notes | failed | HTTP 404 |

Details: `.claude/skills/eh-continuity/references/sources.md`, `docs/skills/research/R02-sources.json`.

## Deliverables
- **Continuity ledger (artifact #2):** starter `assets/continuity-ledger.starter.md`; filled PROTOTYPE `assets/continuity-ledger.example.md` with every required column (event, route, prerequisites, actor knowledge before/after, inventory delta, witness, reveal timing, merge condition, contradiction severity). Machine form `assets/brass-key.ledger.json` (exit 0).
- **Knowledge matrix:** in the example ledger §3 and `references/worked-example.md` §5.
- **Branch counterexample:** `assets/brass-key.counterexample.json` (exit 1).
- **Script:** `scripts/check-ledger.mjs` + `scripts/check-ledger.test.mjs`.

## Dry run (master prompt §G), PROTOTYPE
1. **Two routes compared:** A (q0:a, key held) vs B (q0:b, key left) at `m1.0`. *Executed.*
2. **Impossible shared line caught:** unguarded "Eliora siết chiếc chìa khóa trong tay." → `FAIL … route B has "left"`, exit 1. *Executed.*
3. **Consumed key not duplicated by restore:** save carries only decisions (`runtime.ts:16-21`, `persistence.ts:144`); RESTORE accepts only a replayable path (`reduce.ts:34-44`, `replay.ts:11-33`); inventory is recomputed by `derivePsyche`, one Map entry per item id, `count` 0/1 (`psyche.ts:51,69`). Load after spending returns the pre-spend state with one key, not a copy. *Reasoned from code; code unchanged; vitest not run by me (`psyche.test.ts:84-105` covers it).*
4. **Alternate line:** guarded pair (held → "Eliora siết…", left → "Sau lưng Eliora, chiếc chìa khóa vẫn nằm trên bàn thờ.") or common-fact rewrite "Eliora vẫn nghĩ về chiếc chìa khóa trên bàn thờ." *Executed (ledger exit 0).* Voice to R01.

Test output (`node --test .claude/skills/eh-continuity/scripts/check-ledger.test.mjs`, Node 24.22.3): **tests 8, pass 8, fail 0** (duration ≈ 371 ms).

## Second plausible design (rejected for now)
Add `requires/sets/asserts` to graph nodes and run a must-analysis over the real graph inside `npm run verify`. Stronger (no hand-listed routes, intersection scales without enumerating 4,096 routes) but changes `src/contracts/graph.ts`, needs an ACCEPTed proposal, and would be designed around a PROTOTYPE script. Revisit when real content and a guard field exist (rationale DR-03).

## One unsupported assumption
That authors can declare a line's presuppositions (`asserts`) accurately by hand. Nothing checks the Vietnamese text against `asserts`; the rubric (R5) relies on a reviewer. UNKNOWN how often this misses in practice; measure on the first real chapter by seeding known contradictions.

## One hard edge case
**Resurrection, not duplication.** `derivePsyche` is last-write-wins with no transition check (`psyche.ts:51`). If real content adds a loop back to the altar or another effect `{item:'brass-key', state:'held'}` after `spent`, the key reappears silently (count still ≤1, so tests on count pass) while the spent note says the lock kept it (`psyche.ts:50`). The ledger `transitions` block catches it at authoring time; a code guard is a PROPOSAL for eh-psyche/Core.

## What would change the recommendation
- `LineNode` gains a condition/guard field → move checks into the graph (second design).
- Graph gains loops or repeated choices → routes must model iteration; `verifyRun` + derivation need transition guards.
- SaveV1 starts storing `flags` for items → derived-only guarantee breaks; re-run the restore proof with eh-persistence.
- Core adopts stat-gated callbacks (R02-S03) → fewer item-specific guards; ledger keys shift to stat thresholds.

## Unresolved decisions for Core
1. Should a continuity check (ledger or graph annotation) become part of `npm run verify` once real content exists?
2. Should `derivePsyche` reject item transitions not in an allowed table (e.g. spent → held)? (eh-psyche proposal.)
3. Author question: on the prayer routes, has Eliora tried the chapel door? Is "fits the chapel lock" known to her or only to the player?

## Confidence
| Claim cluster | Confidence |
|---|---|
| Repository anchors and restore reasoning | high (read code; not executed under vitest by me) |
| Checker behavior | high (8/8 tests run) |
| Must-rule as authoring policy | med (practitioner sources + CS analogy; no study of players) |
| Four-layer knowledge split | med (project choice, INTERPRETATION) |
| ~16 routes per join review budget | low (proposed budget, uncalibrated) |

## Negative triggers (must NOT route to eh-continuity)
1. Fix stale IndexedDB transactions → eh-persistence
2. Restyle the brass-key icon in the Psyche panel → eh-vn-ui
3. Đổi màu thanh Đức tin → eh-vn-ui
4. Viết lại giọng độc thoại của Eliora cho buồn hơn → eh-story
5. Change the voluntas delta of q0:a from 1 to 2 → eh-psyche
6. Ý nghĩa chìa khóa của Thánh Phêrô trong Kinh Thánh → eh-theology
7. Old click moves the story after Load → eh-runtime
8. sua loi xuong dong trong loi thu toi → eh-a11y-i18n

## Positive triggers (must route to eh-continuity)
1. Kiểm tra mâu thuẫn sau khi hai nhánh nhập lại
2. kiem tra mau thuan khi nhanh nhap lai o m1.0
3. Does this shared line after the merge still make sense if the player left the key?
4. Ai biết gì ở cảnh này: Eliora, người nói hay người chơi?
5. Build a continuity ledger for chapter 2's two routes
6. Plot hole report: on my route a later line says she still has the key
7. lap so su kien va ma tran hieu biet cho nut hop nhanh

## Files written
- `.claude/skills/eh-continuity/SKILL.md`
- `.claude/skills/eh-continuity/references/rationale.md`, `sources.md`, `worked-example.md`, `review-rubric.md`, `ledger-format.md`
- `.claude/skills/eh-continuity/assets/continuity-ledger.starter.md`, `continuity-ledger.example.md`, `brass-key.ledger.json`, `brass-key.counterexample.json`
- `.claude/skills/eh-continuity/scripts/check-ledger.mjs`, `check-ledger.test.mjs`
- `docs/skills/research/R02-eh-continuity.md`, `docs/skills/research/R02-sources.json`
