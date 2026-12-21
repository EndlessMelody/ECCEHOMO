---
name: eh-continuity
description: >-
  Check branch continuity in the ECCEHOMO visual novel - whether a line shared after two routes rejoin is true on every incoming route, who knows what (world truth vs character belief vs speaker vs player knowledge), item possession across held/left/spent states, prerequisites and reveal timing. Use when writing or reviewing a merge point, a callback to an earlier choice, a plot-hole or contradiction report, or a continuity ledger. Produces a continuity ledger (JSON + Markdown), a knowledge matrix and a branch counterexample, checked by scripts/check-ledger.mjs. Not for drafting prose or voice (use eh-story), not for stat or item rules themselves (use eh-psyche), not for save storage or IndexedDB transactions (use eh-persistence). Kiểm tra mâu thuẫn sau khi hai nhánh nhập lại, ai biết gì; kiem tra mau thuan khi nhanh nhap lai.
---

# eh-continuity · branch logic, joins, knowledge state

Advisory procedure. It never grants write permission and never makes anything CANON (no approved canon exists; see [project facts](../../../docs/skills/shared/project-facts.md)). The Psyche script (`Eliora`, `brass-key`) is PROTOTYPE.

## When to use
- A line, image or choice label sits at a **join** (a node with two or more predecessors) and mentions an item, a memory, a relationship or a fact that some route may not have established.
- A later scene calls back to an earlier choice ("as you promised…", "the key in her hand").
- Someone reports a plot hole, a contradiction, or "this line is wrong on my route".
- A new option adds `requires`/`fallback`, or changes an item state that later text depends on.
- You need to say what a character believes vs what is true vs what the player has seen.

## Do not use
- Writing or polishing the scene itself, beats, voice, subtext → **eh-story** (then come back here to check the join).
- Defining stat bounds, item transitions, restore invariants in code → **eh-psyche**.
- Command stamps, replay, CHOOSE guards in `reduce` → **eh-runtime**.
- Save slots, IndexedDB transactions, stale tabs, migrations → **eh-persistence**.
- Theological or philosophical meaning of a belief → **eh-theology** / **eh-existential**.
- A bare keyword ("key", "belief", "faith") with no branch or route in play.

## Prerequisite checks
1. Identify the graph you are checking: mock (`src/content/mock/graph.json`, seed 42017, 12 two-way choices, joins at `m{i+1}.0`, see `scripts/mock.mjs:26-32`) or real content (none committed yet). STOP if you cannot name the join node.
2. Read the effect rules for the choices on the incoming routes (today: `src/content/psyche.ts:61-75`, PROTOTYPE).
3. Confirm the canon status of every fact you will assert. If a fact is only implied by a working script, label it PROTOTYPE or UNKNOWN; never upgrade it.
4. Node ≥ 22 for `node --test` (repo uses Node 24 LTS).

## Inputs and outputs
- **In:** join node id; the routes that reach it (choice path per route); the events on each route with item/knowledge deltas; the candidate shared lines with what each asserts.
- **Out:** (1) a continuity ledger: `assets/continuity-ledger.starter.md` + `.json` per [ledger-format](references/ledger-format.md); (2) a knowledge matrix (in the same Markdown); (3) at least one branch counterexample (a ledger that must exit 1); (4) a verdict per line: PASS / FAIL (with route) / GUARD (with condition) / REWRITE (with alternate line).

## Procedure
1. **Enumerate incoming routes.** List every path class into the join. With the mock, each earlier binary choice doubles the classes; only choices whose effects touch an asserted fact need separate routes (collapse the rest). If more than ~16 relevant classes remain (proposed budget; calibrate on the first real chapter), STOP and split the chapter or ask the author to bottleneck state (see rationale DR-02).
2. **Trace each route.** For every event: prerequisites (`requires`), postconditions (`set`), witnesses, and reveal timing (when the player learns it). Use `fallback` outcomes when a requirement fails (`src/app/psyche.ts:27-32`).
3. **Separate four layers of knowledge** for each fact: world truth, character belief, speaker knowledge (who says the line), player knowledge (what was shown). Fill the knowledge matrix. A line may only state as fact what the *speaker* knows, and may only *rely on* what the *player* has seen.
4. **Test each shared line (must rule).** Its assertions must hold on **every** incoming route (intersection, like a "must" dataflow analysis). Decide:
   - holds on all → PASS;
   - holds on some → choose GUARD (condition on the state, one line per state) or REWRITE to assert only the common fact;
   - holds on none → delete or move it before the join.
