# Rationale · eh-theology decision records

Format: [shared decision record](../../../../docs/skills/shared/decision-record.md). Source IDs: [sources.md](sources.md).

### DR-eh-theology-01 · One dossier row per source-in-scene, with fixed fields and R06 join key   (label: PROPOSAL)
- **What:** Shared artifact #4 is a Markdown key/value table per row (`row_id` + 19 fields), not one wide table.
- **Why:** Writers need to read one passage's chain (source → reading → belief → divergence → consequence) top to bottom; R06 appends philosophy without editing R05's columns.
- **Evidence:** FACT: R06 `philosophy-columns.md` expects a stable `row_id` join. INTERPRETATION: 20-column tables are unreadable in diffs.
- **How:** `assets/theology-dossier.starter.md`; R06 variant rows use `row_id#a`.
- **Alternative (second plausible design, rejected):** one CSV/JSON with all R05+R06 columns. Machine-friendly but hostile to Vietnamese prose cells and to review in Markdown; both skills would edit the same file and collide.
- **Cost / failure:** fields can drift between files. Mitigated by `scripts/check-dossier.mjs`.
- **Verification:** script exits 0 on the example, 1 on a row missing a field (test file).
- **Revisit when:** Core wants dossier data in `src/content/` or a tool needs JSON.

### DR-eh-theology-02 · The fictional institution never speaks with a real church's words   (label: PROPOSAL)
- **What:** Invented names, offices, formulas; no real sacramental formula verbatim; seal or absolution rules only when Core states them.
- **Why:** Prevents players reading the institution's abuses as claims about Catholics, Orthodox or Protestants, and keeps doctrinal claims checkable.
- **Evidence:** FACT: no theology canon exists (project-facts). FACT: traditions differ on who forgives and what must be named (R05-S11, S14, S15, S16).
- **Alternative:** a thinly veiled Catholic Church. Richer texture, but every scene becomes a claim about a real church.
- **Cost / failure:** less immediate recognizability. Failure: a writer copies a rite "for atmosphere".
- **Verification:** rubric R3; grep game text for known formula phrases before merge (manual).
- **Revisit when:** Core approves an institution bible.

### DR-eh-theology-03 · Trial imagery gate is mandatory and blocks   (label: PROPOSAL)
- **What:** Any trial/crowd/verdict content passes `trial-imagery.md` or stops.
- **Why:** The title points at a trial; Passion staging has a documented history of collective blame.
- **Evidence:** FACT: Nostra Aetate §4 (R05-S06); 1985 Notes IV.2 (R05-S07); ELCA 1994 (R05-S17). UNKNOWN: USCCB 1988 Criteria content (R05-S08 failed).
- **Alternative:** advisory warning only. Rejected: cheap to ignore and the harm is public.
- **Cost / failure:** some dramatic crowd scenes are cut. Failure: a coded antagonist without explicit labels; reviewer must check costume and names.
- **Verification:** rubric R7.
- **Revisit when:** S08 is read, or a Jewish-authored source on Passion staging is added (S22 failed).

### DR-eh-theology-04 · Keep two readings of John 19:5 and 19:19 open until a scene chooses   (label: PROPOSAL)
- **What:** Dossier rows D-jn19-01/02 carry reading A (display/mockery as power) and reading B (Johannine irony); a scene must pick one and record its agency effect.
- **Why:** The readings move agency to different characters; choosing silently changes who acts.
- **Evidence:** FACT: texts and footnotes (R05-S01, S02). INTERPRETATION: both readings.
- **Alternative:** fix B as the house reading. Rejected: makes the title a Christological claim the fiction may not want.
- **Verification:** rubric R9.
- **Revisit when:** Core writes the title's in-world meaning.

### DR-eh-theology-05 · `fides` "Đức tin" is the character's trust, not a virtue score   (label: PROPOSAL · PROTOTYPE)
- **What:** Describe `fides` as Eliora's trust in/relation to the institution; suggest Core consider "Niềm tin" or a glossary note.
- **Why:** "Đức tin" is the standard Vietnamese term for the theological virtue; +1 for kneeling reads as piety reward.
- **Evidence:** FACT: `src/content/psyche.ts:39, 64, 73`. INTERPRETATION: register of "Đức tin".
- **Alternative:** keep "Đức tin" and accept doctrinal resonance. Viable if Core wants it; then every delta needs a dossier row.
- **Cost:** a rename touches UI copy and tests (`src/app/psyche.test.ts:33`); not done by this skill.
- **Revisit when:** real content replaces the prototype.

### Failure scenarios
- Source page fails (S05, S08, S21, S22): record failed; do not cite content.
- Memory stat drifts into Augustine doctrine: route numbers to eh-psyche; cite Confessions X only for meaning.
- A user asks for a real-world pastoral judgment: stop; out of scope.

### Maintenance
Review the sources' triggers each time a new scene with scripture lands, when `psyche.ts` is committed or replaced, and when Core approves an institution bible.
