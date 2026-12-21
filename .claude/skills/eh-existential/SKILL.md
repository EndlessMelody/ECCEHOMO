---
name: eh-existential
description: >-
  Reconstruct the existential argument behind a character's choice in ECCEHOMO, locating each concept in a named work, translation and section (Kierkegaard Fear and Trembling, Sartre Being and Nothingness on bad faith, Beauvoir The Ethics of Ambiguity, Camus The Myth of Sisyphus). Use when a scene asks how free a character is, whether obedience or duty is an excuse, what a commitment costs, or how a character answers the absurd. Produces an argument map (premise, inference, objection, reply), a counterreading, labels-removed scene variants and philosophy columns for the shared dossier. Cues - bad faith, teleological suspension, serious man, absurd revolt, tu do va trach nhiem, nguy tin, viện cớ vâng phục. Not for Christian doctrine or scripture (use eh-theology), stat numbers (eh-psyche), prose beats (eh-story) or UI shortcuts. Việt - phân tích tự do, trách nhiệm và cam kết của nhân vật.
---

# eh-existential · Existential philosophy for character arguments

Advisory skill. It never grants write permission, never changes narrative content, stats or code by itself, and never promotes an interpretation to CANON. Repository facts: [project-facts](../../../docs/skills/shared/project-facts.md). Labels and record format: [decision-record](../../../docs/skills/shared/decision-record.md).

## When to use
- A scene or choice turns on **freedom, responsibility, excuse, commitment, the absurd or ambiguity** and someone needs the argument made explicit and fair.
- A character justifies a choice by an outside authority ("I was told", "it is my duty", "God asked") and the author wants to know what that excuse does philosophically and dramatically.
- An author wants Kierkegaard, Sartre, Beauvoir or Camus used accurately (work, translation, section) rather than as decoration.
- Reviewing whether a stat label (e.g. PROTOTYPE `fides`/`voluntas`) silently encodes a philosophical verdict.

## Do not use
- Scripture, doctrine, sin, confession, liturgy, a tradition's own claims → **eh-theology** (co-invoke when both apply, see step 6).
- Stat deltas, bounds, item states → **eh-psyche**. Branch prerequisites and merged-route facts → **eh-continuity**.
- Beat sheet, voice, subtext craft with no argument about freedom → **eh-story**. Incentives, dominance, replay exploits → **eh-game-theory**.
- Keyboard shortcuts, missing choice hotkeys, buttons, focus → **eh-vn-ui** / **eh-runtime**.
- A bare word ("faith", "will", "free", "key") is not enough: a variable named `voluntas` in CSS is not philosophy.

## Prerequisite checks
1. Canon status: read `docs/skills/shared/project-facts.md` §Narrative canon. If the subject is Eliora, the brass key or `fides/voluntas/memoria`, label every output **PROTOTYPE**. No canon exists; STOP and ask Core before calling any reading "what Eliora is".
2. Is there an actual choice with at least two live actions? If not, STOP: route to eh-story (there is no freedom question without an alternative).
3. Is a religious claim made in the scene's own terms (sin, grace, God's command)? If yes, plan to co-invoke eh-theology before writing the counterreading.
4. Check whether R05's dossier exists at `.claude/skills/eh-theology/assets/`. Consume it read-only; never edit it.

## Inputs and outputs
- **Input:** the choice (node/option ids or a prose description), the character's stated justification, the action alternatives and what each costs, and any author intent.
- **Output (one Markdown file per scene, from [assets/argument-map.starter.md](assets/argument-map.starter.md)):**
  1. Argument map: premise → inference → objection → reply, each premise labeled FACT / INTERPRETATION / PROPOSAL / UNKNOWN and tied to a source ID.
  2. Two-perspective contrast (at least Kierkegaard vs Sartre when commitment is in scope), stating where they differ.
  3. Counterreading that a competent reader could defend.
  4. Scene variants: the conflict as an **action and a cost**, written with philosophical labels removed.
  5. Philosophy columns appended to the shared dossier row (see [assets/philosophy-columns.md](assets/philosophy-columns.md)).

## Procedure
1. **State the choice in plain words.** Who acts, which actions are available, what each forecloses. If you cannot name a cost for each action, STOP and return to the author: the scene is not yet a choice.
2. **Name the excuse or commitment the character uses.** Quote the line or paraphrase it. Classify it: appeal to outside authority, appeal to nature/role ("I am the kind of person who…"), appeal to necessity, appeal to a higher purpose, or ownership ("I chose this").
3. **Locate concepts in works, not in an encyclopedia.** Use [references/concept-locator.md](references/concept-locator.md). Each concept gets work, translation and section (e.g. Sartre, *Being and Nothingness*, Part One ch. 2 "Bad Faith"). SEP may orient you but is cited as SEP, never as the philosopher's words. For Kierkegaard, attribute *Fear and Trembling* to **Johannes de Silentio** unless arguing about Kierkegaard's own view, and say so.
4. **Reconstruct the argument** in the starter's table: 2–4 premises, one inference, the strongest objection, a reply. Branch:
   - If the excuse appeals to an *institution or rule* → test Sartre (bad faith: facticity affirmed alone) and Beauvoir (serious man: an idol treated as given). Then test whether Kierkegaard's knight of faith fits; usually it does **not**, because Silentio's Abraham cannot shelter in the universal.
   - If it appeals to *God's direct command* → co-invoke eh-theology first; then compare Problema I–III with Sartre's denial of any external justification.
   - If the character rejects meaning altogether → Camus, "An Absurd Reasoning" (suicide, philosophical suicide, absurd freedom); note Camus rejected the existentialist label.
