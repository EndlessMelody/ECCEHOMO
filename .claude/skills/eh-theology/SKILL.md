---
name: eh-theology
description: >-
  Source and check theology and religious symbolism in ECCEHOMO writing. Use when a scene, choice label or stat leans on scripture (John 19, Ecce homo, the title on the cross), doctrine, liturgy or a sacred motif (cross, key, rose window, confession, altar), when guilt is weighed against responsibility in a confession scene, when a trial or crowd image risks collective blame on Jews, or when the fictional institution's rite must stay apart from a real church. Produces a theology dossier row (passage, translation, reading, counterreading, belief, fictional divergence, consequence), a tradition matrix and a motif register. Cues - Nostra Aetate, sacrament of penance, xung toi, tòa giải tội, mặc cảm tội lỗi. Not for philosophy of freedom (use eh-existential), stat numbers (eh-psyche) or glass and shader tint (eh-vn-ui, eh-performance). Kiểm chứng Kinh Thánh, giáo lý và biểu tượng tôn giáo.
---

# eh-theology · Scripture, doctrine and sacred motif, sourced and kept fictional

Advisory procedure. It never grants write permission and never makes anything CANON. Core (Melody) decides.

## When to use
- A line, label, stat or environment state quotes or alludes to scripture, a creed, a sacrament or a liturgical object.
- A scene stages a trial, a display before a crowd, a public label, a confession, an absolution or a vow.
- Someone asks "does this mean X in Christianity?" or "can the institution do Y?"; the answer must name **which** tradition.
- Before R06 (eh-existential) adds philosophy columns to the shared dossier (artifact #4, owned here).

## Do not use
- Freedom, bad faith or commitment arguments without a religious source → **eh-existential**.
- Values, bounds and transitions of `fides / voluntas / memoria` or `brass-key` → **eh-psyche**. This skill says what a stat *means*, never its numbers.
- Prose rhythm, voice, beat order → **eh-story**. Who knows what after a merge → **eh-continuity**.
- Rose-window glass tint, shader damage or candle light → **eh-vn-ui** / **eh-performance**. The `absolution` and `betrayal` moods in `src/stage/cathedral/states.ts` are palette names; do not theologize code identifiers.
- Personal pastoral or spiritual advice for a real person. Stop and say this is a writing aid.

## Prerequisite checks
1. Read `docs/skills/shared/project-facts.md` (canon status) and `docs/skills/shared/decision-record.md` (labels).
2. Confirm canon: no approved narrative canon exists; the Psyche script (`Eliora`, `brass-key`, `fides`) is **PROTOTYPE**. No theology for the fictional institution exists. If a request assumes one, mark it UNKNOWN and ask Core.
3. Have the exact scene text or label. No text → work at motif level only and say so.

## Inputs and outputs
- **In:** scene text or choice label (Vietnamese), the node/option id if any, the intended effect, the motif list.
- **Out:** one or more dossier rows (`assets/theology-dossier.starter.md` format), tradition-matrix rows, motif-register rows, a risk note for trial imagery, and decision records (DR-eh-theology-nn) for any rule. Every claim carries a label (FACT, INTERPRETATION, PROPOSAL, UNKNOWN; PROTOTYPE where relevant) and a source ID `R05-Snn`.

## Procedure
1. **Classify the layer** of each religious element: scripture · doctrine (whose?) · scholarship · liturgy/practice · character belief · invented ritual. If it is invented, say so in the row and stop treating it as any real church's teaching.
2. **Locate the source.** Name tradition, passage, textual witness (Greek/Vulgate), translation, genre, historical horizon. Compare at least two translations when wording matters (see `references/passage-notes.md`). Not verifiable from an opened source → UNKNOWN, do not paraphrase from memory.
3. **Read in context.** For John 19 read 18:28–19:22 as one unit. Write the main INTERPRETATION and at least one counterreading; state how each changes the character's agency.
4. **Run the tradition matrix** (`assets/tradition-matrix.example.md`). Fill only the traditions that have a sourced position; never let one denomination speak for "Christians".
5. **Trial and crowd gate.** If the scene has a trial, a crowd, a blood cry, a "people who killed" line, or the word *the Jews / người Do Thái / dân Giu-đa*: apply `references/trial-imagery.md`. Any FAIL → STOP and return a revision, not text.
6. **Separate guilt from responsibility.** For confession scenes, write the character's felt guilt, the imputability frame of one named tradition (e.g. Catholic CCC 1735), and an alternative frame (e.g. Maimonides Teshuvah 2:9 restitution). The game must not declare which is true.
7. **Fictional divergence.** State how the institution differs from every real church (name, rite, office, vestment, formula). Default: invented terminology; no real sacramental formula verbatim; no real seal-of-confession rules applied as institutional law unless the divergence is stated.
8. **Playable consequence.** Turn the reading into an action and a visible cost. If it would change stats, items or branching, hand the numbers to eh-psyche and the continuity to eh-continuity.
9. **Motif check** against `assets/motif-register.example.md`. A motif's meaning is INTERPRETATION unless a source fixes it.
10. **Hand-off.** Leave the R06 columns as `pending R06` (join key `row_id`). Record decisions in DR format. STOP if a reading would need CANON; ask Core one targeted question.

Fallback: a source fails to load → record `status: failed` in `docs/skills/research/R05-sources.json`, use a credible alternative, and lower confidence.

## Repository anchors
- `src/content/psyche.ts:39` `fides` label "Đức tin" (PROTOTYPE); `:64` "Để chìa khóa lại trên bàn thờ"; `:73` "Quỳ xuống cầu nguyện"; `:48-50` brass-key notes; `:55-58` memory `chapel`.
- `src/contracts/view.ts:156` `EnvironmentMood` = innocence | doubt | revelation | betrayal | absolution (committed at `HEAD` line 128).
- `src/stage/cathedral/states.ts:18-24` mood → `CathedralState`.
- `src/ui/TitleScreen.tsx:55-57` wordmark ECCE / HOMO.
- `docs/proposals/P-004.md:17` "Fractured Faith"; `docs/proposals/P-005.md:62` rose window, columns, altar (read-only).
- `D:\ECCEHOMO\phase-ii-living-cathedral.md` lines 12-15 (altar, manuscript, rose window as key identity).

## Verification
- `node .claude/skills/eh-theology/scripts/check-dossier.mjs <dossier.md>` → exit 0 and `OK n rows`; exit 1 lists missing fields, missing labels, citations of failed sources, PROTOTYPE omissions or blame-risk terms without a gate note.
- `node --test .claude/skills/eh-theology/scripts/check-dossier.test.mjs` → 11 pass, 0 fail (passing the directory instead fails on Windows/Node 24).
- The blank starter fails the checker by design (empty fields); a filled copy must pass.
- Manual: `references/review-rubric.md` all PASS; every `R05-Snn` cited exists in `references/sources.md`.

## Rollback
Outputs are documents. Delete or revert the dossier rows. Nothing here edits game code, content, saves or the mock hash.

## Related skills
eh-existential (adds philosophy columns to the same rows) · eh-psyche (stat meaning → numbers) · eh-story (prose) · eh-continuity (knowledge and item state) · eh-game-theory (whether "pray" dominates).

## References
- [references/passage-notes.md](references/passage-notes.md) translations and context of John 19 and related verses.
- [references/trial-imagery.md](references/trial-imagery.md) collective-blame gate (Nostra Aetate §4, 1985 Notes).
- [references/worked-example.md](references/worked-example.md) confession and brass-key scene, rejected vs improved.
- [references/rationale.md](references/rationale.md) decision records. [references/sources.md](references/sources.md) annotated sources.
- [references/review-rubric.md](references/review-rubric.md) pass/fail checklist.
- Assets: [dossier starter](assets/theology-dossier.starter.md), [John 19 example](assets/theology-dossier.john19.example.md), [tradition matrix](assets/tradition-matrix.example.md), [motif register](assets/motif-register.example.md).
- Shared: [project facts](../../../docs/skills/shared/project-facts.md), [decision record](../../../docs/skills/shared/decision-record.md).
