---
name: eh-psyche
description: >-
  Design or audit the ECCEHOMO character psyche layer of stats (fides, voluntas, memoria), items
  such as the brass key and memories projected from accepted decisions. Use when adding or retuning
  a stat delta, defining an item state machine (held, left, spent), proving that save and reload
  cannot duplicate or resurrect an item, writing the stat glossary, transition table or item ledger,
  or checking whether a number reads as a moral verdict. Produces a psyche ledger (glossary,
  transitions, item ledger, reload cases) and an invariant audit. Not for the theological meaning of
  faith (eh-theology), dominance or incentive analysis of a choice (eh-game-theory), SaveV1 storage
  (eh-persistence), branch continuity (eh-continuity) or panel styling (eh-vn-ui). Tiếng Việt — chỉ
  số, hành trang và ký ức của nhân vật; cap nhat chi so Memoria, chia khoa dong bi nhan doi khi tai lai.
---

# eh-psyche · character stats, inventory and memories

All names and numbers in `src/content/psyche.ts` (Eliora, `brass-key`, `fides/voluntas/memoria`, max 10)
are **PROTOTYPE**, never canon ([project facts](../../../docs/skills/shared/project-facts.md)). Never
treat a mock number as story truth.

## When to use
- Add, remove or retune a stat delta, an item state or a memory in the psyche rules.
- Define or review an item's state machine (who can move it from which state to which).
- Answer "can save → spend → load give two keys / bring a spent key back?" and prove it from code.
- Write or update the stat glossary, transition table or item ledger for a scene.
- Check that a stat is not presented as a universal moral score ("Fides is not virtue points").
- Supply stat deltas and item states to the decision model owned by eh-game-theory.

## Do not use
- What faith, memory or will mean in a Christian or philosophical tradition → **eh-theology**, **eh-existential**.
- Whether one option dominates another, replay optimisers, incentive design → **eh-game-theory** (this skill only feeds it numbers and item states).
- IndexedDB slots, `SaveV1` fields, migration, import/export → **eh-persistence**.
- World facts, who knows what, route merges → **eh-continuity**.
- Meter look, rail layout, glass, focus order → **eh-vn-ui**; screen-reader wording of meters → **eh-a11y-i18n**.
- Writing the scene prose itself → **eh-story**.

## Prerequisite checks
1. `src/app/psyche.ts` and `src/content/psyche.ts` exist (they are WIP, uncommitted). If absent, STOP the code
   steps; work on the ledger artifact only and say the projection is missing.
2. Read `src/contracts/save.ts` `SavedRun` (flags, decisions) and `src/engine/reduce.ts` `RESTORE` before any
   restore claim. If either changed since 7169d9c, re-derive the proof in [rationale](references/rationale.md) DR-02.
3. Confirm no Core-approved story exists for the scene. If one does, it wins over the working script.
4. Never edit `SaveV1`, saves, the mock hash, `.claude/settings.json` or hooks as a side effect.

## Inputs and outputs
- **In:** the change request; the rules entry (`nodeId → optionId → {label, effects, requires?, fallback?}`);
  author intent for the scene (prose, from the author or Core, not inferred from numbers).
- **Out:** a filled psyche ledger ([starter](assets/psyche-ledger-starter.md), [example](assets/psyche-ledger-eccehomo.md)):
  stat glossary, transition table, item ledger with keep/leave/spend/reload rows, intent-vs-number
  register, decision-model export for eh-game-theory; plus audit output and, when code changes, a test.

## Procedure
1. **Classify the request.** Stat, item, memory, or presentation? Presentation only → eh-vn-ui, STOP.
2. **Write intent before numbers.** For each option record, in one line, what the moment means *for the
   character* and from whose perspective (character, narrator, institution). If no author intent exists,
   mark it UNKNOWN and keep the delta at 0 or leave the rule out. Do not invent theology to justify a number.
3. **Glossary row per stat touched.** Domain (integer 0..max), bound (clamp per step; note it is
   path-dependent), triggers (node:option list), feedback (where the player sees it), reversal (in-run:
   none unless a negative delta is authored; out-of-run: load/restart replaces the projection), restore
   invariant (value = fold of saved decisions under the same rules build).
4. **Item as a state machine, never a counter.** List states (`∅` = not yet met). Write every allowed
   transition with its trigger; everything else is illegal (spent → held is resurrection). `requires`
   must name the held state; give a `fallback` outcome so a missing item produces a visible, labelled
   alternative, not a silent no-op.
