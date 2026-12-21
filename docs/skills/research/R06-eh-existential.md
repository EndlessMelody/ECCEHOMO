---
type: research-report
tags: [eccehomo, skills, research, R06]
---

# R06 · eh-existential · return object

## ID and scope
- **ID:** R06 · skill `eh-existential` · researched 2026-12-18 on `feat/p-005-living-cathedral`.
- **Scope:** reconstruct existential arguments behind a character's choice (freedom, responsibility, excuse/bad faith, commitment, the absurd, ambiguity) from located primary works; produce argument map, counterreading, labels-removed scene variants and philosophy columns for dossier #4.
- **Non-goals:** scripture/doctrine (eh-theology), stat numbers (eh-psyche), beat craft (eh-story), incentives (eh-game-theory), UI/shortcuts (eh-vn-ui, eh-runtime). Writing canon. Editing `src/`.

## Existing overlaps
- eh-theology (R05): owns shared artifact #4; co-invoke for sin, guilt before God, grace, divine command. R06 only appends columns (`.claude/skills/eh-existential/assets/philosophy-columns.md`). Reconciled 2026-12-19 with R05's `theology-dossier.starter.md`: R06 fills its `phil_work_locator` and `phil_argument` fields and uses `#a` row suffixes.
- eh-story (R01): subtext and beats; R06 supplies the argument and the cost, R01 the prose.
- eh-psyche (R03): R06 raises PROPOSALs about stat semantics (`fides +1` on leaving the key), never edits numbers. Matches R03's test "Faith is not a universal moral score".
- eh-game-theory (R04): player incentives vs character reasons; keep separate.
- Installed plugin skills: `product-management:brainstorm`, `deep-research` are generic; none covers located philosophy for fiction.

## Checked files and symbols
- `src/content/psyche.ts:35-76` `psycheRules` (WIP, PROTOTYPE): l.36 `character: 'Eliora'`; l.38-42 stats (`fides` 5, `voluntas` 4, `memoria` 3); l.44-52 `brass-key` notes; l.55-59 memory `chapel`; l.63 `q0.a` voluntas +1 held; l.64 `q0.b` fides +1 left; l.67-72 `q1.a` requires key, fallback voluntas +1; l.73 `q1.b` fides +1.
- `docs/skills/shared/project-facts.md` §Narrative canon (no canon); `docs/skills/shared/decision-record.md` (labels, DR format, contradictory evidence).
- `docs/skills/research/topics-kit.md` R06 block (l.62-74); `master-prompt-kit.md` §C, §E.

## Sources
| ID | Source | Status | Role |
|---|---|---|---|
| R06-S01 | SEP Kierkegaard §1, §3.1-3.3.1 | checked | pseudonym caution; FT structure; Judge William |
| R06-S02 | Kierkegaard, *Fear and Trembling*, tr. Hong, Princeton 1983 (TOC) | checked (TOC) | primary locator: Problemata I-III |
| R06-S03 | SEP Sartre §4.1, §4.2, §5-6 | checked | bad faith, situated freedom, later revision |
| R06-S04 | Sartre, *Being and Nothingness*, tr. Richmond, Routledge 2018 (TOC) | checked (TOC) | primary locator: Part One ch. 2 |
| R06-S05/S06 | Beauvoir, *The Ethics of Ambiguity* Parts I-II (MIA) | checked | primary: ambiguity, serious man |
| R06-S07 | SEP Beauvoir §2, §5, §7 | checked | typology; self-critique |
| R06-S08 | Camus, *The Myth of Sisyphus*, tr. O'Brien 1955 (IA text) | checked | primary: "An Absurd Reasoning", philosophical suicide |
| R06-S09 | SEP Camus (Aronson) §3 | checked | objection to Camus |
| R06-S10 | SEP Existentialism §4-5, §7 | checked | K vs Sartre; critique of abstract freedom |
| R06-S11 | SEP Merleau-Ponty §3 | checked | **serious objection** to radical freedom |
| R06-S12 | IJKR 2025 note on translating Problema I | pending | translation caution (headings only) |
| R06-S13 | Brandeis Camus PDF | failed (TLS) | replaced by S08 |

