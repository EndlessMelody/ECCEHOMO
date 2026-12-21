# Rationale · eh-game-theory

Format: [shared decision record](../../../../docs/skills/shared/decision-record.md). Source IDs: [sources.md](sources.md).

### DR-eh-game-theory-01 · Frame the situation before using any game-theory term   (label: PROPOSAL)
- **What:** every audit starts with the frame table (players, other agents, observations, information sets, actions, beliefs, ordinal preferences, horizon, uncertainty). Equilibrium, dominance and Nash vocabulary is forbidden until it exists.
- **Why:** "dominant strategy on the betrayal branch" sounds precise but usually means "best option". Using the wrong term hides the assumption that does the work (whose preferences, which information).
- **Evidence:** FACT · S01 §1: game theory is needed where other agents act on expectations of your choice; otherwise choice is parametric. FACT · S02 §1.1–1.2: what makes a situation strategic is uncertainty about other players' choices and beliefs. FACT · `src/contracts/graph.ts:31-37` choice nodes carry only player options; engine has no chance (`CLAUDE.md`).
- **How:** SKILL.md Procedure step 1–2; the starter asset's §1.
- **Alternative:** let authors use game-theory words loosely and correct afterwards. Rejected: errors propagate into proposals and Core reviews.
- **Cost / failure:** extra table per audit (minutes). Failure: a writer fills the table mechanically; the rubric checks that each cell has a code or design anchor.
- **Verification:** review-rubric items F1–F3.
- **Revisit when:** an adaptive, multiplayer, voting or telemetry-driven system reacts to player choices.

### DR-eh-game-theory-02 · Audit across preference profiles, not one score   (label: PROPOSAL)
- **What:** rank plans separately for at least three ordinal profiles (loyal player, truth seeker, replay optimizer) and treat the profiles as the "states" the designer cannot observe. Report cross-profile weak/strict dominance, plans best for every profile, and plans best for none.
- **Why:** a choice is lopsided if one option is best whatever the player cares about (S05 Rule 3); it is dead if nobody would pick it. A single "total stats" score cannot see either, because it assumes one player type.
- **Evidence:** FACT · S03 §2.1 ordinal utility carries only order, so summing stats is an extra assumption. FACT · S04 "Aesthetics": players pursue different aesthetics. FACT · S05 Rule 4 player types. OBSERVATION · brass-key fixture: under the stat total `aa` looks "dominant" (15 vs 14) but the loyal profile ranks it last.
- **How:** `scripts/dominance-audit.mjs` with lexicographic or tiered profiles.
- **Alternative (the second plausible design, rejected):** *expected-utility scoring over a player-type distribution* (assign cardinal utilities and type probabilities, compute expected value per option). Rejected because (a) stats have no common unit and the repository gives no basis for cardinal weights (S03 §2.2–2.3: cardinal utility needs preferences over lotteries, which nobody has elicited); (b) no data exists for type probabilities (UNKNOWN until playtest); (c) it produces confident numbers whose ranking can be flipped by an unobserved weight. Ordinal cross-profile dominance is weaker but robust to any order-preserving rescaling. Revisit if playtests supply choice frequencies.
- **Cost / failure:** three archetypes are not exhaustive; a plan "best for none" may be best for a missing archetype (the self-reliant variant shows this). Base profiles must not treat a stat as a payoff (R03 review F2; eh-psyche DR-05); stat readers are tested only as a symmetric variant pair. Hence findings are questions, not defects.
- **Verification:** `node --test …/dominance-audit.test.mjs` (11 pass); sensitivity table present.
- **Revisit when:** real player data, or Core defines target player types.

### DR-eh-game-theory-03 · Treat replay as information, not probability manipulation   (label: PROPOSAL)
- **What:** for each replay facility (Quick Load, Log rollback, Replay, restore) record what it reveals, whether outcomes are deterministic and whether state can be duplicated.
- **Why:** ECCEHOMO is deterministic, so save-scumming cannot re-roll luck; it converts a decision under unawareness into a decision under certainty. The audit must therefore pass under full information, and duplication must be impossible.
- **Evidence:** DESIGN · `docs/system-design.md:368,370,371,415`. FACT · `src/app/psyche.ts:2-3` psyche is a pure function of decisions; `src/app/psyche.test.ts:84` key not duplicated by restore. FACT · `src/storage/idb.ts:2` checkpoint store not created yet. S03 §5.4 unawareness differs from risk.
- **How:** worked-example §Replay; asset §6.
- **Alternative:** recommend hiding outcomes or blocking reload before choices. Rejected: S05 Rule 3 says hiding consequences removes the basis for deciding; §8 of the design guarantees Quick Load.
- **Cost / failure:** if a future feature adds randomness, the "information only" conclusion breaks; rubric item R2 checks for chance.
- **Verification:** rubric R1–R4.
- **Revisit when:** any random element, timed choice or non-deterministic effect is proposed.

### DR-eh-game-theory-04 · Ask the author first; change trade-offs only with a re-run   (label: PROPOSAL)
- **What:** a flagged option first goes to the author as a question (is it meant to be futile, costly or expressive?). Only if the author wants it to matter is a distinct consequence added, and the change is accepted only when the re-run shows no new dominated plan.
- **Why:** keeps choices meaningful without hiding information; makes the claim testable.
- **Evidence:** S05 Rules 1 and 3; OBSERVATION · `fixtures/brass-key-proposal.json`: rewarding the futile door attempt moves dominance onto prayer (`DOMINATED: ab, bb`), so a reward is not automatically a fix (revised after R03 review F2).
- **How:** decision record per fix; hand content to eh-psyche / eh-story.
- **Alternative:** delete the option. Acceptable when the act has no expressive value; otherwise rejected (removes a voiced motive).
- **Cost / failure:** rewards for futile acts can feel unearned (author judgement).
- **Verification:** test "DR-ex1 check" in `dominance-audit.test.mjs` passes; any accepted change shows no new DOMINATED finding.
- **Revisit when:** content becomes canon.

## Maintenance
Re-run the outcome check whenever `src/content/psyche.ts` or `src/app/psyche.ts` changes; update the fixture and the example asset together. Re-check S01–S03 at each new SEP archive edition.
