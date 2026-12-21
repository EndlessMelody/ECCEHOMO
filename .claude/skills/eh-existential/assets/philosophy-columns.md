# Philosophy columns · extension of shared artifact #4 (theology/philosophy dossier)

Shared artifact #4 is **owned by R05 (eh-theology)** at `.claude/skills/eh-theology/assets/`. Its base columns, per the master kit §E, are: *source passage · interpretation · counterreading · character belief · fictional divergence · playable consequence*. This file does **not** edit R05's folder. It defines extra columns that eh-existential appends to a dossier row (or keeps alongside it, keyed by the same row ID) when a philosophical argument is in scope.

**Reconciled with R05's starter** (`.claude/skills/eh-theology/assets/theology-dossier.starter.md`, read 2026-12-19): R05's row has two fields reserved for this skill, `phil_work_locator` and `phil_argument`, and philosophy variants of a row take a suffix (`D-q0-01#a`, never renumbered). Mapping:
- `phil_work_locator` ← `work_locator` (+ `voice`).
- `phil_argument` ← one line: `concept_own_terms`; `premise_inference`; objection → reply; `co_invoke_theology`. Prefix with its label (INTERPRETATION / PROPOSAL) and PROTOTYPE where relevant.
- The remaining columns below (contrast, action_and_cost, labels_removed_line) live in this skill's own table keyed by the same `row_id`; `action_and_cost` feeds R05's `playable_consequence` but does not overwrite it.
- Row IDs below use the `#a/#b/#c` suffix so they never collide with R05's theology rows for `q0`.

## Extra columns (eh-existential side)
| Column | Meaning | Rule |
|---|---|---|
| `row_id` | Same ID as the R05 dossier row | Join key; never renumber R05's rows |
| `work_locator` | Work · translation/edition · section title | Required; pages only for a checked edition |
| `voice` | Who holds the view (author or pseudonym, e.g. Johannes de Silentio) | Required for Kierkegaard |
| `concept_own_terms` | The concept in the author's vocabulary (bad faith, teleological suspension, serious man, absurd) | Never in the scene text itself |
| `premise_inference` | 1-2 lines: premise → inference | Label INTERPRETATION |
| `strongest_objection` | Named objection with source ID | Required |
| `reply` | Best reply available | May be "none convincing" |
| `contrast` | Shared point + ≥2 differences with the other perspective | Required when commitment is in scope |
| `action_and_cost` | The visible act and what it forecloses | Required |
| `labels_removed_line` | One line of the scene with no philosophical labels | Must pass the grep |
| `co_invoke_theology` | Y/N + reason | Y for sin/guilt/grace/divine command; N for secular critique |

## Clean starter row
| row_id | work_locator | voice | concept_own_terms | premise_inference | strongest_objection | reply | contrast | action_and_cost | labels_removed_line | co_invoke_theology |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

## Filled ECCEHOMO rows (PROTOTYPE, brass key `q0`)
| row_id | work_locator | voice | concept_own_terms | premise_inference | strongest_objection | reply | contrast | action_and_cost | labels_removed_line | co_invoke_theology |
|---|---|---|---|---|---|---|---|---|---|---|
| D-q0-01#a | Sartre, *Being and Nothingness*, Part One ch. 2 "Bad Faith" (Richmond 2018 / Barnes 1956) via SEP Sartre §4.2 (R06-S03, S04) | Sartre | bad faith: facticity affirmed alone | She lifted the key and could act; citing an anonymous rule hands the decision to "them" → reading A: excuse | Freedom is situated and not total (Merleau-Ponty via SEP §3, R06-S11); she may lack real options in the institution | The scene shows the door unguarded: the option was real even if costly | Silentio: faith beyond the universal vs Sartre: no external justification at all; Silentio's faith is unreadable, Sartre's bad faith is self-deception | Leaves key → chapel memory of mother stays locked | "Người ta dặn không được chạm vào." | N (unless the rule is said to be God's) |
| D-q0-01#b | Beauvoir, *The Ethics of Ambiguity*, Part II "Personal Freedom and Others" (MIA text, R06-S06) | Beauvoir | serious man; idol | Treating the institution's rule as a given value is seriousness → she sacrifices her own (and her mother's remembered) claim to it | Reading B: she may hold the rule as hers, chosen; seriousness is about denying freedom, not about the ends (S06) | Test needed: a later beat where she reaffirms or revises the rule knowingly | — | Same cost; a later scene can let her choose the rule again, knowingly | "Cô đặt nó lại, đúng vào vết bụi cũ." | N |
| D-q0-01#c | Kierkegaard (Johannes de Silentio), *Fear and Trembling*, Problema I & III (Hong 1983, pp. 54-67, 82-120; R06-S02) | Johannes de Silentio | teleological suspension; silence | Only if her reason is unsayable and tied to a believed divine command does the Abraham frame apply → it does not apply to "they told me" | Camus: the leap is philosophical suicide (*Myth of Sisyphus*, "Philosophical Suicide", R06-S08) | Camus's charge is polemical; SEP notes generalizations (S09) | as D-q0-01 | (variant only) she leaves the key and refuses to explain, even to herself | "Cô không trả lời." | **Y** (divine command and its tradition must be sourced by eh-theology) |
