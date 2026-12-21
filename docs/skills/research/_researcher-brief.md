---
type: brief
tags: [eccehomo, skills, research]
---

# Common brief for topic researchers R01–R15

You are one independent topic researcher reporting to the Research Director. You own exactly one topic and one skill folder. Do not spawn agents. Do not edit anything outside the paths listed under "You write". Do not run Playwright, `npm run verify`, git write commands or installs. Read-only shell commands and `node` on your own scripts are fine.

## Read first (in this order, budget ~15 minutes)
1. `docs/skills/shared/project-facts.md`: verified repository facts and **canon status**. The Psyche working script (`Eliora`, `brass-key`, `fides/voluntas/memoria`) is a PROTOTYPE, never canon. The mock graph has no story. `server/` does not exist.
2. `docs/skills/shared/decision-record.md`: evidence labels and the decision-record format you must use.
3. Your topic block in `docs/skills/research/topics-kit.md` and section C/E of `docs/skills/research/master-prompt-kit.md` (source discipline and the per-skill quality contract). Ignore its Codex-specific paths (`.agents/skills`, `agents/openai.yaml`, `.codex/agents`): this repository uses Claude Code, so skills live in `.claude/skills/<name>/`.
4. The repository files named in your topic prompt. Quote file:line for every repository claim.

## Research rules
- Open every source you cite (WebFetch/WebSearch). Record title, author or institution, edition/version, section or locator, URL, access date 2026-12-18, what it can and cannot establish. If a page fails, record the failure and use a credible alternative. Never cite from memory or from a search snippet alone. Never invent pagination, section numbers or quotes.
- At least three complementary credible sources including one primary/authoritative source. Add stronger sources than the leads where you find them, and at least one counterposition or limitation.
- Search queries must be generic. Never put character names, plot, file contents or other private project details into a web query.
- Quotes: at most one short quote (under 15 words) per source, attributed. Otherwise summarize in your own words.
- Engineering claims must match the version in `package.json`. Fiction claims never become CANON. Theology names tradition, passage, translation and genre. Philosophy names work, translation and section. Game theory states players, information, actions, preferences and horizon before using equilibrium language.
- No numeric threshold without evidence: label it "proposed budget" and say how to calibrate it.

## You write (and nothing else)
`.claude/skills/<skill>/` and `docs/skills/research/<ID>-<skill>.md` and `docs/skills/research/<ID>-sources.json`.

### 1. `.claude/skills/<skill>/SKILL.md` (≤ 170 lines)
Frontmatter: exactly two keys, `name: <skill>` and `description: >-` (one folded paragraph, ≤ 900 characters, English first then a short Vietnamese clause, no colon-space sequences that break YAML). The description must name: real user intents, strong positive cues (bilingual, include one unaccented Vietnamese cue), at least one explicit "Not for ..." exclusion that names the neighbouring skill, and the artifact produced. Avoid generic words like "helps with game development". A bare keyword (belief, key, faith, save, scene, glass, cache) must not be enough to trigger.
Body sections, in order: `## When to use` / `## Do not use` (name the better skill) / `## Prerequisite checks` / `## Inputs and outputs` / `## Procedure` (numbered, with decision branches and explicit STOP/fallback conditions) / `## Repository anchors` (paths and symbols, verified) / `## Verification` (commands or review checks with expected results) / `## Rollback` / `## Related skills` / `## References` (relative links). Keep it concise; put reasoning, examples and sources in references (progressive disclosure: say which reference to open for which situation).

### 2. `.claude/skills/<skill>/references/`
- `rationale.md`: decision records (use the shared format) covering what, why, evidence, how, alternatives, trade-offs, failure scenarios, verification, maintenance/revisit triggers. Include the "second plausible design" you rejected and why.
- `sources.md`: annotated sources with source IDs `<ID>-S01…` (what each can/cannot establish, limitations, review trigger).
- `worked-example.md`: one full ECCEHOMO-specific worked example with a **rejected version, an improved version, the observable difference and the test**; a second failure scenario; one case where the technique should be avoided; how to handle contradictory evidence. Jargon explained on first use. Use the PROTOTYPE label where you touch the Psyche script.
- `review-rubric.md`: checklist a reviewer applies, with pass/fail criteria.
- Optional extra domain files if needed. Link shared material at `../../../../docs/skills/shared/…` instead of copying it.

### 3. `.claude/skills/<skill>/assets/`
The native artifact(s) for your topic as Markdown (or JSON/CSV if that is the native form): one **clean starter** file and one **filled ECCEHOMO example** file. No empty scaffolds, no images, no binary files.

### 4. `.claude/skills/<skill>/scripts/` (optional)
Only if deterministic automation adds real value. Plain Node ESM (`.mjs`), no dependencies, read-only, documented inputs/outputs in a header comment, nonzero exit on failure, plus a `*.test.mjs` runnable with `node --test`. Run the test yourself and report the actual output.

### 5. `docs/skills/research/<ID>-<skill>.md` (≤ 250 lines): your return object
ID, scope, non-goals, existing overlaps (other eh-* topics and the installed plugin skills you know of), exact checked files and symbols, sources table, the second plausible design, one unsupported assumption, one hard edge case, what would change the recommendation, unresolved decisions for Core, confidence (low/med/high per claim cluster), negative triggers (5+ requests that must NOT route to you, bilingual), positive triggers (5+ that must, bilingual, include unaccented Vietnamese), and the list of files you wrote.

### 6. `docs/skills/research/<ID>-sources.json`
A JSON array. Each item: `{"id":"<ID>-S01","title":"","author":"","work":"","edition":"","url":"","locator":"","accessed":"2026-12-18","status":"checked"|"failed"|"pending","claims":["short claim this source supports"],"limitations":"","reviewTrigger":"","skills":["<skill>"]}`.

## Report back
Finish with a ≤ 15-line summary to the Director: files written, sources checked vs failed, script test output (if any), the hardest example (so a peer can review it), and anything blocked. Do not paste file contents into the summary.
