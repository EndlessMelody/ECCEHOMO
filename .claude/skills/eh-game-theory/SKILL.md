---
name: eh-game-theory
description: >-
  Audit ECCEHOMO choices as decision models. Use when someone asks whether one option is dominant or always best, whether a branch rewards save-scumming or replay optimization, how a loyal player, a truth seeker and a replay optimizer would rank the options, or whether equilibrium or game-theory language applies to a betrayal branch. Cues include dominant strategy, weakly dominated, information set, preference profile, opportunity cost, replay exploit, quick load abuse, chien luoc thong tri, chiến lược thống trị, lựa chọn có ý nghĩa. Produces a decision model with information sets, ordinal preference profiles, a dominance audit and a sensitivity test. Not for stat or inventory bookkeeping (use eh-psyche), route merges and canon contradictions (eh-continuity), or styling choice buttons (eh-vn-ui). Kiểm tra lựa chọn có bị một phương án thống trị hay bị khai thác khi chơi lại không.
---

# eh-game-theory · decision models, dominance audits, replay exploits

All Psyche names (`Eliora`, `brass-key`, `fides/voluntas/memoria`, `q0`, `q1`) are **PROTOTYPE**, never canon ([project facts](../../../docs/skills/shared/project-facts.md)). Labels follow the [shared decision record](../../../docs/skills/shared/decision-record.md).

## When to use
- A writer or designer asks "is option X always best?", "is there a dominant strategy on this branch?", "does anyone ever pick Y?".
- A choice, item requirement (`requires`/`fallback`) or stat effect changes and you must check it still offers a real trade-off.
- Someone worries that Quick Load, rollback or Replay lets players "farm" an outcome.
- Someone wants equilibrium, Nash, or "game theory" vocabulary applied to the story; first decide whether it applies at all.

## Do not use
- Changing stat values, item states or the Psyche transition table itself: **eh-psyche** (R03) owns them; this skill consumes them.
- Branch merges, who-knows-what continuity, impossible shared lines: **eh-continuity**.
- Whether a scene is dramatically good or what the character would feel: **eh-story**; faith or freedom arguments: **eh-theology** / **eh-existential**.
- Button layout, focus, hint text styling: **eh-vn-ui**. Save/restore mechanics and checkpoint storage: **eh-persistence**, **eh-runtime**.
- Anything that needs real playtest data. Models predict nothing about actual players; say UNKNOWN and route to playtesting.

## Prerequisite checks
1. Read `src/content/psyche.ts` and `src/app/psyche.ts` (current rules, `resolve` fallback, clamp). If they changed since the worked example, recompute outcomes; never reuse old numbers.
2. Confirm each node you model is a `ChoiceNode` in the graph (`src/contracts/graph.ts:31-37`) and reached on every route you claim (walk the mock with `node`, read-only).
3. Confirm the canon status. If the request treats PROTOTYPE text as story fact, STOP and label it.
4. Check whether any non-player agent actually *responds to a prediction of the player's choice*. In the current code none does: the graph has only player options and the engine is deterministic (no `Math.random`, `CLAUDE.md` engine rules). If none does, equilibrium analysis does not apply (step 3 of Procedure).

## Inputs and outputs
- **Inputs:** choice node ids and option ids; the Psyche effects per option (from eh-psyche); what the player sees before choosing (`offers`, labels); replay facilities in force (`docs/system-design.md` §8 lines 367-371, §9 line 415).
- **Outputs:** a filled decision model (copy [assets/decision-model.starter.md](assets/decision-model.starter.md); example [assets/decision-model.brass-key.md](assets/decision-model.brass-key.md)) containing: model frame, information sets, plans and outcomes, three preference profiles, dominance audit, replay-exploit table, sensitivity test, decision records. Optional JSON for the script.

## Procedure
1. **Frame before vocabulary.** Write down, in this order: players, observations, information sets, actions (options per node), beliefs, ordinal preferences, horizon, uncertainty. No "equilibrium", "dominant" or "Nash" before this block exists.
2. **Classify the situation.**
   - Only the player chooses, NPC behavior is authored → *single-agent sequential decision problem* (SEP Game Theory §1 calls this parametric choice). Go to 4.
   - An in-fiction character's behavior is to be *justified as a best response* to another character → an **in-fiction model** for plausibility (narrative utility), not a model of the player. Go to 3.
   - A real second human or adaptive system reacts to predicted player choices (none exists today) → genuine game. STOP and ask Core; a proposal is required before such a system exists.
