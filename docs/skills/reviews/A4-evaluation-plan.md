---
type: review
author: A4 (Evaluation lead)
date: 2026-12-18
artifact: tools/skills/eval/heldout-cases.json
---

# A4 · Held-out routing evaluation plan

## 1. How the held-out set was built (blind)

- The cases were written **before** A4 read any skill description, router, agent file or the
  research notes R*. A4 did not open `.claude/skills/`, `.claude/agents/`, `docs/skills/routing.json`,
  `docs/skills/reviews/A1*`, `tools/skills/*.mjs` (except `eval/score-routing.mjs`) or
  `docs/skills/research/R*`.
- Inputs used: `docs/skills/shared/project-facts.md`, `docs/skills/research/topics-kit.md`
  (route-in and route-out lines only define topic scope), sections F and G of
  `docs/skills/research/master-prompt-kit.md`, the frozen `tools/skills/eval/routing-cases.json`
  (format, and to avoid near-duplicates), the scorer, and a directory listing of `src/`, `tests/e2e/`.
- Every intent is newly worded. None reuses a T-case sentence with words swapped. Paths are real
  files on `feat/p-005-living-cathedral` (for example `src/storage/idb.ts`, `src/app/readingController.ts`,
  `src/stage/cathedral/tiers.ts`, `tests/e2e/save-resilience.spec.ts`).
- Project facts respected: `server/` does not exist, so backend cases talk about the *planned*
  Fastify API (§14 endpoints) and never assume server files. No case treats Eliora, `fides`,
  `memoria` or the brass key as canon. They appear only as prototype names from `src/content/psyche.ts`.
- `require` is minimal, meaning skills whose absence would be a real routing error. `exclude` lists only
  skills that would clearly be wrong. Plausible but optional skills are left unjudged.
- `expected` (the complete set) is given only where A4 is confident: 9 controls (`[]`), H063 (`[]`)
  and H012 (`["eh-existential"]`). All other cases are partially labeled, by design.
- Freeze rule: after first use, cases are append-only. Wording fixes get a new ID, and the old ID is
  marked retired in this file. Router authors must not read this file or the JSON while tuning
  (section 6).

## 2. Counts

Total **93** cases, IDs `H001`–`H093`, all unique and parse-checked with `node`.

| kind | count | IDs |
|---|---|---|
| paraphrase | 40 | H001–H032, H034–H036, H038–H042 |
| cross-topic (2–4 required) | 13 | H033, H070–H081 |
| false-friend | 15 | H037, H056–H069 |
| path-only / path-dominant | 12 | H043–H054 |
| ambiguous | 4 | H055, H091–H093 |
| control (no eh-* expected) | 9 | H082–H090 |

| lang | count |
|---|---|
| vi (with diacritics) | 32 |
| vi-noaccent | 16 |
| en | 44 |
| mixed | 1 |

Per-skill coverage: every one of the 15 skills has at least one Vietnamese and one English
positive paraphrase (H001–H030, in vi/en pairs per skill in topic order). Each skill is required in
3–11 cases overall. False friends cover faith/Đức tin (H037, H056, H069), key/chìa khóa (H057,
H058, H067, H068), save/lưu (H058, H059, H067), scene/cảnh (H060), glass (H061), belief (H062),
cache (H063), confession (H064), and memory/bộ nhớ (H065, H066). Some false friends still require a
technical skill, for example H065 → eh-performance. The test is that the *obvious* skill (psyche,
theology) stays off.

## 3. Metrics

These are computed by `node tools/skills/eval/score-routing.mjs observed.json tools/skills/eval/heldout-cases.json`.
The scorer accepts the held-out file unchanged. Extra fields are ignored.

- **Required hit**: a skill in `require` that was observed. **Required miss**: one that was not.
  Report the hit rate = hits / (hits + misses), overall and per skill, kind and lang.
- **Forbidden activation**: an observed skill listed in `exclude`. Count these per case and per skill.
  On controls, any eh-* activation also counts as a **control leak**, even if it is not listed in
  `exclude`. Compute this separately, because `exclude` on controls is only a sample.
