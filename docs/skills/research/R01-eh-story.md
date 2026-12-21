---
type: research-report
id: R01
skill: eh-story
status: researching
updated: 2026-12-19
---

# R01 · eh-story · Narrative craft

## Scope
Scene craft for ECCEHOMO: beats (want, obstacle, decision, cost, observable change), subtext through gesture, silence and phrasing, character voice, says / believes / withholds variants with deliberate ambiguity, exposition removal, and ownership of shared artifact #1, the story bible.

## Non-goals
Branch merge truth and the knowledge ledger (eh-continuity, R02); stat and item rules (eh-psyche); doctrine and scripture (eh-theology); philosophical argument (eh-existential); reveal timing (eh-runtime); text rendering and diacritics (eh-a11y-i18n). No canon is created; nothing in `src/` is edited.

## Overlaps
- eh-continuity: merge lines. Split: eh-story writes, eh-continuity proves truth on every route. The bible §6 is a story-side summary of the R02 knowledge matrix.
- eh-psyche: a scene choice that changes an item (brass key handed over) must go through eh-psyche.
- eh-theology / eh-existential: consume bible §9 (claim type per line).
- eh-game-theory: choice balance; eh-story only requires that labels carry readable stakes.
- Installed plugin skills: `brand-voice:*` (marketing voice, not fiction), `design:ux-copy` / `design-skills:ux-writing` (UI microcopy; system text is theirs, not ours). None cover branching fiction.

## Checked files and symbols
| File | Lines / symbol | Finding (label) |
|---|---|---|
| `src/contracts/graph.ts` | 12-23 `LineNode` | FACT only `speaker` (min 1) and `text` carry words; no emotion or stage field → gesture goes in narration |
| `src/contracts/graph.ts` | 25-37 `ChoiceOption`, `ChoiceNode` | FACT one `label`; ≥ 2 options; no conditional text or hidden choice text |
| `src/ui/speakerName.ts` | 8 `isNarrator`; 12-17 `speakerName` | FACT `NAR`/`narrator`/`narration` mark narration; empty speaker would fail the schema anyway; `SPK_n` → "Nhân vật n+1" |
| `src/app/readingTiming.ts` | 57-60 `readingDurationMs`; 125-129 | FACT Auto dwell = max(tokens×375 ms, reveal, voice) + 350 ms; computed with node: "…" 725 ms, an 11-token silence line 4,475 ms |
| `src/ui/ReadingChoice.tsx` | 10 | FACT outcome label under each option (spoiler surface) |
| `src/ui/ReadingPanels.tsx` | 22-24 | FACT backlog shows narration lines |
| `src/ui/SaveLoadDialog.tsx` | 146 | FACT save slot shows speaker + excerpt (spoiler surface) |
| `src/content/psyche.ts` (WIP) | 35-76; 57 | PROTOTYPE Eliora, brass key, chapel; memory note names "mẹ" outright |
| `docs/system-design.md` | §8, §9, §11 | DESIGN choice stops Auto/Skip; read marks keyed on textHash; mock 20 shared → 2-way choice → 5 each → merge; no story |
| `docs/proposals/P-004.md` | Questions 2, Chưa biết | DESIGN/pending cast table and fonts |

## Sources
| ID | Source | Status | Used for |
|---|---|---|---|
| R01-S01 | Fabulich, 5 Rules for interesting choices (2010) | checked | options matter; information vs ambiguity tension |
| R01-S02 | Fabulich, By the Numbers (2011) | checked | delayed branching, reconvergence |
| R01-S03 | inkle, Writing with Ink | checked (primary for ink) | contrast: ink has hidden choice text, gathers, conditionals; we do not |
| R01-S04 | Ashwell, Standard Patterns (2015) | checked | branch and bottleneck needs state |
| R01-S05 | Short, "Conversation" | checked | control vs characterization of supplied PC lines |
| R01-S06 | Short, Conversation methodologies (2009) | checked, not supporting | negative check |
| R01-S07 | PW review of Baxter, The Art of Subtext | checked (review) | subtext framing; critical limitation |
| R01-S08 | Baxter, The Art of Subtext (book) | pending | not opened |
| R01-S09 | McKee, Story (book) | pending | not opened; working definitions only |
| R01-S10 | Wikipedia, Beat (filmmaking) | checked (tertiary) | counter-definition of "beat" |
| R01-S11 | IFWiki mirror of Ashwell | failed (403) | replaced by S04 |
Counterpositions: S01 rule 2 vs withholding (resolved by layer, DR-eh-story-02); S10's "beat" vs the structural beat (named apart); S07 reviewer's critique of Baxter.

## Recommendation (summary)
Five PROPOSAL records in `.claude/skills/eh-story/references/rationale.md`: complete beat rows (DR-01); withhold interior, not action meaning (DR-02); silence and gesture as narration lines (DR-03); labelled bible, CANON only with a Core path (DR-04); exposition-removed test that must keep the gated question open (DR-05).

## Second plausible design (rejected)
A Zod-typed `src/content/bible.json` validated in `npm run verify`. Rejected now: it adds a contract under `src/contracts/` (Core approval), couples drafts to the build, and freezes a schema before any real story. Revisit after Core accepts a cast table and a first chapter.

