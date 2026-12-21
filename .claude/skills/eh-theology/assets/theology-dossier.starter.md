# Theology / philosophy dossier · clean starter (shared artifact #4)

Owner: eh-theology (R05). Consumer: eh-existential (R06) fills the `phil_*` fields or keeps its own table keyed by `row_id`.
One row = one religious source or motif as used in one scene or choice. Copy a block, fill every field, never delete a field: write `n/a + reason` or `pending R06`.

Rules
- `row_id` = `D-<scene or node>-<nn>` (e.g. `D-q0-01`). Philosophy variants of the same row use a suffix: `D-q0-01#a`. Never renumber.
- `layer` is one of: scripture · doctrine · scholarship · practice · character-belief · invented-ritual.
- Every interpretive field starts with its label: FACT, INTERPRETATION, PROPOSAL, UNKNOWN. Add PROTOTYPE when it touches the Psyche script.
- `sources` lists IDs from `references/sources.md` (R05-Snn) or a peer's (R06-Snn).
- `blame_gate` is required for any trial, crowd, verdict or "who killed" content: PASS / FAIL / n/a, per `references/trial-imagery.md`.
- Run `node .claude/skills/eh-theology/scripts/check-dossier.mjs <file>` before handing off.

---

## D-<scene>-01 · <short title>

| Field | Value |
|---|---|
| row_id | D-<scene>-01 |
| scene_or_node | |
| layer | |
| source_passage | |
| witness_translation | |
| genre_horizon | |
| interpretation | |
| counterreading | |
| agency_effect | |
| tradition_notes | |
| character_belief | |
| fictional_divergence | |
| playable_consequence | |
| blame_gate | |
| risk_flags | |
| sources | |
| phil_work_locator | pending R06 |
| phil_argument | pending R06 |
| status | draft |

Field guide (delete nothing; this list is reference only)
- `source_passage`: book chapter:verse, document §, or "invented" for the institution's own rite.
- `witness_translation`: Greek/Latin witness + at least two translations with sigla (e.g. NRSVUE, VIE1925) when wording matters.
- `genre_horizon`: genre (gospel narrative, catechism, confession of faith, code of law) and the historical horizon (date, community, audience).
- `agency_effect`: how this reading changes who acts, who decides and who bears the result in the scene.
- `tradition_notes`: one line per tradition with a sourced position; "no sourced position" otherwise.
- `character_belief`: what the character believes, marked as belief, not doctrine.
- `fictional_divergence`: how the fictional institution differs from every real church named in `tradition_notes`.
- `playable_consequence`: action → visible cost; numbers go to eh-psyche.
