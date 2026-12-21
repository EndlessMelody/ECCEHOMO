---
type: research-return
id: R04
skill: eh-game-theory
peer: R03 (eh-psyche)
date: 2026-12-18
---

# R04 · eh-game-theory · return object

## Scope
Audit ECCEHOMO choices as decision models: frame (players, observations, information sets, actions, beliefs, ordinal preferences, horizon, uncertainty), plans and outcomes, preference profiles for three archetypes, cross-profile dominance audit, replay-exploit table, sensitivity test, and a clear statement of where equilibrium analysis does not apply. Owner of shared artifact #3 (Decision model).

## Non-goals
Setting stat values or item states (eh-psyche); route merges and knowledge continuity (eh-continuity); scene quality (eh-story); UI of choices (eh-vn-ui); checkpoint/restore implementation (eh-runtime, eh-persistence); predicting real player behaviour (needs playtests; UNKNOWN).

## Existing overlaps
- eh-psyche (R03): supplies transition tables; R04 consumes them as outcome attributes. Boundary: R03 decides *what an option does*, R04 asks *whether anyone would choose it*. R03's description already excludes "dominance or incentive analysis".
- eh-continuity (R02): both read `q0`/`q1`; R02 owns truth across routes.
- eh-story (R01): author intent decides whether a dominated option is intentional.
- eh-verification (R15): turns a finding into a regression test.
- Installed plugins: `product-management:product-brainstorming`, `design:design-critique`, `design-skills:interaction-design` touch choice design generically; none does ordinal dominance or replay analysis. `data:statistical-analysis` would apply only once playtest data exists.

## Checked files and symbols (working tree, `feat/p-005-living-cathedral` @ 7169d9c + uncommitted)
- `src/content/psyche.ts:6-33` types `PsycheEffect`, `PsycheOption{requires,fallback}`; `:61-75` `psycheRules.decisions.q0/q1` (PROTOTYPE); `:48` key note "fits the chapel lock".
- `src/app/psyche.ts:2-3` pure derivation; `:27-32` `resolve` fallback; `:48` clamp `[0,max]`; `:58-63` `offers`; `:71-73` memories with locked note.
- `src/app/psyche.test.ts:84` save → use key → restore yields one key.
- `src/contracts/graph.ts:25-37` `ChoiceOption`, `ChoiceNode` (player options only).
- `src/engine/reduce.ts:70-74` CHOOSE guard, decision append; `src/engine/replay.ts` `verifyRun`.
- `src/ui/ReadingChoice.tsx:10-11,40` offers rendered as labels (no deltas).
- `src/storage/idb.ts:2` checkpoints/read/history not yet created.
- `docs/system-design.md:367-371` (§8 Choice, Quick menu, Log, Replay), `:415` (§9 checkpoint before CHOOSE).
- Mock graph (seed 42017, regenerated locally): `q0`,`q1` are 2-option choices; `a0.0` and `b0.0` both reach `q1` after 25 lines (OBSERVATION).
- Outcomes of all four plans via real `derivePsyche` on Node v24.22.3 (OBSERVATION): aa 5/5/5 spent+chapel; ab 6/5/3 held; ba 6/5/3 left; bb 7/4/3 left.

## Sources
| ID | Source | Locator | Status |
|---|---|---|---|
| R04-S01 | Ross, "Game Theory", SEP (Winter 2024 archive) | §1, §2.2–2.6, §8 | checked |
| R04-S02 | Pacuit & Roy, "Epistemic Foundations of Game Theory", SEP (Fall 2025) | §1.1–1.3, §3.1, §3.4 | checked |
| R04-S03 | Steele & Stefánsson, "Decision Theory", SEP (Fall 2025) | §2.1–2.3, §5.2, §5.4, §6 | checked |
| R04-S04 | Hunicke, LeBlanc, Zubek, "MDA" (2004 PDF) | MDA; Aesthetics | checked |
| R04-S05 | Fabulich, "5 Rules for Writing Interesting Choices", Choice of Games (2010) | Rules 1–5 | checked |
| R04-S06 | Sid Meier "interesting decisions" talk | — | pending, not cited |

Access note: S01/S02 partly via WebFetch; after its usage limit, S01–S05 were downloaded read-only with `curl` into the scratchpad and read as text. Counterpositions: S01 §8 (behavioural deviation), S03 §5.2 (incomplete preferences), S05 Rule 5 (ungrounded choices can be fun).

## Key findings (brass key, PROTOTYPE)
1. Classification: single-agent sequential decision problem with no chance; equilibrium concepts do not apply (S01 §1; S02 §1.1; `graph.ts:31-37`).
2. Information sets are singletons; the first run differs from replay by *unawareness* of q1 and hidden deltas, not by position.
3. Rankings (revised; no stat is a payoff): loyal `ba~bb>aa~ab`; truth seeker `aa>ab~ba~bb`; replay optimizer `aa>ab>ba~bb`. q0 is a genuine trade-off (no universal best).
4. `aa` weakly dominates `ab` (keeping the key unused): a horizon artefact. `ba~bb` for every base profile. Which q1 plan is "dead" flips with whether Fides/Voluntas are read as rewards (see Revisions). Script exit 1, `FINDING DOMINATED: ab`.
5. Replay: deterministic, so Quick Load yields information only; restore cannot duplicate the key (existing test).

## Second plausible design (rejected)
Expected-utility scoring over a distribution of player types with cardinal weights per stat. Rejected: no common unit for stats, no lottery-based elicitation (S03 §2.2–2.3), no type frequencies (UNKNOWN); results flip under unobserved weights. Ordinal cross-profile dominance is weaker but invariant to rescaling. Revisit when playtests give choice frequencies.

