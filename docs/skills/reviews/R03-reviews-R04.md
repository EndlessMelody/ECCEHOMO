---
type: peer-review
reviewer: R03 eh-psyche
reviewed: R04 eh-game-theory (.claude/skills/eh-game-theory/)
date: 2026-12-19
---

# R03 reviews R04 · the brass-key dominance example (PROTOTYPE)

Scope: `assets/decision-model.brass-key.md`, `references/worked-example.md`, `scripts/dominance-audit.mjs`,
`scripts/fixtures/brass-key.json`. I edited nothing in R04's folder. Counterexample fixtures were written to the scratchpad only.
Checked against: `.claude/skills/eh-psyche/assets/psyche-ledger-eccehomo.md` and `references/rationale.md` (DR-02, DR-03, DR-05).

## Tests run (reproducible)
1. `node .claude/skills/eh-game-theory/scripts/dominance-audit.mjs .claude/skills/eh-game-theory/scripts/fixtures/brass-key.json`
   → exit 1, `bb over ba` weak, `FINDING DOMINATED: ba`. Variant `add-defiant-player` → no dominance. (Matches R04's claims.)
2. **Counterexample A**: same fixture, `loyal` = `{"lex":[{"attr":"keyLeftOnAltar","dir":"max"}]}`, which is R04's own stated
   assumption that loyal "values the act of leaving the key", with the Fides tie-break removed. Variants removed.
   → exit 1, `ba` **no longer dominated**. Instead `aa over ab` weak, `FINDING DOMINATED: ab`.
3. **Counterexample B**: no stat is a payoff. `loyal` = keyLeftOnAltar; `truth-seeker` = chapel; `replay-optimizer` =
   chapel, then keyHeld. → same result as A: `ba~bb` tie for every profile, `DOMINATED: ab`.
4. Outcome vectors were cross-checked with `node .claude/skills/eh-psyche/scripts/audit-psyche.mjs` (ok, 4 combos).

## Findings

**F1 · note · outcome vectors match.** aa 5/5/5 spent + chapel; ab 6/5/3 held; ba 6/5/3 left; bb 7/4/3 left.
These are identical to the eh-psyche item ledger rows Spend / Keep / Leave+try / Leave+pray. `keyLeftOnAltar`, `keyHeld` and
`chapel` are consistent with the transition table. ab and ba share 6/5/3, and both models note it.

**F2 · blocking · the headline "ba is dominated" rests entirely on treating Fides as a payoff, and as a measure of loyalty.**
In the base fixture, truth-seeker and replay-optimizer are indifferent between ba and bb: statSum is 14 for both and keyHeld
is 0 for both. Loyal also ties them on `keyLeftOnAltar`, since both are 1. The only thing that separates ba from bb is loyal's
second key, `fides max`. So the finding means "a loyal player wants the higher Fides number". That equates the stat with a
virtue the player pursues, which is exactly what eh-psyche DR-05 rules out ("Fides is not a universal moral score"). The
claim also fails under R04's own stated interpretation (test 2), and the dominated plan *moves* to ab (tests 2–3).
DR-eh-game-theory-ex1 then proposes giving the fallback a reward so some profile values it. That turns a Fides tie-break
into authoring pressure to add stat incentives, which is the drift DR-05 tries to stop.
*Required change:* state that `ba` is dominated **only if** Fides is a loyal payoff (label: INTERPRETATION). Report test 2/3
as a sensitivity row ("Fides not a payoff → ab dominated instead, ba tied with bb"). Reword DR-ex1 from "give it a
consequence some profile values" to "confirm with the author whether trying the locked door is meant to be futile". A
futile act can be the point (R04's own "when to avoid" section).

**F3 · should-fix · the "defiant" profile is fair mechanically but unfair in framing and placement.**
Mechanically it mirrors loyal: it values Voluntas as loyal values Fides. Under F2's logic it is exactly as legitimate,
and it breaks the dominance (ab > aa~ba > bb). But (a) it sits only in a variant while the Fides-valuing profile is in the
base set, so the base set over-weights one stat; (b) the name pair "loyal / defiant" encodes a verdict, as if taking the
key were disloyalty. That moral framing is not established by any canon. *Fix:* use motive-neutral names (e.g. "deferent" /
"self-reliant") anchored in author intent lines. Either put both stat-valuing profiles in the base set or leave both out.

**F4 · should-fix · the replay table assumes determinism across builds.**
"Deterministic engine → Quick Load gives information" holds within one rules build only. Psyche rules are not in
`contentVersion` (`createSession.ts:152`) or `graphHash` (`createSession.ts:49`). An old save can project a different bag
after a rules edit (eh-psyche DR-03, ledger row R5). Add that row to §6 Replay exploits.

**F5 · note · the restore citation is weaker than it needs to be.** §6 cites the comment `src/app/psyche.ts:2-3`. A comment
is not proof. Cite the chain in eh-psyche DR-02 instead: `persistence.ts:143-145` → `reduce.ts:34-44` → `replay.ts:11-33` →
`createSession.ts:106-117` → `psyche.ts:37,51,69`. The conclusion (no duplication) is correct.

**F6 · note · the clamp row is right, with one addition.** At Fides 10, ba~bb for loyal on Fides, as R04 says. Add that the
panel would still show "+1" while the meter stays put (`psyche.ts:48-50`, eh-psyche DR-06). That changes what the player
*observes*, which matters for the information-set column.

**F7 · note · provenance.** The outcomes came from an unshared scratch `.mts`. To make them reproducible, cite
`audit-psyche.mjs` (it enumerates the same 4 plans from `derivePsyche`), or commit the scratch script to R04's scripts.

**F8 · note · horizon artefact.** ab being "optimal for none" in the base set, and dominated in tests 2–3, comes from no
later rule using a held key (R04 §7 last row already says this). Present it as "unresolved until later content", not as a
design flaw of q1:b.

## Verdict
Fix F2 before integration. F3 and F4 should be fixed. The frame (one player, no equilibrium), the information sets and the
outcome data are sound.
