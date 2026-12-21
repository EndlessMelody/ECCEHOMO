# Worked example · the brass key at q0 → q1 (PROTOTYPE)

Everything named here (`Eliora`, `brass-key`, Fides/Voluntas/Memoria, the chapel) is the uncommitted Psyche working script: **PROTOTYPE, not canon**. Full filled artifact: [../assets/decision-model.brass-key.md](../assets/decision-model.brass-key.md).

## Jargon on first use
- **Plan** (in game theory, a *pure strategy* of a single player): a complete list of what the player picks at every node they could reach. Here: `aa`, `ab`, `ba`, `bb` (q0 option, q1 option).
- **Information set:** the set of situations the chooser cannot tell apart when choosing. If they always know where they are, every set has one member (a *singleton*).
- **Ordinal preference:** only the order matters ("A better than B"), not by how much.
- **Weak dominance:** A weakly dominates B if A is at least as good in every column and strictly better in at least one. Here the columns are player profiles.
- **Backward induction:** solve the last choice first, then the earlier one given that answer. In a one-player tree it just finds the best plan.
- **Equilibrium (Nash):** a profile of choices, one per player, where no player gains by changing alone. Needs two or more players whose payoffs depend on each other.
- **Unawareness:** not knowing that an option or later node exists; different from knowing it exists but not knowing its outcome.

## The model (facts first)
Outcomes were computed by running the real `derivePsyche` (Node v24.22.3, OBSERVATION, 2026-12-18):

| Plan | Fides/Voluntas/Memoria | Key | Chapel memory |
|---|---|---|---|
| aa (take, open) | 5/5/5 | spent | unlocked |
| ab (take, pray) | 6/5/3 | held | locked |
| ba (leave, try locked door: fallback, `src/app/psyche.ts:28-29`) | 6/5/3 | left | locked |
| bb (leave, pray) | 7/4/3 | left | locked |

One player, no chance, NPCs authored → single-agent sequential decision problem. The player sees labels and `offers`, not deltas (`src/ui/ReadingChoice.tsx:40`).

## Rejected version
> "Taking the key is the dominant strategy: it leads to 15 total stat points against 14 for every other route, so it is the Nash equilibrium of the chapel scene. To keep the choice interesting we should hide the stat effects so players can't see that."

Why it is rejected:
1. *Dominant strategy* and *Nash equilibrium* need opponents or states of the world. There are none; the sentence uses the words for "best option".
2. Summing Fides, Voluntas and Memoria treats them as one currency. Nothing in the repository says one Fides equals one Memoria (ordinal only, R04-S03 §2.1).
3. It assumes a single player type. A loyal player ranks `aa` *last*.
4. Effects are already hidden before choosing; and Quick Load (`docs/system-design.md:368`) makes them visible on the next try anyway. Hiding information does not fix a lopsided choice (R04-S05 Rule 3).
5. It misses the real problem, which is at q1 after leaving the key.

## Improved version
1. Frame: one player; information sets are singletons (the q1 offer label differs by history), first-run unawareness of q1 at q0.
2. Profiles (ordinal, lexicographic; no stat is a payoff, eh-psyche DR-05): loyal = the key stays where it was offered; truth seeker = chapel memory, then Memoria; replay optimizer = stat total (labelled heuristic), then key held.
3. Rankings: loyal `ba ~ bb > aa ~ ab`; truth seeker `aa > ab ~ ba ~ bb`; optimizer `aa > ab > ba ~ bb`.
4. Audit: no plan is best for everyone (q0 is a genuine trade-off). `aa` weakly dominates `ab`: keeping the key unused is matched or beaten by opening the chapel, because no later rule uses a held key (a horizon artefact). `ba ~ bb` for every profile.
5. Proposal (PROPOSAL): ask the author whether the kept key matters later and whether the door attempt is meant to be futile. Do not add rewards blindly: rewarding the fallback moves dominance onto prayer (proposal fixture).

