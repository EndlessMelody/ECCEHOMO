# eh-psyche · annotated sources

Accessed 2026-12-18. Machine-readable copy: [R03-sources.json](../../../../docs/skills/research/R03-sources.json).
Summaries are in our own words; at most one short quote per source.

| ID | Source | Status |
|---|---|---|
| R03-S01 | Dan Fabulich, "5 Rules for Writing Interesting Choices in Multiple-Choice Games", Choice of Games blog, 28 Mar 2010. <https://www.choiceofgames.com/2010/03/5-rules-for-writing-interesting-choices-in-multiple-choice-games/> | checked |
| R03-S02 | inkle, "Writing with Ink" (ink documentation), master branch. Part 3 §1 global variables; read counts; Part 5 §6 "Multi-list Lists" (Lists to track objects / multiple states), §8 Summary (Flags, State machines, Properties). <https://raw.githubusercontent.com/inkle/ink/master/Documentation/WritingWithInk.md> | checked |
| R03-S03 | Emily Short, "Beyond Branching: Quality-Based, Salience-Based, and Waypoint Narrative Structures", emshort.blog, 12 Apr 2016 (updated 2 Aug 2017). <https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/> | checked |
| R03-S04 | Failbetter Games, "Don't Poke That – Narrative Engineering Principles, Part 1", 9 Jul 2011. <https://www.failbettergames.com/dont-poke-that-narrative-engineering-principles-part-1> | checked |
| R03-S05 | Hunicke, LeBlanc, Zubek, "MDA: A Formal Approach to Game Design and Game Research", AAAI Workshop Papers 2004 (abstract page). <https://aaai.org/papers/ws04-04-001-mda-a-formal-approach-to-game-design-and-game-research/> | checked (abstract only) |
| R03-S06 | Same paper, PDF. <http://users.cs.northwestern.edu/~hunicke/MDA.pdf> (lead URL `www.cs.northwestern.edu` 302-redirects here) | failed |
| R03-S07 | Failbetter Games, "Echo Bazaar Narrative Structures, part two". <https://www.failbettergames.com/echo-bazaar-narrative-structures-part-two> | pending |
| R03-P01 | Repository: `src/app/psyche.ts`, `src/content/psyche.ts`, `src/engine/reduce.ts`, `src/engine/replay.ts`, `src/app/persistence.ts`, `src/contracts/save.ts` | primary for all FACT claims |

## Notes

**R03-S01 · Choice of Games (practitioner guide, primary for its own house rules).**
Establishes: options should have consequences, the player needs a basis to decide, no option should be
obviously better, and hiding consequences does not fix a lopsided choice; mentions that some choices move
character attributes rather than branch. Cannot establish: any numeric scale, how stats are displayed, or
player behaviour data. Short quote: none used. Review trigger: if ECCEHOMO adopts ChoiceScript-style
opposed stats.

**R03-S02 · ink documentation (primary for ink's semantics).**
Establishes: knot read counts are tracked automatically from play (derived state); globals need an
initial value; LIST entries can model a state machine; for a property with several possible values the
docs advise removing the old value before adding the new one, warning that plain assignment
"will remove all existing states" (kettle example, Part 5 §6). The crime-scene example moves an item by
clearing its location list first, so it cannot be in two places. Cannot establish: anything about this
repository's TypeScript runtime or save/restore. The GitHub-rendered page truncates at ~77k characters;
the raw file (~124k) holds Part 5. Review trigger: if the project imports ink content.

**R03-S03 · Emily Short (expert commentary, not a specification).**
Establishes: in quality-based narrative a quality is a numeric variable that rises or falls and can track
inventory, skills or progress; qualities unlock storylets. Limitations she names: heavy manual
bookkeeping and players losing track of the cause-and-effect chain between gaining and using a resource.
That second point supports showing *why* a stat moved (cause line) and keeping item transitions explicit.
Cannot establish: moral-framing effects or UI conventions. Review trigger: storylet-style content in ECCEHOMO.

**R03-S04 · Failbetter (studio practice, primary for Failbetter's own lessons).**
Establishes: keep sequences controlled by as few qualities as possible; give each quality one consistent
meaning, because reusing a quality for different purposes caused inconsistencies and exploits. Basis for
DR-04 (one item, one meaning per state). Cannot establish: anything about visible vs hidden stats or
moral framing (the page does not discuss them). Counterposition value: Fallen London is a game where
qualities are an explicit economy; ECCEHOMO's use is closer to character disposition, so the transfer is partial.

**R03-S05 · MDA abstract (peer-reviewed workshop, authoritative for its own claims).**
Establishes only what the abstract says: a framework of mechanics, dynamics and aesthetics, taught at GDC
2001–2004, meant to bridge design, criticism and research. Short quote: "a formal approach to understanding games".
Cannot establish (from what was read): the detailed designer/player perspective argument; the PDF body was
not readable (S06). Do not cite MDA for more than the framing that rules (mechanics) and experience
(aesthetics) must be analysed together. Review trigger: retry S06 with a text-extractable copy.

**R03-S06 · failed.** The PDF downloaded but its text streams were not extractable here (compressed fonts);
an alternative course copy returned 404. Recorded as failed; no claim rests on it.

**R03-S07 · pending.** Seen only in a search result; not opened. No claim rests on it.

**Limitation / counterposition overall.** None of these sources measures whether players read a
displayed stat as a moral verdict. That remains UNKNOWN (see research report) and is why DR-05 is a PROPOSAL
with a playtest check, not a FACT.
