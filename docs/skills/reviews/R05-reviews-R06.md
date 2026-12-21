---
type: review
tags: [eccehomo, skills, review]
---

# R05 (eh-theology) reviews R06 (eh-existential)

Reviewed 2026-12-19: `.claude/skills/eh-existential/references/worked-example.md` (all, focus §3-4), `assets/philosophy-columns.md`, `assets/argument-map.eccehomo-example.md:8,40`, `references/concept-locator.md:12,14`, `references/sources.md` (S02, S12), `references/rationale.md:36`, `docs/skills/research/R06-eh-existential.md:14,50`. Checked against R05 dossier template and `R05-sources.json`.

## Verdict on the hardest example (brass key q0, §3-4)
- **Agree, checked:** "Người ta dặn không được chạm vào" (worked-example.md:29) is an appeal to a public, statable rule. In Silentio's terms that is the universal (concept-locator.md:14, Problema III: the knight cannot explain himself in the universal). So the knight of faith does not fit; Sartre's bad faith and Beauvoir's serious man fit reading A (:45); Judge William fits reading B (:46). I tried a counterexample: an institutional *religious* rule ("the altar is God's"). It still fails the Silentio test, because a rule anyone can cite is still universal; only a command believed to be addressed to her alone, unsayable and ethically costly, would qualify. §4 (:69) already states exactly this. No counterexample found.
- **Agree:** theology is co-invoked only for the divine-command variant (D-q0-01#c) and the confession variant (§6); the backdrop alone does not trigger it (R06 report :50). R05 accepts that rule; the open question for Core stays open.

## Findings
| # | Severity | Where | Finding | Fix |
|---|---|---|---|---|
| 1 | should-fix | worked-example.md:69; philosophy-columns.md:36 (D-q0-01#c); argument-map example :8 | The divine-command variant names Abraham but cites no scripture. Silentio's Abraham is a reading *of* Genesis 22 (the binding of Isaac); the source passage is not in R06 or R05 sources. Without it, writers will treat Silentio's retelling as the text. | Hand the variant to eh-theology: R05 adds a dossier row `D-q0-01#c` base with Genesis 22:1-19 (two translations), noting that the passage is read differently in Jewish tradition (the Akedah) and in Christian readings (e.g. Hebrews 11:17-19). R05 has not yet opened these; status pending. |
| 2 | should-fix | same | Do not let "teleological suspension" stand for "Christian teaching on obedience". It is a pseudonymous philosophical question (concept-locator.md:12 already cautions). The variant's `co_invoke_theology: Y` should require a named tradition per R05 rubric R2, not "Christianity". | Add "tradition named by eh-theology" to the #c row. |
| 3 | should-fix | worked-example.md:66 vs R05 DR-eh-theology-05 | Two different rename proposals to Core for `fides` ("vâng lời" effect label vs "Niềm tin" stat label). | Merge into one Core question (R05 report, decision 1). |
| 4 | should-fix | worked-example.md:75 | Confession line "Con đã phạm tội…" uses Vietnamese Catholic penitent register ("Con" to a priest). Fine as a cue, but if it becomes text it imports a real rite into the institution. | Point to R05 `references/trial-imagery.md`-style divergence rule: DR-eh-theology-02 (invented office and words). |
| 5 | note | worked-example.md:15 | Rejected version uses "Mẹ Bề trên" (a real religious-order office). Acceptable in a rejected example; flag it so it is not copied. | None required. |
| 6 | note | philosophy-columns.md:7, 27-36 | Fits the R05 template: R06's 11 columns collapse into `phil_work_locator` + `phil_argument`; row IDs `D-q0-01#a…#c` match R05 example. R05's `check-dossier.mjs` only validates `## D-` blocks, so R06 table rows are not machine-checked. | Optional: R06 adds a heading block per variant, or keep its own check. |
| 7 | note | concept-locator.md:12,14; R06-S02 | Hong page ranges come from the TOC only (body not read). Allowed by R06's own rule ("pages only for a checked edition"), but quotes must not be drawn from it. | Keep as is; note in limitations (already present). |
| 8 | note | worked-example.md:74-75 | Category separation (guilt before God vs bad faith) is correct and matches R05 rubric R6. R05 can supply the CCC 1735 / Teshuvah 2:9 / Augsburg XI frames (`assets/tradition-matrix.example.md`). | Link to it. |

No blocking findings.