## One unsupported assumption
That the three archetypes (adapted from S05 Rule 4 and the topic kit) cover ECCEHOMO's audience. Adding stat-reading profiles moves or removes the dominance pairs (sensitivity variants). UNKNOWN until Core names target players or playtests run.

## One hard edge case
Stat clamp (`src/app/psyche.ts:48`): once a stat reaches `max` 10, further +1 effects vanish, so a ranking based on that stat collapses into ties and dominance verdicts can appear or disappear far downstream of where the content was changed. Today base values (5/4/3) and two +1/+2 nodes never reach the clamp; any future content must re-run the audit with the actual pre-choice values, not the base.

## What would change the recommendation
- A random element, timed choice or adaptive NPC (re-rolls become possible, or strategic interdependence appears; then a real game model and Core proposal are needed).
- Playtest data showing players choose `ba` frequently (profiles wrong).
- Author declares the futile door attempt intentional.
- A later node that uses a held or left key (changes delayed consequences and the rankings of `ab`/`ba`).

## Unresolved decisions for Core
1. Which player motives are targets (loyal, truth seeker, replay optimizer, self-reliant, explorer)? This sets the audit columns.
2. DR-eh-game-theory-ex1 (revised): answer whether the door attempt is meant to be futile and whether the kept key matters later; any content change goes through eh-psyche / eh-story.
3. Whether the "obviously worse option" rule (S05 Rule 3) should bind ECCEHOMO, or tragic options are allowed by design.

## Confidence
| Claim cluster | Confidence |
|---|---|
| Vocabulary and its preconditions (S01–S03) | high |
| Repository facts and computed outcomes | high (re-verify when psyche files change; they are uncommitted WIP) |
| Classification as single-agent problem | high for current code |
| Profile rankings | medium (INTERPRETATION of archetypes) |
| Any specific q1 plan being dominated | low–medium (flips with the stat-reading assumption) |
| Predictions about real players | low / UNKNOWN |

## Negative triggers (must NOT route to eh-game-theory)
1. Style the choice buttons in the glass panel → eh-vn-ui.
2. Đổi màu thanh Đức tin trong bảng Psyche → eh-vn-ui.
3. Add +2 Memoria when the chapel opens → eh-psyche.
4. Chia khoa dong bi nhan doi sau khi tai save → eh-psyche / eh-persistence.
5. Does the shared line after the chapel scene contradict the prayer route? → eh-continuity.
6. Giải thích "Ecce homo" trong Gioan 19 → eh-theology.
7. Fix the number-key shortcut for choices → eh-runtime / eh-vn-ui.
8. Viết lại cảnh Eliora cầu nguyện cho cảm động hơn → eh-story.

## Positive triggers (must route to eh-game-theory)
1. Is taking the brass key a dominant strategy?
2. Tìm chiến thuật thống trị ở nhánh phản bội.
3. Can players save-scum the chapel door to farm stats?
4. So sánh lựa chọn của người chơi trung thành, người tìm sự thật và người tối ưu khi chơi lại.
5. co lua chon nao luon tot nhat o nut q1 khong (unaccented).
6. Does Nash equilibrium make sense for this NPC betrayal scene?
7. Which option at q0 would nobody ever pick, and why?
8. kiem tra lua chon co y nghia khi choi lai (unaccented).

## Files written
- `.claude/skills/eh-game-theory/SKILL.md`
- `.claude/skills/eh-game-theory/references/rationale.md`, `sources.md`, `worked-example.md`, `review-rubric.md`
- `.claude/skills/eh-game-theory/assets/decision-model.starter.md`, `decision-model.brass-key.md`
- `.claude/skills/eh-game-theory/scripts/dominance-audit.mjs`, `dominance-audit.test.mjs`, `fixtures/brass-key.json`, `fixtures/brass-key-proposal.json`
- `docs/skills/research/R04-eh-game-theory.md`, `docs/skills/research/R04-sources.json`

## Revisions (2026-12-21, after peer review R03-reviews-R04)
- **F2 (blocking), fixed:** The base `loyal` profile no longer uses Fides as its payoff. Its order is now only "the key stays where it was offered". Profiles that read a stat as a reward are tested only as a symmetric pair of variants. The base finding moved from `ba` to `ab` (a horizon artefact). The old result is kept as the variant `loyal-reads-fides-as-reward`. DR-eh-game-theory-ex1 now asks the author (is the door attempt futile? does the kept key matter later?). It no longer proposes a reward. The proposal fixture now shows that a reward moves the dominance onto prayer (`DOMINATED: ab, bb`). Files changed: fixtures, the asset §4–§10, the worked example, rationale DR-02 and DR-04, and SKILL.md Procedure steps 6 and 10.
- **F3 (should-fix), fixed:** "defiant" was renamed "self-reliant". Both stat readers are now variants, including a `both-stat-readers` variant, which shows no dominance at all.
- **F4 (should-fix), fixed:** The replay table has a new row for rules edits between builds (rules are not in `contentVersion`, eh-psyche DR-03). SKILL step 8 now says determinism holds per rules build only.
- **F5–F8 (notes), done:** I now cite the full restore chain and my tampered-run probe. The clamp row notes that "+1" is still displayed at max. Provenance now points to `audit-psyche.mjs`. `ab` is presented as "unresolved until later content".
- **Test after revision:** `node --test .claude/skills/eh-game-theory/scripts/dominance-audit.test.mjs` → tests 11, pass 11, fail 0.
- **My review of R03:** `docs/skills/reviews/R04-reviews-R03.md`. No blocking items. G2–G5 are should-fix: the I5 restore check is weak, the Σ column, the "dominance" label on q1:a open, and the information note.
