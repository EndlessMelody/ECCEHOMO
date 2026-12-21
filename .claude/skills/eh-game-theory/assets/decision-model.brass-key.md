---
type: decision-model
owner: eh-game-theory
consumers: [eh-psyche, eh-story, eh-continuity, eh-verification]
status: example
label: PROTOTYPE
---

# Decision model · q0 + q1 · the brass key (PROTOTYPE)

Every name, number and item below comes from the uncommitted Psyche working script and is **PROTOTYPE, not canon**. The mock graph under it has no story.

## 0. Provenance
| Field | Value |
|---|---|
| Graph / content checked | `src/content/mock/graph.json` regenerated from seed 42017; `q0`, `q1` are 2-option `ChoiceNode`s; walking lines from `a0.0` and from `b0.0` both reach `q1` after 25 lines (OBSERVATION, `node`, 2026-12-18) |
| Psyche rules checked | `src/content/psyche.ts:61-75` (working tree, branch `feat/p-005-living-cathedral`) |
| Outcome method | `derivePsyche` over all four plans, Node v24.22.3 (OBSERVATION); reproducible with `node .claude/skills/eh-psyche/scripts/audit-psyche.mjs` (same 4 combos) |
| Canon status | PROTOTYPE |

## 1. Frame
| Element | Statement |
|---|---|
| Players | One: the human player, choosing for Eliora. |
| Other agents | None that choose. Text and outcomes are authored; the engine has no chance moves (`CLAUDE.md` engine rules: no `Math.random`). `ChoiceNode` holds only player options (`src/contracts/graph.ts:31-37`). |
| Observations | Option label from the graph ("Mock A/B") plus the Psyche `offers` text under it (`src/ui/ReadingChoice.tsx:40`; `src/app/psyche.ts:58-63`). Stat deltas are **not** shown before choosing. The Psyche panel can be opened any time: it lists the locked memory "Nhà nguyện khóa kín" with note "Một cánh cửa còn khóa." from the start (`src/app/psyche.ts:71-73`). After taking the key the item note says it fits the chapel lock (`src/content/psyche.ts:48`). |
| Actions | `q0`: a = take the key (Cầm lấy chìa khóa đồng), b = leave it on the altar. `q1`: a = open the chapel with the key (needs `brass-key` held; otherwise falls back to "try the locked door"), b = kneel and pray. |
| Beliefs | First run: no basis to expect `q1` exists; the key's use is hinted only by the locked memory and, after taking it, by the item note. Replay: complete and correct knowledge of all four outcomes. |
| Ordinal preferences | Three profiles in §4; ordinal rankings only. |
| Horizon | `q0` → `q1`. No later Psyche rule uses the key (`psycheRules.decisions` has only `q0`, `q1`). |
| Uncertainty | No chance. First run: *unawareness* of `q1` at `q0` and hidden stat effects. Replay: none. |
| Classification | **Single-agent sequential decision problem** (parametric choice). No equilibrium concept applies. |

## 2. Information sets
| Node | First-time player knows | Does not know / unaware of | Replaying player knows | Histories distinguishable? |
|---|---|---|---|---|
| `q0` | two offer labels; current stats 5/4/3; a locked chapel memory exists | that `q1` exists; the +1 effects; that the key is consumed by the door | everything | single history (singleton) |
| `q1` after `q0:a` | offer a = "Mở cửa nhà nguyện bằng chìa khóa"; key shown as held | that opening spends the key and unlocks a memory with Memoria +2 | everything | yes: the offer label differs from the other history |
| `q1` after `q0:b` | offer a = "Thử cánh cửa nhà nguyện đã khóa" (fallback, `src/app/psyche.ts:28-29`) | that trying the door gives Voluntas +1 and nothing else | everything | yes |

Each information set is a singleton: the player always knows where they are (perfect information about their own past). What changes between first run and replay is knowledge of *consequences*, not of position.