**Observable difference:** the rejected version targets q0 and proposes hiding information; the improved version leaves q0 alone and turns the q1 findings into two author questions. **Test:**
```
node .claude/skills/eh-game-theory/scripts/dominance-audit.mjs .claude/skills/eh-game-theory/scripts/fixtures/brass-key.json           # exit 1, FINDING DOMINATED: ab
node .claude/skills/eh-game-theory/scripts/dominance-audit.mjs .claude/skills/eh-game-theory/scripts/fixtures/brass-key-proposal.json  # exit 1, DOMINATED: ab, bb (reward moves the problem)
```
`node --test` covers both (11 pass).

## Sensitivity (how conclusions change)
- Loyal also reads Fides as a reward → `bb` weakly dominates `ba`; the dominated plan moves from ab to ba (R03 review F2).
- Add a self-reliant profile (Voluntas first) alone → `ba` weakly dominates `bb`. Add both stat readers → no dominance at all.
- Optimizer is a completionist → `ab` dominated three ways.
- Stat clamp at 10 (`src/app/psyche.ts:48`) → Fides gains stop counting for Fides readers, yet the panel still shows "+1" as `lastDelta` while the meter stays put (eh-psyche DR-06): the player observes a gain that did not happen.
Conclusion: "q0 is a genuine trade-off" is robust in every variant. Which q1 plan is "dead" flips with whether a stat is read as a reward, so report q1 findings as author questions. (Revised after R03 review; the first version claimed ba was dead because it silently used Fides as loyalty's payoff.)

## Replay
Deterministic engine → Quick Load and rollback give **information**, never a better roll. Psyche is recomputed from decisions, so restore cannot duplicate the key (chain `persistence.ts:143-145` → `reduce.ts:34-44` → `replay.ts:11-33` → `createSession.ts:106-117` → `psyche.ts:37,51,69`; test `src/app/psyche.test.ts:84`; tampered runs rejected in the R04 probe). Determinism holds per rules build only: rules are not in `contentVersion` (eh-psyche DR-03). Rollback checkpoints are DESIGN only (`src/storage/idb.ts:2`). The audit is therefore run under full information (the replay optimizer's view); the first-run view matters for whether the player has *a basis to decide* (S05 Rule 2): at q0 the locked chapel memory in the Psyche panel is the only forward hint.

## Second failure scenario · equilibrium for a betrayal branch
Request: "Tìm chiến thuật thống trị ở nhánh phản bội" (find the dominant strategy on the betrayal branch). A rejected answer writes a 2×2 Prisoner's Dilemma between the player and a betraying NPC and concludes "defect is dominant, so the player should betray first". Failure: the NPC's move is authored text, not a best response to a prediction of the player; the "payoff matrix" invents the NPC's preferences and treats them as binding. Correct handling: (1) frame shows one chooser → single-agent model of the player's options; (2) optionally an **in-fiction model** of the characters, labelled INTERPRETATION, used only to ask whether the authored betrayal is plausible given the NPC's stated motives; hand that to eh-story; (3) never let the in-fiction matrix set player rewards.

## When to avoid the technique
A purely expressive choice, e.g. choosing the words of a prayer with no state effect. All plans tie for every profile; the audit says nothing useful, and "fixing" it by adding payoffs would turn expression into optimization (S05 Rule 1 allows choices that matter only to the player's imagination). Also avoid when the author *intends* a sacrifice to be costly for every profile: a dominated option can be the point. Record it as intentional and stop.

## Contradictory evidence
- Design vs code: §9 (`docs/system-design.md:415`) describes checkpoints before CHOOSE; code has no `checkpoints` store (`src/storage/idb.ts:2`). Code wins for what players can do today; design wins for intent. Audit both: Quick Load already gives the same information, so the conclusion does not change.
- Practitioner vs author intent: S05 Rule 3 says no option should be obviously worse; an author's tragic option may be deliberately worse. Same rank (guidance vs Core-approved intent): Core-approved intent wins; keep the finding visible, labelled "intentional".
- Model vs players: S01 §8 shows real people deviate from model predictions. If a playtest shows many players pick `ba`, the model's profiles were wrong; update profiles, do not argue with the data.
