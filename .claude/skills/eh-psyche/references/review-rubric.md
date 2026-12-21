# eh-psyche · review rubric

Apply to any psyche ledger or rules change. Each item is PASS or FAIL; one FAIL in sections A, B or C
blocks acceptance. Section D failures are recorded and sent to Core.

## A. Labels and provenance
- [ ] A1 Every name, number and item from `src/content/psyche.ts` is labelled PROTOTYPE. FAIL if any is called canon or "story fact".
- [ ] A2 Every repository claim has `file:line`. FAIL on an unlocated claim.
- [ ] A3 External claims cite an R03-S id with status `checked`. FAIL if a `failed`/`pending` source carries a claim.

## B. Glossary and ledger completeness
- [ ] B1 Each stat touched has domain, bound, triggers, feedback, reversal, restore invariant.
- [ ] B2 Each item has a state list, a transition table with illegal rows named, and a `fallback` for every `requires`.
- [ ] B3 The item ledger has keep, leave, spend and at least R1 (save→spend→load) and R4 (load another route).
- [ ] B4 Each option has an intent line (whose perspective) separate from its numbers. FAIL if intent is only "+1 Fides".
- [ ] B5 Export to eh-game-theory lists delta vector, item pre/post, memory, and what is visible before choosing.

## C. Invariants (run, do not assume)
- [ ] C1 `node --test .claude/skills/eh-psyche/scripts/audit-psyche.test.mjs` → 5 pass.
- [ ] C2 `node .claude/skills/eh-psyche/scripts/audit-psyche.mjs` → `"ok": true`, exit 0, no warnings for items in the ledger.
- [ ] C3 No change to `SaveV1`, `persistence.ts` save body, the mock hash, or settings/hooks.
- [ ] C4 Any claim "restore is safe" cites the DR-02 chain and still matches `reduce.ts` RESTORE.

## D. Moral-score check (Faith is not a universal moral score)
- [ ] M1 No stat description says or implies "higher is better" / "more virtuous"; both ends have a cost.
- [ ] M2 No option is the only way to raise a stat while its alternative is framed as a lapse.
- [ ] M3 No ending, achievement or colour code treats a stat as good/bad without a Core decision.
- [ ] M4 Theological meaning of a stat is deferred to eh-theology; no doctrine invented to justify a number.
- [ ] M5 Blind-reader test: from the glossary alone a reader cannot say which option is "right".