## 3. Candidate alternatives and outcomes (observed with `derivePsyche`)
| Plan | Path | Motive voiced | Immediate | Delayed (at `q1`) | Opportunity cost | Final F/V/M · key · chapel |
|---|---|---|---|---|---|---|
| aa | take, open | will, then knowledge | V+1, key held | key spent, chapel memory, M+2 | Fides stays at base 5 | 5/5/5 · spent · unlocked |
| ab | take, pray | will, then devotion | V+1, key held | F+1, key kept | chapel memory and M+2 | 6/5/3 · held · locked |
| ba | leave, try door | reverence, then futile effort | F+1, key left | fallback V+1 | prayer's F+1 (bb) | 6/5/3 · left · locked |
| bb | leave, pray | reverence, then devotion | F+1, key left | F+1 | chapel memory; Voluntas gain | 7/4/3 · left · locked |

Note: ab and ba have identical stats and differ only in where the key ends up.

## 4. Preference profiles (ordinal; no stat is a payoff in the base set)
| Profile | Priority order (lexicographic) | Ranking | Optimal first move |
|---|---|---|---|
| Loyal player | the key stays where it was offered (on the altar) | ba ~ bb > aa ~ ab | q0:b |
| Truth seeker | chapel memory unlocked, then higher Memoria | aa > ab ~ ba ~ bb | q0:a |
| Replay optimizer | higher stat total, then key held | aa > ab > ba ~ bb | q0:a |

Assumptions:
- "Loyal" means loyal to the order of the place, leaving what was not given. It is not a virtue score, and Fides is **not** its payoff. eh-psyche DR-05 says Fides is not a moral score (R03 review F2). (INTERPRETATION)
- The optimizer's stat total is the optimizer's own heuristic. Stats have no common unit. (INTERPRETATION)
- Profiles that read a stat as a reward (Fides for the loyal player, Voluntas for a self-reliant player) are tested only as a symmetric pair of variants in §7, never one of them alone in the base set (R03 review F3).
- The profiles are archetypes adapted from Choice of Games Rule 4 (R04-S05), not measured players. (UNKNOWN until playtest)

## 5. Dominance audit
| Test | Result | Pass/flag |
|---|---|---|
| Plan optimal for every profile? | none | pass: q0 is a genuine trade-off |
| Plan optimal for no profile? | ab (take, then pray and keep the key) | flag: horizon artefact |
| Cross-profile dominance | aa weakly dominates ab | flag: unresolved until later content |
| Plans tied for every profile | ba ~ bb (try the locked door vs pray) | note: only stat readers can separate them |
| Difference hidden at choice time? | yes for all stat deltas; labels convey motive | note |
| Script | `dominance-audit.mjs fixtures/brass-key.json` → exit 1, `FINDING DOMINATED: ab` | flag (review) |

Reading:
- Within this horizon, keeping the key unused (ab) is matched or beaten by opening the chapel (aa) for every profile, because no later rule uses a held key.
- This is an artefact of the horizon, not a flaw of q1:b. It is resolved only when the author decides whether the kept key matters later.
- "Try the door" and "pray" are interchangeable unless a player reads Fides or Voluntas as a reward.
- "Dominant strategy" is the wrong term for "take the key". With no opponent and no state of the world, it is just an optimal plan for some orderings.

## 6. Replay exploits
| Facility | What it reveals or allows | Deterministic? | Duplication? | Consequence | Action |
|---|---|---|---|---|---|
| Quick Save / Quick Load (`docs/system-design.md:368`) | try `q1:a`, see the outcome, reload, choose again | yes **within one rules build**: no re-roll, information only | no. Chain: `src/app/persistence.ts:143-145` → `src/engine/reduce.ts:34-44` → `src/engine/replay.ts:11-33` → `src/app/createSession.ts:106-117` → `src/app/psyche.ts:37,51,69` (eh-psyche DR-02). Test: `src/app/psyche.test.ts:84` | first-run unawareness disappears, so the audit must hold under full information | none |
| Log rollback to checkpoint (`:370`, `:415`) | same as Quick Load, inside a run | yes | no | same | DESIGN only: `checkpoints` store not created yet (`src/storage/idb.ts:2`) |
| Replay (`:371`) | New Run keeps the read set; Skip Read reaches `q0` fast | yes | no | the optimizer reaches aa cheaply | none |
| Restore / import | load a save. Tampered decision lists are rejected by `verifyRun`; a forged but legal path is accepted (R04 probe, see `docs/skills/reviews/R04-reviews-R03.md`) | yes | no | none | keep the test |
| **Rules edit between builds** | psyche rules are in neither `contentVersion` (`src/app/createSession.ts:152`) nor `graphHash`; an old save projects a different bag | **no, across builds** | resurrection possible (eh-psyche ledger R5, DR-03) | determinism holds per build only (R03 review F4) | eh-psyche DR-03 / Core |

