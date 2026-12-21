# eh-story · annotated sources

Accessed 2026-12-18 unless stated. Machine-readable copy: `../../../../docs/skills/research/R01-sources.json`. Status: **checked** (opened and read), **failed** (could not open), **pending** (book not opened; do not cite for content).

Authority order for this skill (from `../../../../docs/skills/shared/decision-record.md`): committed code and Core-approved docs > design intent > primary external source > guides > opinion. Writing guides give tools to test intent; they never establish a story fact.

## Repository (primary for what the player can see)
| Anchor | Establishes |
|---|---|
| `src/contracts/graph.ts:12-23` | A line is only `speaker` + `text` (+ null media refs and cues). No emotion, pose or stage-direction field, so gesture must be written in narration. `speaker` is `min(1)`: narration cannot use an empty speaker |
| `src/contracts/graph.ts:25-37` | A choice option is `id`, `label`, `next`. No conditional text, no separate "choice text vs. output text" as in ink |
| `src/ui/speakerName.ts:8` | `isNarrator` matches `narrator`, `narration`, `NAR` (any case) or blank |
| `src/ui/speakerName.ts:12-17` | Without a cast table, `SPK_n` shows as "Nhân vật n+1"; cast is pending Core (P-004 question 2) |
| `src/app/readingTiming.ts:57-60, 125-129` | Auto waits max(tokens × 60 000/160 ms, reveal, voice) + 350 ms. A one-token "…" line lasts ≈ 0.7 s |
| `src/ui/ReadingPanels.tsx:22-24` | The backlog shows narration lines too; subtext must survive rereading |
| `src/ui/SaveLoadDialog.tsx:146` | Save slots show a line excerpt with its speaker: a spoiler surface |
| `src/ui/ReadingChoice.tsx:10` | A Psyche outcome label is shown under each option: a spoiler surface |
| `src/content/psyche.ts:35-76` (WIP) | PROTOTYPE names: Eliora, brass key, chapel memory. Not canon |
| `docs/system-design.md` §8, §9, §11 | Choice stops Auto/Skip; read marks key on `textHash`; mock clusters are 20 shared lines → 2-way choice → 5 lines each → merge; the mock has no story |
| `docs/proposals/P-004.md` | Cast table and fonts are pending Core |

## External
### R01-S01 · Dan Fabulich, "5 Rules for Writing Interesting Choices in Multiple-Choice Games", Choice of Games blog, 2010-03-28 · checked
URL: https://www.choiceofgames.com/2010/03/5-rules-for-writing-interesting-choices-in-multiple-choice-games/ · locator: rules 1–5.
- Can establish: a practitioner-publisher's rules: every option should matter (state change counts), players need information to care, options should be balanced, different player types want different things, rules may be bent (including deliberately unexplained options).
- Cannot establish: anything about subtext in prose, or that these rules hold for visual novels with no visible stats.
- Tension used by this skill: rule 2 (give players information) pulls against withholding. Resolution in `rationale.md` DR-eh-story-02: withhold the character's interior, never the meaning of the player's action.
- Review trigger: if ECCEHOMO shows Psyche stats on every choice (then rule 2 is already met by UI).

### R01-S02 · Dan Fabulich, "By the Numbers: How to Write a Long Interactive Novel That Doesn't Suck", Choice of Games blog, 2011-07-27 · checked
URL: https://www.choiceofgames.com/2011/07/by-the-numbers-how-to-write-a-long-interactive-novel-that-doesnt-suck/
- Can establish: branching grows exponentially; immediate reconvergence makes choices feel empty; delayed branching through tracked state keeps choices meaningful in a linear chapter structure; referencing specific earlier choices should be used sparingly.
- Cannot establish: numbers for ECCEHOMO (its 1–100 % stat scale is theirs, not ours).
- Review trigger: if ECCEHOMO adopts conditional text in the graph contract.