5. **Moral-score check** (Faith is not a universal moral score). For each stat ask:
   a. Does any option *only* raise this stat while the alternative is framed as a lapse? → rewrite intent
      so both sides express something, or move the effect to an item/memory.
   b. Would the panel line "+1 · <option label>" read as praise? → attribute to the character's view, or
      drop the cause line for that stat. Branch: if the author wants judgement, that is a story decision → Core.
   c. Is the stat used to gate an ending as "good/bad"? → STOP, escalate to Core with eh-game-theory.
6. **Fill the item ledger.** Rows for keep, leave, spend and each reload (save before spend → spend → load;
   save after spend → load; autosave at the choice node). Expected bag, count, stats, memory per row.
7. **Run the audit** (below). Any failure → fix the rules or record why the invariant is wrong; never
   weaken the audit to pass.
8. **Export to eh-game-theory**: per option the delta vector, item pre/post state, memory unlock, and what
   the player can see before choosing (`offers` shows the resolved label, never the number).
9. **If the change needs code** (new effect type, transition guard, rules versioning) → write a proposal
   (PROPOSAL label) and a failing test idea; do not change `SaveV1`. Content-version or schema questions → eh-persistence + Core.

## Repository anchors
- `src/content/psyche.ts` · `psycheRules`, `PsycheEffect`, `PsycheOption.requires/fallback` (WIP, PROTOTYPE).
- `src/app/psyche.ts` · `checkPsycheRules` (drops unknown node/option ids), `resolve`, `derivePsyche` (fresh
  `Map`/`Set` per call; clamp at `:48`; `count` from state at `:69`).
- `src/app/createSession.ts:51-53` (rules checked once), `:106-117` `getPsyche` cached by state identity; `:152` `contentVersion: mock-<seed>`.
- `src/app/persistence.ts:135-148` `bodyOf` writes `flags: {}` and `{nodeId, optionId}` only; `:257-258` load → `restore`.
- `src/engine/reduce.ts:34-44` `RESTORE` replaces decisions with `verifyRun` output; `src/engine/replay.ts:11-33`.
- `src/contracts/save.ts:29-38` `SavedDecision`, `SavedRun.flags`, `MAX_DECISIONS`.
- `src/contracts/view.ts` `PsycheView`, `PsycheStat.lastDelta/lastCause` (WIP).
- `src/ui/PsychePanel.tsx:54` cause line; `src/ui/CharacterRail.tsx:16` badge = sum of counts; `src/ui/ReadingChoice.tsx` `offers`.
- Tests: `src/app/psyche.test.ts:84-105`, `src/app/restore.test.ts`, `tests/e2e/glass-ui.spec.ts:148-182`.

## Verification
- `node --test .claude/skills/eh-psyche/scripts/audit-psyche.test.mjs` → 5 pass, 0 fail.
- `node .claude/skills/eh-psyche/scripts/audit-psyche.mjs [--rules f] [--transitions t.json]` → `"ok": true`,
  exit 0 (exit 1 lists `item-count | transitions | honest-delta | determinism | restore` failures).
- `npx vitest run src/app/psyche.test.ts` → all pass (Core or the coding session runs `npm run verify`; this skill does not).
- Review: every ledger row has intent text, every stat has a reversal and restore invariant, no stat is
  described as good/bad, [review rubric](references/review-rubric.md) all PASS.

## Rollback
The skill writes only ledger documents. To undo a rules change, revert `src/content/psyche.ts` to the
previous commit; because the psyche is derived and never saved, no save migration is needed, but say in the
report that loaded saves will now project differently (rules are not versioned, DR-03).

## Related skills
eh-game-theory (consumes the export; owns shared artifact #3 Decision model) · eh-continuity (inventory
delta column of the continuity ledger) · eh-persistence (save shape, content version) · eh-theology ·
eh-story · eh-vn-ui · eh-verification.

## References
- [rationale.md](references/rationale.md) · decision records; open for "why derived, why state machine, restore proof".
- [worked-example.md](references/worked-example.md) · brass key keep/leave/spend/reload, rejected vs improved, failure scenarios.
- [review-rubric.md](references/review-rubric.md) · pass/fail checklist for a reviewer.
- [sources.md](references/sources.md) · annotated sources R03-S01…; open when citing design guidance.
- Shared: [decision record format](../../../docs/skills/shared/decision-record.md).
