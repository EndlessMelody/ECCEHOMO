---
type: research-report
tags: [eccehomo, skills, research, eh-psyche]
---

# R03 · eh-psyche · Character systems and inventory

Researcher R03, 2026-12-18. Checkout `feat/p-005-living-cathedral` @ 7169d9c plus the uncommitted Glass UI
working tree. All Psyche names and numbers are **PROTOTYPE** ([project facts](../shared/project-facts.md)).

## Scope
Stats (`fides`, `voluntas`, `memoria`), items (`brass-key`: held/left/spent), memories (`chapel`) as a
projection of accepted decisions; their feedback in the UI; their restore invariants; the moral-score risk;
psyche-side inputs to shared artifact #3 (Decision model, owned by R04 eh-game-theory).

## Non-goals
Theological meaning of faith (eh-theology), freedom/obedience arguments (eh-existential), dominance
analysis (eh-game-theory), save storage and migration (eh-persistence), world-fact continuity
(eh-continuity), panel look (eh-vn-ui). No code changes were made.

## Existing overlaps
- eh-continuity: its description already mentions item possession across held/left/spent and routes
  "stat or item rules themselves" to eh-psyche. Boundary: continuity owns *who knows/has what at a merge
  line*; psyche owns the *rules and projection*. Its ledger's inventory-delta column should cite our transition table.
- eh-persistence: its description lists the cue "restore twice duplicates the key". Proposed split: the
  *proof that the projection is derived* lives here (DR-02); *storage-level* duplication (backups, two tabs) stays there. A1 taxonomy should resolve the cue.
- eh-game-theory: consumes our export (asset §6).
- Installed plugins: none cover narrative stat systems; `engineering:testing-strategy` is generic.

## Checked files and symbols
| File | Symbols / lines |
|---|---|
| `src/content/psyche.ts` (WIP) | `psycheRules` `:35-76`, `PsycheEffect` `:8-11`, `requires/fallback` `:19-23` |
| `src/app/psyche.ts` (WIP) | `checkPsycheRules` `:12-24`, `resolve` `:27-32`, `derivePsyche` `:34-77` (fresh Map `:37`, clamp `:48`, `lastDelta` `:49`, `count` `:69`) |
| `src/app/psyche.test.ts` (WIP) | restore test `:84-105` |
| `src/app/createSession.ts` | rules check `:51-53`, `getPsyche` `:106-117`, `contentVersion` `:152`, `graphHash` `:49` |
| `src/app/persistence.ts` | `bodyOf` `:135-148` (`flags: {}`), autosave `:238-240`, `load` `:257-258` |
| `src/engine/reduce.ts` | `RESTORE` `:34-44` |
| `src/engine/replay.ts` | `verifyRun` `:11-33` |
| `src/contracts/save.ts` | `MAX_DECISIONS` `:5`, `MAX_FLAGS` `:6`, `SavedDecision` `:29`, `SavedRun` `:31-38` |
| `src/contracts/view.ts` (WIP diff) | `PsycheStat`, `PsycheItem`, `PsycheView`, `SessionView.getPsyche` |
| `src/app/restore.test.ts` | 12 decisions per route `:35-41` |
| `src/ui/PsychePanel.tsx`, `CharacterRail.tsx`, `ReadingChoice.tsx` | cause line `:54`, badge `:16`, `offers` |
| `tests/e2e/glass-ui.spec.ts` | key restore e2e `:148-182` |
Also checked with node: on the seed-42017 mock every one of 4,096 routes visits q0…q11 once, in order.

## Key findings
1. **Restore cannot duplicate the spent key (FACT, by reading).** The save carries only `{nodeId, optionId}`
   and `flags: {}`; RESTORE replaces the decision list with `verifyRun`'s rebuild of the saved one;
   `getPsyche` recomputes on the new state object; `derivePsyche` has one Map entry per item and derives
   count from state. No accumulator exists. Full chain: skill `references/rationale.md` DR-02.
2. **Rules are not versioned (gap, PROPOSAL DR-03).** `contentVersion` is `mock-<seed>`; graphHash
   excludes psyche rules. A rules edit changes old saves' bags silently. Failing test idea: two rules
   tables must produce two content versions.
3. **No transition guard.** Nothing forbids a later rule setting `held` after `spent` (resurrection). Audit I2 catches it.
4. **`lastDelta` reports the authored, not applied, change** (`psyche.ts:48-50`); unreachable with current numbers.
5. **Numbers cannot carry intent:** Keep and Leave+try both end at F6/V5/M3.
6. **Moral-score risk:** Fides rises only for "leave on the altar" and "pray"; panel shows "+1 · <label>".
7. **Dominance input for R04:** q1:a with key gives Σ=2 plus a memory vs Σ=1.