3. **In-fiction model (optional).** Treat characters as players only to test whether the authored policy is plausible given stated motives. Report it as INTERPRETATION; the result never changes the player's decision model and never becomes CANON.
4. **Enumerate plans.** A plan is a full sequence of the player's options across the modelled nodes. Compute each outcome by running the real `derivePsyche` (see Verification) rather than by hand. Record `requires`/`fallback` resolutions.
5. **Information sets.** For each node, state what the first-time player knows (label, `offers` text, Psyche panel) and what a replaying player knows. Note *unawareness* (the player does not know a later node exists) separately from uncertainty.
6. **Preference profiles.** Rank plans ordinally for the loyal player, truth seeker and replay optimizer (definitions in [references/worked-example.md](references/worked-example.md)). Use lexicographic attributes or explicit tiers; never add or average stats unless you label it a player heuristic. Do not make a stat (Fides, Voluntas) a base-set payoff: stats are not moral scores (eh-psyche DR-05). Test stat-reading profiles only as a symmetric pair of variants, with motive-neutral names.
7. **Dominance audit.**
   - Per profile: find the optimal plan(s) by backward induction on the one-player tree. Call it "optimal plan", not "dominant strategy".
   - Across profiles: plan A *weakly dominates* B if every profile ranks A at least as high and one ranks it higher (strict if all strictly). Profiles play the role of states the designer cannot observe.
   - Flag: a plan best for every profile (an "obviously better" option), a plan best for none, and a cross-profile dominated plan.
   - Run `node .claude/skills/eh-game-theory/scripts/dominance-audit.mjs <model.json>`.
8. **Replay exploits.** For each replay facility list: what information it gives, whether the mechanics are deterministic (re-rolls impossible), whether any state can be duplicated through restore, and whether hidden effects become free information on the second run. Determinism holds per rules build only: psyche rules are not in `contentVersion` (`src/app/createSession.ts:152`), so add a row for saves loaded after a rules edit (eh-psyche DR-03).
9. **Sensitivity test.** Change one assumption at a time (profile order, a missing archetype, a clamp at `max`, a hidden attribute) and record which findings flip. A finding that flips under a plausible change is a *question for the author*, not a defect.
10. **Decide.** Each fix goes into a decision record labeled PROPOSAL. First ask the author whether the flagged option is meant to be futile or costly (a dominated option can be the point). Never fix by hiding information (Choice of Games Rule 3). If a payoff is added, re-run the audit: a reward often just moves the dominance onto another option.
    - If the fix needs new content or stat changes → hand to eh-psyche / eh-story with the record. STOP here; do not edit content yourself unless asked.
    - If evidence conflicts (code vs design doc vs source) → apply the ranking in the shared decision record; ask Core one targeted question if the outcome changes.

## Repository anchors
- `src/content/psyche.ts:61-75` `psycheRules.decisions` for `q0`, `q1` (PROTOTYPE); `requires`/`fallback` at lines 69-71.
- `src/app/psyche.ts:27-32` `resolve` (fallback when item not held); `:48` clamp to `[0, max]`; `:58-63` `offers` (labels the player sees).
- `src/ui/ReadingChoice.tsx:10-11,40` offers rendered under each option (labels only, no deltas).
- `src/contracts/graph.ts:25-37` `ChoiceOption`, `ChoiceNode` (options only; no NPC or chance nodes).
- `src/engine/reduce.ts:69-74` CHOOSE guard and decision append; `src/engine/replay.ts` `verifyRun`.
- `src/app/psyche.test.ts:84` "save → use key → restore gives back exactly one key".
- `docs/system-design.md:367-371` Choice/Quick menu/Log/Replay; `:415` checkpoint before CHOOSE.

## Verification
- `node --test .claude/skills/eh-game-theory/scripts/dominance-audit.test.mjs` → 11 pass, 0 fail.
- `node .claude/skills/eh-game-theory/scripts/dominance-audit.mjs .claude/skills/eh-game-theory/scripts/fixtures/brass-key.json` → exit 1 with `FINDING DOMINATED: ab` in the base block (expected horizon artefact; a review finding, not a defect).
- Outcome check: a scratch `.mts` importing `src/app/psyche.ts` and `src/content/psyche.ts` (Node 24 strips types) must print the four outcomes listed in the example asset. Keep the scratch file outside the repo.
- Review: apply [references/review-rubric.md](references/review-rubric.md); every item must pass.

## Rollback
This skill writes analysis only. To roll back, delete or revert the decision-model document you produced. It never edits game content, saves, the graph or tests; if you find such an edit in your diff, revert it with `git restore <path>` on your `feat/*` branch.

## Related skills
eh-psyche (R03, supplies transition tables; second-round peer), eh-continuity (route facts), eh-story (author intent), eh-runtime / eh-persistence (checkpoint and restore behaviour), eh-verification (turning a finding into a test).

## References
- [references/rationale.md](references/rationale.md): decision records, rejected second design. Open when someone challenges the method.
- [references/worked-example.md](references/worked-example.md): brass-key audit, rejected vs improved, failure scenario, when not to use. Open first for any new audit.
- [references/sources.md](references/sources.md): annotated sources R04-S01…S06.
- [references/review-rubric.md](references/review-rubric.md): pass/fail checklist.