5. **Check item transitions.** A spent/consumed item may not return; a left item may not be used. Put allowed transitions in the ledger `transitions` block.
6. **Run the checker.** `node .claude/skills/eh-continuity/scripts/check-ledger.mjs <ledger.json>`. Exit 1 → fix the line or guard, rerun. Exit 2 → fix the ledger format. WARN dead-line → the guard can never be true; remove the line or fix the guard.
7. **Write the counterexample.** Keep the rejected line in a separate ledger that must exit 1 so a regression is visible.
8. **Restore check (if items or memories are involved).** Confirm the state is *derived* from accepted decisions, not stored, so a load cannot duplicate or resurrect it (anchors below). If a new effect could set a consumed item back to its held state, STOP and route to eh-psyche: that needs a transition guard in code.
9. **Hand off.** Rewrites go to eh-story for voice; code guards go to eh-psyche/eh-runtime as a PROPOSAL; nothing here becomes canon without Core.

Fallbacks: no ledger possible (fact has no source) → mark the line UNKNOWN and ask the author one targeted question. Contradictory evidence → follow the [decision record](../../../docs/skills/shared/decision-record.md) ranking: committed code > Core-approved docs > design intent > guides.

## Repository anchors
- `src/contracts/graph.ts:54-58` `successors()`; `:65-103` `parseGraph` (missing next, reachability, path to end). It does **not** check content facts.
- `src/engine/reduce.ts:70-74` CHOOSE appends a `Decision`; `:34-44` RESTORE accepts only a run that `verifyRun` replays.
- `src/engine/replay.ts:11-33` `verifyRun` walks entry → `seq`, rebuilding decisions from the graph.
- `src/contracts/runtime.ts:16-21` `RestoreRun` carries decisions, no inventory; `src/app/persistence.ts:144` saves `flags: {}`.
- `src/app/psyche.ts:34-54` `derivePsyche` folds decisions; `:51` item state is last-write-wins per id; `:69` `count` is 0 or 1; `:27-32` `resolve` applies `requires`/`fallback`.
- `src/content/psyche.ts:43-75` PROTOTYPE items, memory and q0/q1 effects.
- `src/app/psyche.test.ts:84-105` save → spend → load gives exactly one held key (vitest).
- `scripts/mock.mjs:26-32` join topology; `docs/system-design.md` §9 (replay at choice), §10 (SaveV1, load validation), §11 (mock has no story).

## Verification
- `node --test .claude/skills/eh-continuity/scripts/check-ledger.test.mjs` → 8 pass, 0 fail.
- `node .claude/skills/eh-continuity/scripts/check-ledger.mjs .claude/skills/eh-continuity/assets/brass-key.ledger.json` → `OK`, exit 0.
- Same on `brass-key.counterexample.json` → 3 FAIL lines, exit 1.
- Review: apply [review-rubric](references/review-rubric.md); every FAIL has a route id and a fix.

## Rollback
The skill only writes ledgers and advice. To undo, delete the ledger files you added; no game code, graph, save or canon is changed. If a guard proposal was merged by Core and causes problems, revert that commit (Core's call).

## Related skills
eh-story (rewrite the line), eh-psyche (item/stat rules and restore invariants), eh-runtime (guards in `reduce`), eh-persistence (what a save carries), eh-verification (turn a ledger into a regression test).

## References
- [rationale.md](references/rationale.md) · why the must-rule, why a ledger, rejected designs. Open when someone disputes a verdict.
- [worked-example.md](references/worked-example.md) · brass-key end to end (PROTOTYPE), dry run, restore proof. Open first time you use the skill.
- [ledger-format.md](references/ledger-format.md) · JSON fields and key conventions. Open when writing a ledger.
- [review-rubric.md](references/review-rubric.md) · pass/fail checklist.
- [sources.md](references/sources.md) · annotated sources R02-S01…S08.
- Assets: `assets/continuity-ledger.starter.md`, `assets/continuity-ledger.example.md`, `assets/brass-key.ledger.json`, `assets/brass-key.counterexample.json`.