Primary texts: S02, S04 (TOC level), S05, S06, S08 (text). Counterpositions: S11 (Merleau-Ponty on freedom), S09 §3.5 (Camus's sleight of hand), S01 §1 (pseudonymity), S07 §7 (Beauvoir's self-critique).

## Second plausible design (rejected)
A "philosopher lens" verdict table (choice → Sartre: bad faith / Kierkegaard: faith / Camus: suicide). Fast and routable, but yields verdicts not arguments, collapses vocabularies, fails the labels-removed test and invites encyclopedia-as-author errors. Details: `.claude/skills/eh-existential/references/rationale.md`.

## Unsupported assumption
That the 2018 Richmond and 1956 Barnes translations both title the chapter "Bad Faith" with equivalent content. Only Richmond's TOC was checked; Barnes's TOC was seen only in a search snippet (not cited).

## Hard edge case
A believer who argues in secular terms (e.g. Eliora defends leaving the key with no mention of God, but the setting is a cathedral). Co-invoke theology? Rule chosen: only when the scene itself makes a doctrinal claim (sin, grace, divine command); the backdrop alone does not count. A reviewer could argue institutional rules in a church are inherently theological; this is left as an open question for Core.

## What would change the recommendation
- Canon defining Đức tin as institutional obedience (then the PROPOSAL about `fides +1` is moot).
- R05's dossier using different column names (rename the join columns).
- S12's full text showing the Hong rendering of Problema I misleads on intention (then prefer another translation for quotes).
- Core approving a philosopher character (then labels may appear in that character's speech).

## Unresolved decisions for Core
1. What Đức tin (`fides`) measures: personal faith, obedience, trust? (decides the `q0.b` PROPOSAL)
2. Who, if anyone, forbids the key in canon?
3. Is a divine-command variant wanted (requires eh-theology)?
4. Project-wide preferred translations (Hong vs Hannay for FT; Barnes vs Richmond for B&N).

## Confidence
| Claim cluster | Confidence |
|---|---|
| Section locators (FT Problemata, B&N Part One ch. 2, EoA Parts I-II, Myth "An Absurd Reasoning") | high |
| Paraphrases of bad faith / serious man / philosophical suicide | med-high (B&N via SEP, not chapter text) |
| Kierkegaard vs Sartre contrast | med-high |
| Merleau-Ponty objection | med (via SEP only) |
| Co-invocation boundary | med (design judgment) |
| Scene variants work dramatically | low-med (needs blind reader test) |

## Negative triggers (must NOT route to eh-existential)
1. "Add a missing keyboard shortcut for choices" / "Thêm phím tắt cho lựa chọn"
2. "Recolor the faith meter" / "Đổi màu thanh Đức tin"
3. "Explain John 19:5 Ecce homo in context" → eh-theology
4. "Increase voluntas by 2 when taking the key" / "tang voluntas khi cam chia khoa" → eh-psyche
5. "Check the key is not mentioned after it was returned" → eh-continuity
6. "Find the dominant strategy in the betrayal branch" → eh-game-theory
7. "Viết lại câu thoại cho mượt hơn" (no freedom argument) → eh-story

## Positive triggers (must route to eh-existential)
1. "Eliora tự do đến đâu khi viện cớ vâng phục?"
2. "Is the character in bad faith when she says she had no choice?"
3. "eliora co ngụy tín khong khi noi chi lam theo lenh" / "nhan vat co tu do va trach nhiem khong"
4. "Compare Kierkegaard and Sartre on commitment for this scene"
5. "Write a secular monologue that argues against Camus's Sisyphus"
6. "Phân tích lựa chọn để lại chìa khóa theo Beauvoir: người nghiêm trọng?"
7. "Does obeying the rule make her a knight of faith?"

## Files written
- `.claude/skills/eh-existential/SKILL.md`
- `.claude/skills/eh-existential/references/{concept-locator,sources,rationale,worked-example,review-rubric}.md`
- `.claude/skills/eh-existential/assets/{argument-map.starter,argument-map.eccehomo-example,philosophy-columns}.md`
- `docs/skills/research/R06-eh-existential.md`, `docs/skills/research/R06-sources.json`
- No scripts (a grep check suffices; no deterministic automation of value).
