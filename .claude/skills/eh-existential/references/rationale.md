# Rationale · eh-existential

Format: [decision-record](../../../../docs/skills/shared/decision-record.md). Source IDs in [sources.md](sources.md).

### DR-eh-existential-01 · Locate every concept in a work, translation and section   (label: PROPOSAL)
- **What:** No concept enters an argument map without work + translation + section; SEP is cited as SEP.
- **Why:** Authors otherwise attribute encyclopedia summaries or pseudonymous voices to the philosopher, and scenes inherit errors (e.g. "Kierkegaard says obey").
- **Evidence:** FACT · SEP Kierkegaard §1 warns against crediting pseudonymous views to Kierkegaard (S01). FACT · Hong TOC gives section titles for Problemata I-III (S02). FACT · Richmond TOC places "Bad Faith" in Part 1 ch. 2 (S04). INTERPRETATION · the commonest misuse in fiction is treating Silentio's Abraham as a model of obedience.
- **How:** Fill the locator column from [concept-locator.md](concept-locator.md); unknown → write UNKNOWN.
- **Alternative:** Allow SEP-only citations. Faster, but blurs secondary/primary and cannot survive a reviewer asking "where does he say that?".
- **Cost and failure case:** Slower drafting; locators may be edition-specific (page ranges only valid for Hong 1983).
- **Verification:** Rubric R1-R3 pass.
- **Revisit when:** A translation decision is made project-wide (Core), or S12 shows Problema I is mis-rendered in Hong.

### DR-eh-existential-02 · Translate every argument into an action and a cost, then remove the labels   (label: PROPOSAL)
- **What:** A scene variant must show the alternative the character declined and what it cost, and must pass a labels-removed grep.
- **Why:** Players experience choices, not doctrines. A named concept in dialogue ("ngụy tín") asserts the verdict and kills ambiguity.
- **Evidence:** FACT · psyche.ts:57, 63-72 already gives a concrete cost (chapel memory locked without key). INTERPRETATION · Beauvoir's insistence on ambiguity (S05) supports keeping two readings live. PROPOSAL · the grep list is a proposed check, calibrate by adding Vietnamese terms authors actually use.
- **How:** Procedure steps 1, 7, 8 in SKILL.md.
- **Alternative:** Allow characters who are philosophers to name concepts. Kept as an exception: if a character is established (by Core) as a scholar, labels may appear in *their* mouth, but the cost must still be dramatized.
- **Cost and failure case:** Subtle scenes can be under-read; mitigation is the reviewer test in worked-example §3.
- **Verification:** grep returns 0; blind reviewer names alternative and cost.
- **Revisit when:** Canon introduces a philosopher character.

### DR-eh-existential-03 · Compare, never equate, Kierkegaard and Sartre on commitment   (label: PROPOSAL)
- **What:** Contrast must state ≥1 shared point and ≥2 differences.
- **Why:** "Existentialism" is often treated as one doctrine; Kierkegaard's commitment is relation to an absolute, Sartre's freedom admits no external justification (S10 §5.3, §5.6).
- **Evidence:** FACT · SEP Existentialism contrasts knight of faith with Sartre's "no excuses" (S10). FACT · Camus rejected the label and attacked Kierkegaard's leap (S08, S09).
- **How:** Template row "Contrast".
- **Alternative:** A single "existentialist reading". Rejected: falsifies the sources.
- **Cost and failure case:** Longer maps; risk of caricature in the other direction (overstating opposition). Mitigation: the shared-point line is mandatory.
- **Verification:** Rubric R5.
- **Revisit when:** never without new sources.

### DR-eh-existential-04 · Co-invocation boundary with eh-theology   (label: PROPOSAL)
- **What:** Co-invoke eh-theology for sin, guilt before God, confession, grace or divine command; do not co-invoke for secular arguments with Camus/Sartre.
- **Why:** Christian guilt presupposes a transcendent standard; bad faith is self-deception about freedom. Merging them misreads both. Conversely, a secular critique of Camus does not need theology and would be distorted by it.
- **Evidence:** FACT · Beauvoir frames her ethics as an answer without an external absolute (S05, S07 §5). FACT · Camus criticises the transcendent leap (S08). FACT · R05's starter reserves `phil_work_locator` and `phil_argument` for this skill (`.claude/skills/eh-theology/assets/theology-dossier.starter.md`).
- **How:** SKILL.md step 6; philosophy-columns "Co-invoke theology?" column.
- **Alternative:** Always co-invoke for any religious setting (the game is set in a cathedral). Rejected: a cathedral backdrop is not a theological argument; would over-trigger.
- **Cost and failure case:** Edge case of a believer who argues in secular terms: co-invoke only if the scene makes a doctrinal claim.
- **Verification:** Rubric R8.
- **Revisit when:** R05 publishes dossier #4; reconcile column names.

### DR-eh-existential-05 · Mechanics are audited as text, changed only by proposal   (label: PROPOSAL)
- **What:** If a stat name asserts a philosophical verdict (e.g. `q0.b` → `fides +1`), write a PROPOSAL to eh-psyche/Core.
- **Why:** Stats are read by players as judgments; a number can silently settle what the scene leaves open.
- **Evidence:** FACT · psyche.ts:64. FACT · project-facts: PROTOTYPE, not canon; skills must not change narrative content.
- **Alternative:** Edit the label directly. Rejected: outside this skill's authority; crosses eh-psyche ownership.
- **Verification:** `git diff --stat -- src/` empty after a run.
- **Revisit when:** Core defines what Đức tin measures.

## Second plausible design (rejected)
**A "philosopher lens" catalog**: a table mapping each choice to a verdict per philosopher ("Sartre: bad faith; Kierkegaard: faith; Camus: suicide"). It is fast and easy to route, and authors like checklists. Rejected because (1) it produces verdicts, not arguments, contradicting the ambiguity the brief asks to preserve; (2) it collapses vocabulary differences (the same act is not "the same thing under three names"); (3) it invites encyclopedia-as-author errors; (4) it gives no action or cost, so it fails the labels-removed test. The argument-map design costs more time per scene but produces something a reviewer can dispute line by line.

## Failure scenarios to watch
- Pseudonym flattening ("Kierkegaard says…" for a Silentio claim).
- Radical-freedom overreach: writing as if Eliora could choose anything, ignoring Merleau-Ponty's objection (S11) and Sartre's own situated freedom (S03 §4.1).
- Theology leakage into a secular monologue.
- Numeric verdict: stat label overrides the scene's ambiguity.