## One unsupported assumption
That players read narration gesture lines as subtext rather than skimming them, especially under Skip Read or Auto (a short narration line lasts under a second in Auto). UNKNOWN; establish with the §9 playtest (8 new players), asking each what the character avoided.

## Hard edge case
The PROTOTYPE memory note `psyche.ts:57` states in the Psyche panel ("…khăn thêu tên mẹ") what the hide-a-memory scene withholds. Once `chapel` unlocks, the UI resolves the ambiguity the scene protects. eh-story does not edit either; it files bible Q-02 for Core with three options. Second edge: a merge line "Cô siết chặt chìa khóa" is false on the hand-over branch (handed to R02).

## What would change the recommendation
- Core approves a canon doc (labels become CANON with paths; ambiguity gates get dates).
- A `pauseMs` or stage-direction field is ACCEPTed in the graph contract (DR-03 changes).
- Voice tracks ship (voice duration sets dwell; silence can be acted).
- Playtest shows gesture lines are missed (move subtext into dialogue phrasing).
- Core wants attitude choice labels (DR-02 reverses).

## Unresolved decisions for Core
1. Is Eliora / brass key / chapel accepted as canon or demo only? (bible Q-01)
2. Psyche memory note wording: (a) keep, (b) "một tấm khăn thêu một cái tên", (c) locked text until the story reveals it. (bible Q-02)
3. Should players ever choose a character's belief (interior choice), or only actions?
4. Cast table (P-004 Q2): needed before voice rows can map to speaker ids.

## Confidence
| Claim cluster | Confidence |
|---|---|
| Repository constraints (graph fields, narrator id, timing formula, spoiler surfaces) | high |
| Branching structure guidance (S01, S02, S04) | med (practitioner sources, consistent with each other) |
| Subtext method (beats, says/believes/withholds, exposition test) | med-low (craft books pending; no player data) |
| Proposed budgets (2 of 2 cold readers) | low, explicitly a proposed budget |

## Negative triggers (must NOT route to eh-story)
1. Fix the line break in an existing confession.
2. Sửa lỗi dấu tiếng Việt bị tách trong hộp thoại.
3. Check whether the line after the merge contradicts the key-returned route (eh-continuity).
4. Tang memoria them 2 khi mo cua nha nguyen (eh-psyche).
5. Đối chiếu John 19:5 với tiêu đề game (eh-theology).
6. Auto skips the line before the choice (eh-runtime).
7. Restyle the choice buttons in the glass panel (eh-vn-ui).

## Positive triggers (must route to eh-story)
1. Viết cảnh Eliora che giấu một ký ức.
2. viet canh nhan vat noi doi ma khong lo ra (unaccented).
3. Write a beat sheet for the chapel threshold scene with want, obstacle, cost.
4. Make this dialogue less expository; keep the subtext in gesture.
5. Give me three versions of what she says, believes and withholds.
6. Tạo story bible: timeline, độ tin cậy người kể, giọng nhân vật.
7. Define Eliora's voice: pronouns, words she never uses.

## Files written
- `.claude/skills/eh-story/SKILL.md`
- `.claude/skills/eh-story/references/rationale.md`, `sources.md`, `worked-example.md`, `review-rubric.md`
- `.claude/skills/eh-story/assets/story-bible.starter.md`, `story-bible.prototype-example.md`, `scene-brief.starter.md`, `scene-brief.prototype-example.md`
- `.claude/skills/eh-story/scripts/check-scene-brief.mjs`, `check-scene-brief.test.mjs`
- `docs/skills/research/R01-eh-story.md`, `docs/skills/research/R01-sources.json`

## Revisions (2026-12-20, after `docs/skills/reviews/R02-reviews-R01.md`)
| R02 # | Severity | Change |
|---|---|---|
| 1 | blocking | Withdrew beat 4 option b ("Đưa chìa khóa cho người canh"). It created a key state `psyche.ts` lacks, so `q1` would offer a key the keeper holds. Replaced by "Lùi lại, để cửa đóng", which changes no Psyche state. The withdrawn version is kept as the second failure scenario in `worked-example.md` §4. Added rubric R13 and a STOP in SKILL.md step 4 for choices that change state. |
| 2 | should-fix | Brief §1 now requires placement inside branch q0.a: the graph has no conditional text, and the scene presupposes `held`. Noted that the mock's 5-line branch cannot hold it, so the node ids are PROPOSAL. SKILL.md prerequisite 3 gained the same rule. |
| 3 | should-fix | B-a1 rewritten as external narration: "Cô bước lên bậc cuối, chạm vào ổ khóa rồi rụt tay lại." |
| 4 | should-fix | Bible F-04 split into F-04a (world, all routes) and F-04b (knowledge, q0.a→q1.a only). |
| 5 | should-fix | Bible §8 gained gate rows for the `held` item note (`psyche.ts:48`) and any future `given` note. |
| 6, 7 | note | F-03 now cites `psyche.ts` as source and the R02 ledger as verification; §1 wording de-circularised; P-01 lists q0.b→q1.a explicitly. |
Not changed: R02 #8 and #9 confirm existing content. Re-run: `check-scene-brief.mjs` on the example → `OK beats=5 variants=3 draftRows=11` (also `--strict`); `node --test …/check-scene-brief.test.mjs` → 9 pass, 0 fail.
