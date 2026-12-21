# eh-story · review rubric

Apply to a scene brief plus its draft lines. Each item is pass/fail. Any fail in R1–R5 blocks the scene; R6–R10 failures need a written reason to ship.

| # | Check | Pass | Fail |
|---|---|---|---|
| R1 | Canon labels | Every story fact in the brief has a label; CANON rows cite a committed Core-approved `docs/**.md`; PROTOTYPE facts are marked as such | An unlabeled fact, or CANON with no path (script E5) |
| R2 | No unapproved assertion | Lines assert only facts listed under "May assert" | A line states a past event, relation or motive that the bible marks UNKNOWN |
| R3 | Narrator reliability | Narration stays within the access in bible §4 (for the PROTOTYPE: external only) | Narration reports thoughts, memories or motives ("cô nhớ", "cô biết", "cô nói dối") |
| R4 | Beat completeness | Every beat row has want, obstacle, decision, cost, observable change; each Observable cell points at a draft line | Empty cell, bare "none" without a reason (script E2), or an Observable that no line shows |
| R5 | Merge safety | Lines after a merge are true on every incoming route | A merge line names branch-local state (who holds the key) → hand to eh-continuity |
| R6 | Says / believes / withholds | At least two variants (three for the hard test); believes never appears on screen; each variant's tell fits its belief | Variants differ only in wording; or a belief is spoken aloud |
| R7 | Ambiguity preserved | The cold reader cannot settle the gated question; they can name two readings | The reader answers it confidently, or cannot answer want/avoid/cost |
| R8 | Exposition removed | Brief §6 lists removed lines, reasons and replacements, plus reader name/date and answers | No record, or "pass" claimed without a human reader |
| R9 | Graph fit | Every line has a non-empty speaker (`NAR` for narration, script E4); no line is only "…"; no timed-pause cue is relied on; choice labels are verb + object and are not repeated verbatim by the next line | Empty speaker, ellipsis-only silence, a label that asserts an interior ("Nói dối") |
| R10 | Spoiler surfaces | Choice labels, outcome labels, the first lines likely to be a save excerpt, and Psyche notes reveal nothing gated (bible §8) | A surface states what the scene withholds |
| R11 | Voice | Each speaker matches bible §5 (pronouns, sentence habits, words she never uses) | Eliora names her own feelings with abstract nouns in a hide scene; pronoun shift without a payoff row |
| R12 | Handoffs | Theology, philosophy, stat and item effects are routed to eh-theology / eh-existential / eh-psyche; nothing in `src/` was edited by this skill | A stat or item change is written into content without eh-psyche, or `psyche.ts` is edited |
| R13 | State-changing choices | Every scene choice either changes no Psyche state, or changes only states eh-psyche has defined, and the next choices that read them were checked | An option moves an item to a state `psyche.ts` does not have (e.g. the key handed over) |

Mechanical pre-check (expected: exit 0, then human review of R2, R3, R6, R7, R11):
```
node .claude/skills/eh-story/scripts/check-scene-brief.mjs <brief.md>
```
Run with `--strict` before sending to Core: exposition warnings (W1) then fail the check.
