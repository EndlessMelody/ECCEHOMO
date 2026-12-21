---
name: eh-story
description: >-
  Write or revise an ECCEHOMO visual novel scene - a scene where a character hides a memory, lies, deflects or confesses; beats with want, obstacle, decision, cost and observable change; subtext carried by gesture, silence and phrasing; character voice; what a character says vs believes vs withholds while keeping deliberate ambiguity; removing exposition. Also owns the story bible (timeline, narrator reliability, voice, promises and payoffs, source of truth, spoiler gates). Produces a scene brief, beat sheet, voice samples, an exposition-removed test and bible rows, checked by scripts/check-scene-brief.mjs. Not for merge-point contradictions (use eh-continuity), stat or item rules (eh-psyche), doctrine (eh-theology), line breaks or typos in existing text, or reveal timing (eh-runtime). Tiếng Việt - viết cảnh nhân vật che giấu ký ức, ẩn ý; viet canh Eliora che giau ky uc.
---

# eh-story · scene craft, subtext, story bible

Advisory procedure. It never grants write permission and never makes anything CANON: no approved canon exists ([project facts](../../../docs/skills/shared/project-facts.md)). The Psyche script (`Eliora`, `brass-key`, `chapel`) is PROTOTYPE. Labels and record format: [decision record](../../../docs/skills/shared/decision-record.md).

## When to use
- Drafting or revising a scene, an exchange or a monologue: what each beat wants, costs and changes.
- A character must hide, deflect, lie or half-confess, and the ambiguity must survive (says / believes / withholds).
- Defining or checking a character's voice (pronouns, sentence habits, words she never uses).
- Starting or updating the story bible; tracking promises, payoffs and spoiler gates.
- Testing a draft with the exposition removed.

## Do not use
- A line after two routes rejoin may be false on one route → **eh-continuity** (call it after this skill for any merge).
- Changing a stat delta, item state or memory unlock → **eh-psyche**.
- Scripture, doctrine, liturgy, confession as sacrament → **eh-theology**; freedom or responsibility arguments → **eh-existential**.
- Fixing a line break, typo or diacritic in existing text → plain edit, or **eh-a11y-i18n** if glyphs break.
- Reveal speed, Auto or Skip behaviour → **eh-runtime**. Choice button styling → **eh-vn-ui**.
- Whether one option dominates → **eh-game-theory**.

## Prerequisite checks
1. Canon status: read `docs/skills/shared/project-facts.md` → "Narrative canon status". If a committed canon doc now exists, it wins; load it first.
2. Find the bible. None exists in content yet; copy [`assets/story-bible.starter.md`](assets/story-bible.starter.md), or use the [PROTOTYPE example](assets/story-bible.prototype-example.md) for demo work.
3. Locate the scene in the graph: entry, choice, branch lines, merge. The graph has no conditional text, so a scene that presupposes route state (an item held) must sit inside that route's branch, not after a merge. Mock clusters are 20 shared lines → 2-way choice → 5 lines each → merge (`docs/system-design.md` §11); the mock has no story.
4. STOP and ask Core one targeted question if the scene needs a fact the bible marks UNKNOWN and the scene cannot be written without asserting it.