### R01-S03 · inkle, "Writing with Ink" (ink documentation, `Documentation/WritingWithInk.md`, master branch, no release tag) · checked
URL: https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md · locators: "Choices" (square-bracket text), "Gathers", "Conditional content", "Tags".
- Can establish (primary for ink's semantics): bracketed text shows in the choice list only; a gather (`-`) rejoins the flow after options; content can be conditional on visits or variables; tags carry metadata that is not printed.
- Cannot establish: that ECCEHOMO has these features. It does not: our graph has no conditional text, no tags and one `label` per option. ink is a design reference, not a dependency (adding it needs an ACCEPTed proposal).
- Review trigger: a proposal to change `src/contracts/graph.ts`.

### R01-S04 · Sam Kabo Ashwell, "Standard Patterns in Choice-Based Games", These Heterogenous Tasks, 2015-01-26 · checked
URL: https://heterogenoustasks.wordpress.com/2015/01/26/standard-patterns-in-choice-based-games/ · locator: "Branch and Bottleneck".
- Can establish: a taxonomy (Time Cave, Gauntlet, Branch and Bottleneck, Quest, Open Map, Sorting Hat, Floating Modules, Loop and Grow). Branch and Bottleneck reflects character growth and "almost always rely on heavy use of state-tracking" (Ashwell).
- Cannot establish: ECCEHOMO's structure; the mock topology resembles branch and bottleneck but is not story.
- Mirror failure: the IFWiki copy (R01-S11) returned 403.

### R01-S05 · Emily Short, "Conversation" (article page in "Writing IF › My articles"), emshort.blog, undated page · checked
URL: https://emshort.blog/how-to-play/writing-if/my-articles/conversation/
- Can establish: the trade-off between the player choosing exact words and the game supplying the protagonist's lines (more characterization, less player control); an example where the player picks an attitude and the game writes the line.
- Cannot establish: a general rule that intent-labels beat verbatim labels. The page illustrates, it does not prescribe.

### R01-S06 · Emily Short, "Conversation methodologies", emshort.blog, 2009-05-12 · checked, not supporting
URL: https://emshort.blog/2009/05/12/conversation-methodologies/
- Opened because a search summary claimed it discusses intent-vs-wording options. The page itself does not. Recorded so nobody cites it for that claim.

### R01-S07 · Publishers Weekly review of Charles Baxter, *The Art of Subtext: Beyond Plot* (Graywolf, 2007, ISBN 978-1-55597-473-2), 2007-07-23 · checked (review only)
URL: https://www.publishersweekly.com/9781555974732
- Can establish: bibliographic data; that Baxter frames subtext as "the implied, the half-visible, and the unspoken" (as quoted by PW); that a reviewer found parts facile (a limitation).
- Cannot establish: any method in the book.

### R01-S08 · Charles Baxter, *The Art of Subtext: Beyond Plot*, Graywolf Press, 2007 · pending
Book not opened. Graywolf page returned 404, Macmillan page 403. Do not cite chapter content until a reader opens a copy.

### R01-S09 · Robert McKee, *Story: Substance, Structure, Style and the Principles of Screenwriting*, HarperCollins, 1997 · pending
Book not opened. Secondary summaries say McKee defines a beat as an exchange of action and reaction and a scene as a turn in a value; this skill uses those ideas as working definitions **labelled as such**, not as McKee quotations. Pagination unknown.

### R01-S10 · Wikipedia, "Beat (filmmaking)", revision as fetched 2026-12-18 · checked (tertiary, counter-definition)
URL: https://en.wikipedia.org/wiki/Beat_(filmmaking)
- Can establish: "beat" also means a small action that pauses dialogue (stage business). Two meanings collide in writers' rooms; this skill names them "beat (unit)" and "gesture beat".
- Cannot establish: McKee's definition (the article lists *Story* only as a reference with no locator).

### R01-S11 · IFWiki mirror of Ashwell · failed (HTTP 403). Use R01-S04.