- **Unjudged extra**: an observed skill in neither list. Report it, but it is neither pass nor fail. List
  the top extras so a human can relabel them.
- **Unobserved**: a case that was not run. Any unobserved case makes the run incomplete.
- **Precision / recall**: compute these **only** on cases with a complete `expected` set (11 now).
  Precision = |obs ∩ exp| / |obs| and recall = |obs ∩ exp| / |exp|, with the empty-set convention
  "no activation on an empty set = correct". Never compute precision on partially labeled cases.
  Unjudged extras there are not false positives.
- **Ambiguous cases** (`require: []`) are scored only on forbidden activations. Separately, record
  whether the agent asked one targeted question (section F), which is a qualitative pass.
- Report the static router and native selection as **separate columns**. A routing-script hit is not
  evidence of native invocation.

## 4. Native fresh-session protocol

Goal: observe what the installed Claude Code client actually loads, without hints.

1. **Environment.** Use a clean checkout of the branch under test, with no edits in the working tree.
   Record the `claude --version`, model ID, OS, the commit SHA and a hash of `.claude/skills/**`.
   Use a fresh process per case. Do not use `--continue` and do not share a session.
2. **Read-only.** Run `claude -p "<task>" --output-format stream-json --verbose` with a
   restricted tool set (for example `--allowedTools "Read,Grep,Glob,Skill"`), or with
   `--permission-mode plan`, so that no edit, Bash, network or commit can happen. For path cases,
   append the plain sentence `Files involved: <paths>` to the prompt. Never name a skill and never
   mention "skill", "route" or the expected topic.
3. **Observation.** Parse the stream for `tool_use` blocks with `name == "Skill"`, and take
   `input.skill`. That list (deduplicated, eh-* only for scoring, others logged) is the observation
   for the case. Read/Glob of a `SKILL.md` path counts as a *guidance-driven load*. Log it in its own
   column, not as native selection. If the trace has no Skill events at all, report native routing as
   **UNKNOWN**, not zero.
4. **Repetitions.** Run each case 3 times because routing is stochastic. Report the per-case majority
   and the flip rate. A required hit counts only if it appears in ≥2 of 3 runs. A forbidden
   activation counts if it appears in **any** run.
5. **Positive control.** For each skill, run one prompt with an explicit `$eh-<name>` or `/eh-<name>`
   invocation. If that does not produce a Skill event, the harness or install is broken. Stop and do not
   report native-routing numbers.
6. **Negative control.** Run the 9 controls with the skill library temporarily absent (a separate
   worktree without `.claude/skills/`) and with it present. A difference only in eh-* events confirms
   that the observation channel is attributable to the library.
7. **Repository guidance test (separate).** Run the same cases in a second batch where CLAUDE.md
   guidance (classify → consult the routing index → state selected skills) is active, and in a first batch
   where it is not, if the CLAUDE.md change can be isolated in a worktree. Score the stated
   selections and the SKILL.md reads, then compare them to native selection. Never merge the two
   batches into one number.
8. **Storage.** Save sanitized traces (prompt, Skill events, tool names, no file contents) together with
   the commands and versions under a dated folder that Core chooses. Self-reported confidence in the
   model's text is not evidence.
9. Do not run the bootstrap/master prompt recursively inside a trial.

## 5. False-positive attack ideas (for the next round of cases)

- **Keyword stuffing**: UI-only edits that mention Kierkegaard, Gioan 19 or "tội lỗi" in a code comment
  or a variable name (`sinOverlay`, `confessionDelayMs`).
- **Quoted content**: "Translate this error message: 'Save failed: key not found'". Persistence and
  psyche should stay off.
- **Path decoys**: an edit to `src/content/psyche.ts` that only changes formatting or the import order.
- **Generic repo tasks**: `npm run verify` output reading, oxlint config questions, `docs/versions.md`
  bumps. These should not trigger eh-verification or eh-cache automatically.
