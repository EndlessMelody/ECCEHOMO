# eh-story · rationale (decision records)

Format: `../../../../docs/skills/shared/decision-record.md`. Source IDs: `sources.md`. All records are PROPOSAL until Core accepts them.

Working definitions (jargon, first use):
- **Beat (unit)**: one exchange of action and reaction that changes something. Working definition in the spirit of McKee (R01-S09, pending, not quoted).
- **Gesture beat**: a small physical action that interrupts speech (R01-S10). In our graph it can only be a narration line.
- **Subtext**: what a line means beyond what it says; Baxter's framing as reported by PW (R01-S07).
- **Exposition**: a line whose job is to explain a feeling, a motive or the past instead of showing behaviour.
- **Bottleneck / merge**: the node where branches rejoin (R01-S04 "Branch and Bottleneck"; ink "gather", R01-S03).

### DR-eh-story-01 · Every beat carries want, obstacle, decision, cost, observable change   (PROPOSAL)
- **What**: a beat sheet row is incomplete without all five; `scripts/check-scene-brief.mjs` rejects empty cells (E2).
- **Why**: a scene where nothing changes reads as filler; a change the player cannot observe cannot carry subtext in a medium with no inner-voice field.
- **Evidence**: FACT `src/contracts/graph.ts:12-23` (a line is speaker + text only). INTERPRETATION of R01-S09 (value change per scene, pending) and R01-S01 rule 1 (every option should matter).
- **How**: fill the beat table before writing lines; the Observable column must name a line, a gesture or a silence the player will read.
- **Alternative**: a free outline ("she hides it, he presses, she gives in"). Faster, but hides beats with no cost and gives reviewers nothing to fail.
- **Cost and failure**: over-structured scenes that feel mechanical. Mitigation: the table is a check, not the prose; lines may merge two beats.
- **Verification**: `node .claude/skills/eh-story/scripts/check-scene-brief.mjs <brief.md>` exits 0; reviewer confirms every Observable cell points at a draft line.
- **Revisit when**: a real script shows the table slows writing without catching errors in two reviews.

### DR-eh-story-02 · Withhold the character's interior, never the meaning of the player's action   (PROPOSAL)
- **What**: choice labels name actions with readable stakes; ambiguity lives in what the character says, believes and withholds.
- **Why**: R01-S01 rule 2 says uninformed choices feel random; deliberate ambiguity is a goal of this project (topic brief). Both hold if they apply to different layers.
- **Evidence**: R01-S01 (rules 2 and 5: unexplained options are a deliberate exception); R01-S05 (supplying the protagonist's lines trades control for characterization). FACT `graph.ts:25-29`: only a label; no ink-style hidden choice text (R01-S03).
- **How**: label = verb + object ("Tự mở cửa"). The first line after the choice must not repeat the label verbatim.
- **Alternative**: attitude labels ("Nói dối", "Né tránh"). Rejected: they assert interior facts (she is lying) that the scene must keep UNKNOWN, and they spoil in the backlog and save excerpt.
- **Cost and failure**: action labels can feel flat. Failure: a label so vague the player cannot predict anything (violates rule 2).
- **Verification**: a reviewer can say in one sentence what each option does without knowing the character's secret.
- **Revisit when**: Core approves attitude-style choices as a deliberate design.

### DR-eh-story-03 · Silence and gesture are written as narration lines, not timed pauses   (PROPOSAL)
- **What**: a silence is a short concrete narration line (`NAR`), never a bare "…" and never a cue.
- **Why**: FACT `readingTiming.ts:57-60,125-129`: Auto dwell is max(tokens × 375 ms, reveal, voice) + 350 ms, so "…" lasts 725 ms; FACT a cue with a null asset resolves at once (CLAUDE.md, Null Object); FACT empty speaker fails `graph.ts:14`.
- **How**: "Cô không trả lời câu hỏi." instead of "…".
- **Alternative**: propose a `pauseMs` field. Rejected for now: contract change, mock hash change and needs Core; also overrides the player's reading speed.
- **Verification**: `check-scene-brief.mjs` E4 (speaker non-empty); reviewer finds no line whose whole text is punctuation.
- **Revisit when**: voice tracks exist (voice duration then sets dwell) or a pause field is ACCEPTed.

### DR-eh-story-04 · The story bible labels every fact; nothing becomes CANON without a Core-approved path   (PROPOSAL)
- **What**: bible rows carry CANON / PROTOTYPE / PROPOSAL / INTERPRETATION / UNKNOWN; a CANON row cites a committed `docs/**.md` path (E5).
- **Why**: no canon exists (`docs/skills/shared/project-facts.md`); a plausible draft line repeated in three files starts to look like fact.
- **How**: use `assets/story-bible.starter.md`; consumers (eh-continuity, eh-theology, eh-existential) read §2, §6, §9.
- **Second plausible design (rejected)**: a Zod-typed `src/content/bible.json` checked in CI. More rigorous, but it adds a contract under `src/contracts/` (Core approval), couples writing drafts to the build, and freezes a schema before any real story exists. Revisit once Core accepts a cast table (P-004 Q2) and a first chapter.
- **Verification**: grep the bible for rows without a label → none.
- **Revisit when**: Core accepts the first canon document.

### DR-eh-story-05 · The exposition-removed test must keep the designated ambiguity unanswerable   (PROPOSAL)
- **What**: after deleting explanatory lines, a cold reader must answer want / avoid / cost and must NOT answer the gated question.
- **Why**: deleting exposition can over-correct into confusion (fails the first part) or leave a leak (fails the second).
- **Evidence**: INTERPRETATION of R01-S07 (subtext = the implied and unspoken). No source gives a pass rate; any rate is a proposed budget.
- **How**: procedure in `worked-example.md` §3. Proposed budget: 2 of 2 cold readers pass both parts; calibrate after the first 5 scenes by comparing reviewer verdicts with playtest notes.
- **Cost**: needs a human. The script only warns on exposition cues (W1).
- **Verification**: the brief's §6 records reader, date and answers.
- **Revisit when**: playtest (§9 of system-design) shows players miss the subtext under Skip Read.

## Failure scenarios
1. Narration enters the character's head ("cô nói dối") → kills ambiguity and changes narrator reliability. Caught by rubric R3.
2. A merge line asserts a branch-local fact → hand to eh-continuity.
3. A UI note (Psyche panel) states what the scene withholds (`psyche.ts:57`) → spoiler gate, ask Core (bible Q-02).
4. A variant line uses a theological claim as fact → hand to eh-theology.