## Inputs and outputs
- Inputs: the request, the bible (or starter), the graph position, any PROTOTYPE content touched (`src/content/psyche.ts`).
- Outputs (Markdown, in the requester's working doc, never into `src/` by this skill): a scene brief with beat sheet, says/believes/withholds table, draft lines in graph form (`speaker`, `text`), voice samples, exposition-removed record, handoff list, and new or changed bible rows with labels. Starter: [`assets/scene-brief.starter.md`](assets/scene-brief.starter.md). Filled: [`assets/scene-brief.prototype-example.md`](assets/scene-brief.prototype-example.md).

## Procedure
1. **Brief.** Fill brief §1: want, obstacle, value at start → end, what the player decides, what must stay ambiguous and until which gate, what may and must not be asserted (each with a label).
2. **Beats.** One row per beat: want, obstacle, decision, cost, observable change. If a beat has no cost, write `none: <reason>` or cut the beat. If no beat changes anything observable, STOP: the scene has no event; rethink the obstacle.
3. **Interior variants.** For each hiding moment fill says / believes / withholds / tell. World truth stays UNKNOWN unless a CANON row says otherwise.
   - Hard test or uncertain intent → write three variants (deny, hedge, turn the question) and let the author or Core pick.
   - Belief must never be spoken on screen. If a variant only works when stated, drop it.
   - Variants are author alternatives. Making beliefs a player choice is a separate design: PROPOSAL for Core.
4. **Choice labels.** Verb + object naming the action and readable stakes. Never an attitude that asserts interior ("Nói dối"). The next line must not repeat the label verbatim (graph has one `label`, no ink-style hidden choice text). If an option would change an item, stat or memory, STOP: eh-psyche must define that state and the later choices that read it first.
5. **Draft lines in graph form.** No emotion or stage-direction field exists (`src/contracts/graph.ts:12-23`): gesture and silence are narration lines with speaker `NAR` (never empty; `graph.ts:14`, `speakerName.ts:8`). Write silence as a short concrete line, not "…" (Auto gives "…" about 725 ms) and not a timed cue (null assets resolve at once).
6. **Voice pass.** Check each line against bible §5; fill three samples per new speaker (calm, cornered, after a cost).
7. **Exposition-removed test.** Delete lines that explain feelings, motives or the past; a cold reader must still answer want / avoid / cost and must NOT settle the gated question. Record reader, date and answers. No human reader available → mark "OBSERVATION pending", never "pass".
8. **Spoiler surfaces.** Check choice labels, outcome labels, likely save excerpts, backlog and Psyche notes against bible §8. If a UI note already states the secret (PROTOTYPE `psyche.ts:57`), do not edit it: file a bible open question for Core.
9. **Merge.** Any line after a merge → hand to eh-continuity with the branch table. Fallback if eh-continuity is unavailable: keep merge lines to the shared room only (place, light, the door), nothing about who holds what.
10. **Bible update.** Add or change rows with labels; log the change. Never write CANON without a committed Core-approved path.
11. **Run the check** (Verification) and the [review rubric](references/review-rubric.md). Hand theology/philosophy/stat items to their skills.

## Repository anchors
- `src/contracts/graph.ts` → `LineNode` (lines 12-23: `speaker` min 1, `text`, null media refs, `cues`), `ChoiceOption` (25-29: `id`, `label`, `next`), `ChoiceNode` (31-37: ≥ 2 options, unique ids).
- `src/ui/speakerName.ts` → `isNarrator` (line 8), `speakerName` (12-17: `SPK_n` → "Nhân vật n+1"; cast table pending Core, P-004 Q2).
- `src/app/readingTiming.ts` → `readingDurationMs` (57-60, 160 tokens/min), auto dwell `Math.max(...) + AUTO_BUFFER_MS` (125-129, 350 ms).
- `src/ui/ReadingChoice.tsx:10` (outcome label under each option), `src/ui/ReadingPanels.tsx:22-24` (backlog shows narration), `src/ui/SaveLoadDialog.tsx:146` (save excerpt).
- `src/content/psyche.ts` (WIP, PROTOTYPE) → `psycheRules.character`, `items['brass-key'].notes`, `memories.chapel.note` (line 57), decisions `q0`, `q1`.
- `docs/system-design.md` §8 (choice stops Auto/Skip), §9 (read marks keyed on `textHash`), §11 (mock topology, no story). `docs/proposals/P-004.md` (cast and fonts pending).

## Verification
- `node .claude/skills/eh-story/scripts/check-scene-brief.mjs <brief.md>` → `OK … beats=N variants=M`, exit 0. Exit 1 lists E1–E5 errors; `--strict` also fails on W1 exposition cues in narration; `--json` for tooling.
- `node --test .claude/skills/eh-story/scripts/check-scene-brief.test.mjs` → 9 pass, 0 fail.
- On the filled example the check prints `beats=5 variants=3 draftRows=11`; on the clean starter it fails with E2/E3 (expected: unfilled).
- Human review: every item of the [rubric](references/review-rubric.md); R1–R5 must pass.
- If content was later wired into the graph by an authorised session: `npm run verify` must still pass, and the mock hash in `CLAUDE.md` must not change unless the mock itself was meant to change.

## Rollback
This skill writes only briefs and bible drafts. To roll back, discard the brief or revert the bible rows listed in its change log. Never "fix" a contradiction by editing `src/content/*` or the graph from this skill; that work belongs to an authorised content change reviewed by Core.

## Related skills
eh-continuity (merges, knowledge matrix; second-round peer), eh-psyche (stats, items, memories), eh-theology and eh-existential (consume bible §9), eh-game-theory (choice balance), eh-vn-ui (choice presentation), eh-a11y-i18n (Vietnamese rendering), eh-runtime (timing).

## References
- [references/worked-example.md](references/worked-example.md): open first for a hide-a-memory scene; rejected vs improved, the test, when not to use, contradictory evidence.
- [references/rationale.md](references/rationale.md): open when someone questions a rule (beats, labels, silence lines, bible labels).
- [references/review-rubric.md](references/review-rubric.md): open when reviewing a brief.
- [references/sources.md](references/sources.md): open before citing craft sources; pending books are marked.