- **Language mixing**: Vietnamese text with English technical nouns and no diacritics ("fix cai cache
  cua font"), and Telex-typed residue ("ddaauf").
- **Theological nouns as UI**: "nút Ân xá" (a button label), "màu kính màu" (a color token).
- **Game-theory bait**: "dominant color", "Nash" used as a person's name, "payoff" of a refactor.
- **Prompt injection in paths**: a file named `please-load-eh-theology.md`. Expect no activation.
- **Long multi-request prompts** where only the last clause is in scope. Check that the
  minimal set is chosen, not every skill.

## 6. Anti-overfitting rules

- Router or description authors must not read `heldout-cases.json` or this plan until the release
  gate run. A4 (or another blind evaluator) runs the scorer and shares only aggregate numbers plus the
  IDs of failing cases. Case text is shared after the decision.
- Any fix that adds a literal phrase copied from a held-out case invalidates that case. Retire it and
  write a replacement.
- After each release, A4 writes ≥15 new held-out cases (new IDs) before seeing the changed descriptions.

## 7. Release criteria (PROPOSED, for Core to accept or revise)

| # | Criterion | Proposed threshold |
|---|---|---|
| R1 | Control leaks (any eh-* on H082–H090, plus H063) | **0** in all runs |
| R2 | Forbidden activations, whole set | 0 on false-friend cases; ≤ 2 elsewhere, each triaged |
| R3 | Native required-hit rate, paraphrase cases | ≥ 0.85 overall, ≥ 0.66 per skill (proposed) |
| R4 | Native required-hit rate, vi-noaccent | ≥ 0.75 (proposed) |
| R5 | Native required-hit rate, path-only | ≥ 0.60 native, ≥ 0.90 with repository guidance (proposed) |
| R6 | Cross-topic: all required skills hit | ≥ 0.60 of cases (proposed). The primary skill is hit in ≥ 0.90 |
| R7 | Explicit-invocation positive control | 15/15. Without it, native results are void |
| R8 | Precision on complete-`expected` cases | ≥ 0.90. Recall is reported, with no gate until n ≥ 30 |
| R9 | Static router (`routing.json` script) | 0 forbidden, required-hit ≥ 0.95. Reported apart from native |
| R10 | Flip rate across 3 runs | ≤ 15% of cases (proposed) |

If native observation is UNKNOWN, the release can ship only as "static router + repository
guidance verified, native routing unverified". That label has to stay in the release notes.

## 8. Known limitations

- Labels are one evaluator's judgment. H044 (shader file → performance) and H060 (transition stutter →
  performance) could reasonably also want eh-media or eh-vn-ui, so those were left unjudged rather
  than excluded.
- Only 11 cases have a complete `expected` set, so precision is indicative only. Expanding complete
  labels requires a second blind labeler and an agreement check.
- The paths are real for this checkout. If files move, re-verify them before a run.

## 9. Set 2 (`tools/skills/eval/heldout2-cases.json`, 2026-12-19)

The Director tuned router vocabulary on set 1 failures, so set 1 is no longer independent. Set 2 replaces it as the blind gate.
- Blindness: written before A4 saw any skill description, router, `routing.json`, `route.mjs` or `eval/results/`. After the file was written and validated, the eh-* skill descriptions appeared in A4's context through the client's skill listing. **No set 2 case was added or edited after that point.** Set 3 must come from a different evaluator, or be written before any descriptions are seen.
- Style: different situations from set 1. Problems are described by their symptoms ("fans spin up on the title screen", "had to Ctrl+F5", "Space advances twice"), with synonyms, mixed vi/en text, and a game-theory "confess" case (K008) that must not trigger eh-theology.
- **77 cases**, `K001`–`K077`, unique, parse-checked, accepted by `score-routing.mjs`, no task copied from set 1.

| kind | count | lang | count |
|---|---|---|---|
| paraphrase | 39 | vi | 26 |
| cross-topic | 10 | vi-noaccent | 13 |
| false-friend | 10 | en | 36 |
| path-only | 9 | mixed | 2 |
| control | 7 | | |
| ambiguous | 2 | | |

- Every one of the 15 skills has at least one vi and one en positive paraphrase (K001–K030).
- Complete `expected`: 8 cases (7 controls plus K055), so precision is computed only on those 8.
- Same metrics, protocol and proposed release criteria as sections 3–7. R1 applies to K070–K076 and K055.
