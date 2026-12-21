# Review rubric · eh-theology output

Apply to every dossier row, matrix row or scene review. Each item PASS or FAIL; any FAIL blocks hand-off.

| # | Check | PASS when | FAIL when |
|---|---|---|---|
| R1 | Layer named | Row says scripture / doctrine / scholarship / practice / character-belief / invented-ritual | Mixed or missing |
| R2 | Tradition named | Each doctrinal claim names a church/text (e.g. CCC 1735; Augsburg XI) | "Christians believe", "the Church says" without a name |
| R3 | Fiction divergence | `fictional_divergence` states how the institution differs; no real formula verbatim | Institution presented as a real church, or real rite copied silently |
| R4 | Translation | Wording-sensitive verse compared in ≥2 translations with sigla | Single paraphrase from memory |
| R5 | Stat meaning | Faith-type stat described as the character's trust/relation, PROTOTYPE marked; numbers deferred to eh-psyche | Stat reads as holiness score or doctrinal verdict |
| R6 | Guilt vs responsibility | Felt guilt and imputability/repair written separately, each with a frame | One collapses the other ("forgiven, so not responsible") |
| R7 | Trial gate | `blame_gate` PASS or n/a with reason; `trial-imagery.md` items 1-6 met | Crowd, blood cry, inherited guilt, people-group coding |
| R8 | Labels and sources | Every interpretive field labeled; every source ID exists in `sources.md` with status checked | Unlabeled reading; cited failed source; invented locator |
| R9 | Counterreading | At least one counterreading and its agency effect | Single reading presented as the meaning |
| R10 | Canon | Nothing promoted to CANON; open questions marked UNKNOWN for Core | Plot or institution fact asserted |
| R11 | Peer hand-off | R06 fields present (`pending R06` allowed); key `row_id` stable | Fields dropped or rows renumbered |
| R12 | Script | `check-dossier.mjs` exits 0 | Nonzero exit |