5. **Contrast two perspectives without equating them.** Write one sentence for what they share and at least two for where they diverge (absolute vs none; inwardness vs ontology; silence vs anguish). If your contrast says "both mean the same thing", STOP and redo it.
6. **Decide on theology co-invocation.** Co-invoke eh-theology when the scene speaks of sin, guilt before God, confession, grace or a sacred command (Christian guilt is not Sartrean bad faith: one presupposes a transcendent standard, the other is self-deception about freedom). Do **not** co-invoke when a secular speaker argues with Camus or Sartre in secular terms; adding theology would import a frame the speaker rejects.
7. **Write the counterreading.** The strongest reading in which the character is *not* in bad faith (or is not free). Keep both live unless Core decides; ambiguity is a design value here (Beauvoir).
8. **Translate into action and cost.** For each reading, write the gesture, line and consequence the player sees. Then delete every philosophical label (bad faith, absurd, knight, serious, authentic) and check the scene still shows the difference. If it does not, the argument lives only in the notes; revise the action, not the vocabulary.
9. **Audit the mechanics as text, not numbers.** If a stat label (e.g. leaving the key raises `fides`) asserts a verdict the counterreading disputes, write a PROPOSAL for eh-psyche/Core; never edit `src/content/psyche.ts`.
10. **Fill the philosophy columns** and save the file. Report open UNKNOWNs and questions for Core.

## Repository anchors
- `src/content/psyche.ts:35-76` · `psycheRules` (WIP, PROTOTYPE). `character: 'Eliora'` (l.36); stats `fides` Đức tin base 5, `voluntas` Ý chí base 4, `memoria` Ký ức base 3 (l.38-42); `brass-key` notes `held | left | spent` (l.44-52); memory `chapel` (l.55-59); decisions `q0.a` take key → `voluntas +1` (l.63), `q0.b` leave on altar → `fides +1` (l.64), `q1.a` open chapel requires key, fallback tries locked door → `voluntas +1` (l.67-72), `q1.b` kneel and pray → `fides +1` (l.73).
- `docs/skills/shared/project-facts.md` §Narrative canon: no canon; mock graph has no story.
- Shared dossier #4 owner: R05, `.claude/skills/eh-theology/assets/theology-dossier.starter.md` (read-only for this skill): fill its `phil_work_locator` / `phil_argument` fields; philosophy variants use row suffix `#a`.

## Verification
Review checks (no command; this skill writes prose). Apply [references/review-rubric.md](references/review-rubric.md). Expected results:
- Every concept row has work + translation + section; no page numbers unless read in a named edition.
- Kierkegaard rows name the pseudonym; SEP rows are labelled secondary.
- Kierkegaard vs Sartre contrast contains ≥2 stated differences.
- Labels-removed variant: `grep -niE "bad faith|mauvaise|absurd|knight of faith|serious man|authentic|ngụy tín|phi lý" <scene variant block>` returns nothing.
- Every PROTOTYPE subject is labeled; no line claims CANON.
- `git diff --stat` shows changes only in the scene file you were asked to write (and nothing under `src/`).

## Rollback
Outputs are standalone Markdown. Revert by deleting or `git checkout --` the scene file you wrote. No code, stats or content are touched by this skill; if a PROPOSAL was accepted elsewhere, roll that back through its own skill.

## Related skills
eh-theology (co-invoke for sin/guilt/command; owns dossier #4) · eh-story (beats, subtext) · eh-psyche (stat semantics) · eh-continuity (what a later line may assert) · eh-game-theory (player incentives vs character reasons).

## References
- [references/concept-locator.md](references/concept-locator.md) · open first: concept → work, translation, section, caution.
- [references/worked-example.md](references/worked-example.md) · open when drafting a scene: brass key, rejected vs improved, failure cases.
- [references/rationale.md](references/rationale.md) · open when someone challenges a rule of this skill.
- [references/review-rubric.md](references/review-rubric.md) · open when reviewing.
- [references/sources.md](references/sources.md) · source IDs R06-S01… and limits.
- [assets/argument-map.starter.md](assets/argument-map.starter.md) · clean starter. [assets/argument-map.eccehomo-example.md](assets/argument-map.eccehomo-example.md) · filled PROTOTYPE example. [assets/philosophy-columns.md](assets/philosophy-columns.md) · dossier extension.