## Sources
| ID | Source | Status |
|---|---|---|
| R03-S01 | Fabulich, 5 Rules for Interesting Choices (Choice of Games, 2010) | checked |
| R03-S02 | inkle, Writing with Ink (raw master) | checked |
| R03-S03 | Short, Beyond Branching (2016) | checked |
| R03-S04 | Failbetter, Don't Poke That (2011) | checked |
| R03-S05 | Hunicke/LeBlanc/Zubek, MDA, AAAI abstract page | checked (abstract only) |
| R03-S06 | MDA PDF (northwestern) | failed (text not extractable; alt copy 404) |
| R03-S07 | Failbetter, Echo Bazaar Narrative Structures pt 2 | pending |
Primary/authoritative: repository code (all FACT claims); ink docs (primary for ink semantics); MDA abstract.
Counterposition: Choice of Games rule 3 (do not hide consequences) against hiding numbers; resolved in DR-05.

## Second plausible design (rejected)
Incremental psyche store written into `SavedRun.flags` (`brass_key: "held"`, `fides: 6`). Self-describing
and robust to rules edits, but a second writer that can disagree with the decision list, needs RESTORE
reset logic, uses the 256-flag budget and changes `SaveV1` semantics without an ACCEPTed proposal (DR-01).

## One unsupported assumption
That players read a 0–10 meter labelled Đức tin as a virtue score. No source measures this; UNKNOWN.
Establish with a think-aloud playtest (proposed budget 5 sessions; calibrate: ≥2 players using
"points/good/bad" language triggers DR-05 revisit).

## One hard edge case
Rules edited between save and load (R5) combined with path-dependent clamping: the same decision list
can project to different bags and different values in two builds, with no error and no stale-save signal.

## What would change the recommendation
Real content with loops or repeated choices (fold order and audit enumeration assumptions break); effects
not tied to choices; Core approving a judgement-bearing faith meter; an ACCEPTed proposal to persist psyche.

## Unresolved decisions for Core
1. DR-03: fold a rules digest into `contentVersion`? 2. DR-05: keep numbers visible, or bands only?
3. Confirm/replace the proposed intent lines in the filled ledger. 4. Is `left → held` (return to the altar) ever legal?
5. Move transition checking into `checkPsycheRules` (code proposal)?

## Confidence
| Claim cluster | Confidence |
|---|---|
| Restore cannot duplicate/resurrect under current code | high |
| Rules-versioning gap and lastDelta gap | high |
| State-machine items over counters | med (sources are authoring tools, not studies) |
| Moral-score risk of the current UI | low–med (interpretation, no player data) |

## Negative triggers (must NOT route here)
- "Explain Christian memory in Augustine" / "Giải thích ký ức theo Augustine" → eh-theology
- "Is opening the chapel a dominant strategy?" / "chien luoc thong tri o nha nguyen" → eh-game-theory
- "Migrate SaveV1 to v2 with an inventory field" → eh-persistence
- "Make the Fides meter glass look softer" / "chỉnh màu thanh chỉ số" → eh-vn-ui
- "Write Eliora's prayer monologue" / "viet doc thoai cau nguyen" → eh-story
- "Does the merge line after q1 contradict the left-key route?" → eh-continuity

## Positive triggers (must route here)
- "Dùng chìa khóa mở ký ức, cập nhật Memoria"
- "cap nhat chi so Memoria khi mo nha nguyen"
- "Can quick load after spending the brass key give two keys?"
- "Add a recovered state so the key can be found again"
- "Write the stat glossary and item ledger for q0–q1"
- "Fides đang giống điểm đạo đức, sửa sao cho khỏi phán xét?"
- "chia khoa dong bi nhan doi khi tai lai"

## Files written
- `.claude/skills/eh-psyche/SKILL.md`
- `.claude/skills/eh-psyche/references/{rationale,sources,worked-example,review-rubric}.md`
- `.claude/skills/eh-psyche/assets/psyche-ledger-starter.md`, `assets/psyche-ledger-eccehomo.md`
- `.claude/skills/eh-psyche/scripts/audit-psyche.mjs`, `scripts/audit-psyche.test.mjs`
- `docs/skills/research/R03-eh-psyche.md`, `docs/skills/research/R03-sources.json`
