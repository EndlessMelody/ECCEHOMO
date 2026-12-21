---
name: eh-verification
description: >-
  Plan, review or reproduce ECCEHOMO regression checks and multimodal QA evidence. Use when a change needs a
  scenario matrix tied to the seed 42017 fixture, a reproduction script or bug report with seed, graphHash,
  buildId, mask, seq, input and browser, an evidence manifest for Playwright traces, screenshots, videos or
  request logs, a vitest or fast-check regression test, or a trace of one accepted decision from CHOOSE
  through save and restore to a test. Cues are regression, repro, flaky, evidence, trace zip,
  toHaveScreenshot, request log, load game regression. Not for writing the gameplay or storage fix (use
  eh-runtime or eh-persistence), frame-time budgets (eh-performance) or visual design review (eh-vn-ui).
  Produces a verification pack and a checked evidence manifest.
  Tiếng Việt kiểm tra hồi quy, tái hiện lỗi, bằng chứng; kiem tra hoi quy load game va chup bang chung.
---

# eh-verification · Regression tests and multimodal QA

Advisory procedure. It never grants write permission and never overrides `.claude/settings.json` or the branch guard. Do not run Playwright or `npm run verify` on a shared machine unless the caller says the machine is yours.

## When to use
- A fix or feature needs acceptance criteria turned into deterministic scenarios with expected and observed state.
- Someone says "verified", "works", "no network", "audio plays" or "GPU is fine" and you must check what the evidence can carry.
- A bug report must be reproducible (CLAUDE.md §11 fields) or a regression test must be chosen and placed.
- Tracing one accepted narrative event (e.g. PROTOTYPE `q1/a` brass key) end to end through save and restore.

## Do not use
- Implementing the engine, session or storage change → `eh-runtime`, `eh-persistence`. This skill writes the test plan and evidence, the owner writes the fix.
- Frame time, memory and WebGL budgets → `eh-performance` (this skill only rules on what GPU evidence proves).
- Layout, glass, icon or typography judgement → `eh-vn-ui`; contrast, focus and Vietnamese text → `eh-a11y-i18n`.
- Story, Psyche rules, branch canon → `eh-story`, `eh-psyche`, `eh-continuity`.
- Unrelated asks such as "suggest three titles for a poem" or "pick a colour for the faith meter".

## Prerequisite checks
1. `git status`: record base SHA and whether the tree is dirty (dirty → evidence names the uncommitted files).
2. `src/content/mock/graph.json` exists and `npm run mock` reports SHA-256 `2f612627…7981`, 373 nodes. If not: STOP, the fixture is not the baseline; report that first.
3. Read the requirement source (§15 T01–T16 in `docs/system-design.md`, proposal or ADR). No source → label the criterion PROPOSAL.
4. Know which runners you may execute. Default here: vitest on a narrow path only; Playwright and `verify` are planned, not run.

## Inputs and outputs
- In: behavior to protect, changed files, fixture (seed, mask), any artifacts already captured.
- Out: [verification pack](assets/verification-pack-starter.md) (matrix, repro script, manifest table, bug report, regression test), a JSON evidence manifest checked by `scripts/check-evidence.mjs`, and for a narrative event an [event trace](assets/event-trace-starter.md).