## 7. Sensitivity test (script variants in `fixtures/brass-key.json`)
| Changed assumption | Base finding | After | Flips? | Who decides |
|---|---|---|---|---|
| Loyal also reads Fides as a reward | ab dominated by aa | bb weakly dominates ba; ab and ba optimal for nobody | yes: the dominated plan moves to ba | author: is Fides a reward? (eh-psyche DR-05 says no) |
| Add a self-reliant player (Voluntas, then key held) | ab dominated | ba weakly dominates bb | yes | author |
| Both stat readers present (Fides loyal + Voluntas self-reliant) | ab dominated | no dominance; ba optimal for nobody | yes | author |
| Optimizer is a completionist (chapel first) | ab dominated by aa | ab dominated by aa, ba and bb | stronger | author |
| Stat clamp at max 10 (`src/app/psyche.ts:48-50`) | n/a in base | Fides readers tie ba ~ bb. The panel still shows "+1" as `lastDelta` while the meter stays at 10, so the player *observes* a gain that did not happen (eh-psyche DR-06) | partly; changes the information sets | eh-psyche |
| A later node rewards a held key | ab dominated | ab may become optimal for the optimizer | yes | eh-story / eh-psyche |

Strength: "q0 is a genuine trade-off" is robust in all variants. Every claim about a *particular* q1 plan being dead flips with the stat-reading assumption, so report those claims as questions for the author.

## 8. Where equilibrium analysis does NOT apply
- Only one agent chooses. Eliora's world and every NPC line are authored, not best responses to a prediction of the player (`src/contracts/graph.ts:25-37`).
- Nash equilibrium, subgame perfection and iterated dominance are defined for several players whose payoffs depend on each other's choices (R04-S01 §2.5-2.6; R04-S02 §1.1). On a one-player tree, backward induction reduces to choosing an optimal plan.
- An in-fiction model, such as why a character might betray another, may be written as INTERPRETATION to test plausibility. It models the characters, not the player.

## 9. Decision record
### DR-eh-game-theory-ex1 · ask the author before rewarding any q1 option   (label: PROPOSAL, PROTOTYPE)
- **What:** do not add incentives to make a plan "chosen". Ask the author two questions:
  - (1) Is trying the locked door meant to be futile?
  - (2) Does the kept key (ab) matter later?
- **Why:** each dominance finding at q1 depends on whether a stat is read as a reward (§7). Adding a reward to the fallback only moves the dominance onto prayer: `fixtures/brass-key-proposal.json` → `DOMINATED: ab, bb`.
- **Evidence:** OBSERVATION from the script variants; R03 review F2; eh-psyche DR-05; R04-S05 Rules 1 and 5 (an expressive or futile act can be the point).
- **How:** record the author's answers in this model. If (2) is yes, eh-story and eh-psyche add the later use, then re-run the audit.
- **Alternative:** give the fallback a distinct consequence. Rejected for now: the proposal fixture shows it creates a new dominated plan (bb), and it pushes authors toward stat incentives.
- **Cost / failure:** the open question delays a verdict on q1. That is acceptable because q0 already passes.
- **Verification:** `node --test .claude/skills/eh-game-theory/scripts/dominance-audit.test.mjs` (11 pass), including the DR-ex1 check.
- **Revisit when:** real content replaces the working script, or a later node uses the key.

## 10. Open questions
1. Is leaving the key meant to be honoured later (a delayed consequence), or is its only effect Fides +1?
2. Is the door attempt meant to be futile?
3. Which player motives are targets? This decides whether the stat-reader variants belong in the base set.