## Procedure
1. **State the oracle** (the thing that decides pass/fail): specified (fixture graph via `tests/e2e/fixture.ts`), derived (recompute from a pure model, e.g. `derivePsyche` over saved decisions), implicit (no page error, no stray request) or human review. If only a human can judge, say so and mark the verdict `inconclusive` until reviewed.
2. **Build the matrix.** One row per (fixture, start state, input). Vary only one axis per row: project, reduced motion, store, slot, timing, renderer, network. Add at least one counterfactual row that must *not* produce the outcome.
3. **Pick the lowest layer that can fail.** Engine rule → vitest in `src/engine`. Session, Psyche, persistence logic → vitest in `src/app` with `MemorySaveStore` and `createFakeClock`. DOM, focus, IndexedDB, requests, renderer → Playwright. Sequences of commands (T02) → fast-check model run with a simplified model.
4. **Write the repro** with seed, graphHash, buildId (+ git SHA when it is `dev`), mask (bit i → option at `q<i>`), seq, exact input labels, browser and project.
5. **Collect evidence and its limits.** For each artifact fill *proves* and *cannot prove*. Apply the limits table in [references/rationale.md](references/rationale.md):
   - no-network needs a request log, HAR or trace, never a screenshot;
   - audio needs an audio capture or API call log, never a silent video;
   - GPU claims need a renderer string that is not SwiftShader/llvmpipe; headless and `navigator.webdriver` runs fall back to `off` unless a tier is pinned (`src/stage/cathedral/quality.ts:98-112`);
   - mobile project = device emulation, not an iPhone;
   - self-reported confidence backs nothing.
6. **Check the manifest**: `node .claude/skills/eh-verification/scripts/check-evidence.mjs <file>`. Exit 1 → fix the claim or downgrade the verdict; do not edit the rule.
7. **Decide the verdict.** `pass` only with an executed oracle and no unresolved R-findings. Planned-only → `inconclusive`. A failed row → bug report + failing test first, fix second.
8. **Challenge false positives** before closing: would the test pass with the fix reverted? Does the locator match a stale element? Was the fixture regenerated? Did a skip (e.g. no WebGL2 → `test.skip`) hide the case? If unsure, STOP and report the doubt.
9. For a narrative event, fill the [event trace](assets/event-trace-brass-key.md): one anchored row per hop, counterfactuals, breaks.

## Repository anchors
- `playwright.config.ts:4` `trace: 'retain-on-failure'`; projects desktop, mobile (iPhone 13), environment-* after them (`:10-17`).
- `playwright.visual.config.ts` screenshots to `test-results/screens/`, not part of `npm run e2e`.
- `vitest.config.ts:3` includes `src/**/*.test.ts`. `src/app/testing/fakeClock.ts` `createFakeClock`.
- `tests/e2e/fixture.ts` `graph`, `expectNode`, `readTo`, `waitSaved`, `readSaves`.
- `tests/e2e/multimodal.spec.ts:105-160` request ledger + `observeBrowser` media/timer instrumentation.
- `src/engine/reduce.ts` stamps, CHOOSE, RESTORE; `src/app/psyche.ts` `derivePsyche`; `src/app/persistence.ts:135` `bodyOf`.
- `src/main.tsx:31` buildId falls back to `dev`. `.github/workflows/ci.yml` verify + e2e, report uploaded on failure.

## Verification
- `node --test .claude/skills/eh-verification/scripts/check-evidence.test.mjs` → 10 pass, 0 fail.
- `node .claude/skills/eh-verification/scripts/check-evidence.mjs .claude/skills/eh-verification/assets/evidence-manifest-load-game.json` → `ok`, exit 0.
- Review the pack with [references/review-rubric.md](references/review-rubric.md); every row must pass.

## Rollback
The skill writes only plan and evidence files. Delete the pack or manifest; revert any added test with `git restore <file>` on your feature branch. Never delete user saves, baselines or another session's test-results.

## Related skills
`eh-runtime` (engine, timing), `eh-persistence` (SaveV1, IDB), `eh-psyche` (projection rules), `eh-continuity` (branch facts), `eh-media` (null media), `eh-performance` (budgets), `eh-vn-ui`, `eh-a11y-i18n`.

## References
- [references/rationale.md](references/rationale.md): decision records and the evidence-limits table. Open when a claim is disputed.
- [references/worked-example.md](references/worked-example.md): load-game regression, rejected vs improved; second failure; when not to use; contradictory evidence.
- [references/review-rubric.md](references/review-rubric.md): pass/fail checklist for reviewers (A4).
- [references/sources.md](references/sources.md): R15-S01…S11.
- Shared: [project facts](../../../docs/skills/shared/project-facts.md), [decision record](../../../docs/skills/shared/decision-record.md).
