---
type: research-return
id: R15
skill: eh-verification
peer_reviewer: A4
date: 2026-12-18
---

# R15 · eh-verification · Regression tests and multimodal QA

## Scope
Turning acceptance criteria into deterministic scenarios (fixture, input, expected state, observed state, evidence, recovery); reproduction scripts and bug reports with the CLAUDE.md §11 fields; evidence manifests that state what each artifact proves and cannot prove; choosing the test layer (vitest, fast-check, Playwright); owning shared artifact #9, the trace of one accepted narrative event (PROTOTYPE `q1/a` brass key) through reduction, projection, view, save, restore, evidence and test.

## Non-goals
Writing the fix (eh-runtime, eh-persistence, eh-psyche); performance budgets and profiling (eh-performance); visual or accessibility judgement (eh-vn-ui, eh-a11y-i18n); editing CI, configs or dependencies; running Playwright or `npm run verify` on the shared machine.

## Overlaps
- eh-performance: both touch GPU evidence. Split: eh-verification rules on *what the evidence proves* (software vs real GPU); eh-performance owns measurement and budgets.
- eh-persistence / eh-runtime: they own save/restore/epoch logic; this skill writes the matrix and evidence that test it. Trace #9 lists their hops.
- eh-psyche: owns the projection rules; trace hop 3 and LG-03/LG-04 test them.
- eh-vn-ui (#5 visual regression protocol) and eh-a11y-i18n: matched captures and screen-reader evidence; this skill supplies the limits table they should cite.
- Installed plugin skills with near intents: `engineering:testing-strategy` (generic test plans), `engineering:debug` (generic reproduce/isolate), `code-review`. eh-verification is the ECCEHOMO-specific layer (seed/mask/graphHash, PROTOTYPE labels, evidence limits).

## Checked files and symbols (read 2026-12-18, base 7169d9c + dirty tree)
- `playwright.config.ts:4` trace retain-on-failure; `:10-17` projects, environment after desktop/mobile; `:13` CPU WebGL comment.
- `playwright.visual.config.ts:1-15` capture-only, `tests/visual`, workers 1.
- `vitest.config.ts:3` includes `src/**/*.test.ts`, `server/**/*.test.ts` (server/ absent).
- `tests/e2e/fixture.ts:1-111` `graph` oracle from file, `expectNode`, `readTo`, `waitSaved`, `readSaves`.
- `tests/e2e/glass-ui.spec.ts:148-184` brass-key browser test; `save-flow.spec.ts:52,55,146`; `save-resilience.spec.ts:149`; `first-choice.spec.ts:29`; `environment.spec.ts:9-36` (skip on no WebGL2, request listener); `multimodal.spec.ts:5-160` (`observeBrowser`, request ledger, CDP initiators, `classify`).
- 18 vitest files (16 tracked + WIP `src/app/psyche.test.ts`, `src/stage/cathedral/pacer.test.ts`).
- `src/app/testing/fakeClock.ts:4` `createFakeClock`.
- `src/engine/reduce.ts:35-44` RESTORE, `:54-61` stamp check, `:70-74` CHOOSE; `src/engine/replay.ts:11` `verifyRun`.
- `src/app/psyche.ts:12-77` `checkPsycheRules`, `derivePsyche`; `src/content/psyche.ts:61-75` q0/q1 rules (PROTOTYPE).
- `src/app/createSession.ts:52,106-117,152`; `src/app/persistence.ts:92,114-126,135-147,173-174`; `src/contracts/save.ts:29-48`; `src/storage/idb.ts:80`.
- `src/main.tsx:31` buildId fallback `dev`; `src/stage/cathedral/quality.ts:13,98-112` software renderer and webdriver → off.
- `.github/workflows/ci.yml:20-60` verify + e2e jobs, report upload on failure.
- `docs/system-design.md` §11 (mask semantics, repro fields), §15 T01–T16 and budget notes; `docs/templates/Task-report.md`; `CLAUDE.md`.
- `package.json:45,53,57` Playwright 1.66.0, fast-check 5.0.1, vitest 5.1.2.

## Executed
- `npx vitest run src/engine` → Test Files 1 passed, Tests 17 passed, 258 ms (vitest 5.1.2, Node v24.22.3, Windows 11). OBSERVATION.
- `node --test .claude/skills/eh-verification/scripts/check-evidence.test.mjs` → 10 pass, 0 fail.
- `node …/check-evidence.mjs …/assets/evidence-manifest-load-game.json` → `ok`, exit 0; no argument → usage, exit 2.
- Not run: Playwright, `npm run verify`, `npm run mock` (brief forbids or not needed).

## Sources
| ID | Source | Status |
|---|---|---|
| R15-S01 | Playwright Trace viewer | checked |
| R15-S02 | Playwright Visual comparisons | checked |
| R15-S03 | Playwright Network | checked |
| R15-S04 | Playwright Videos | checked |
| R15-S05 | Playwright Release notes (1.66) | checked |
| R15-S06 | Vitest 5.1.2 Timers | checked |
| R15-S07 | fast-check Model-based testing | checked |
| R15-S08 | Node.js Test runner (v26 docs) | checked |
| R15-S09 | OpenAI "Testing Agent Skills Systematically with Evals" | checked |
| R15-S10 | Barr et al., IEEE TSE 41(5):507-525, 2015 | metadata + abstract checked; full text failed |
| R15-S11 | MDN WEBGL_debug_renderer_info | checked |
| R15-F01..F03 | dblp, UCL Discovery, course PDF | failed |

Primary/authoritative: S01–S08, S11 (vendor docs matching `package.json` versions), S10 (peer-reviewed). Counterposition: S02 argues against cross-environment pixel baselines, which is why golden screenshots were rejected as the backbone; S10 says humans remain the fallback oracle, which is why `inconclusive` is a first-class verdict.

## Second plausible design (rejected)
Golden `toHaveScreenshot` suite as the main regression oracle. Rejected: baselines vary by OS, browser, hardware and headless mode (S02); dev is Windows, CI is ubuntu; CI WebGL is software; pixels cannot carry state, focus, traffic or audio. Kept for human review via `playwright.visual.config.ts` only. Details: `rationale.md`.

## Unsupported assumption
That Playwright videos never contain audio. The docs say nothing either way (S04). The skill treats video as silent (conservative) and labels this UNKNOWN; a 1-minute check with `ffprobe` on a recorded `.webm` would settle it.

## Hard edge case
The seq for q1 (46) is derived, not observed: q0 = seq 20 is FACT (`save-flow.spec.ts:55`), the rest follows §11 topology and `reduce.ts`. If a future reader assumes CHOOSE does not bump seq, every repro after a choice is off by one. The pack marks it INTERPRETATION and tells the runner to confirm via `data-save-seq`. A second edge: `environment.spec.ts:15` `test.skip` on no WebGL2 is green in reports but proves nothing about the cathedral.

## What would change the recommendation
A real story graph with loops or >2 options (mask encoding ends; switch to reachability + fast-check, §11); browser-mode vitest; a real-device farm (GPU and iPhone evidence becomes obtainable); Playwright documenting audio capture; Core adopting `toHaveScreenshot` with pinned CI images.

## Unresolved decisions for Core
1. Implement T02 as a fast-check model run (fast-check 5.0.1 is declared but imported nowhere)? PROPOSAL.
2. Require `VITE_BUILD_ID` = git SHA in CI so bug reports never carry `dev`? PROPOSAL (touches CI; Core only).
3. Add LG-04 (restore after key left) and LG-07 (browser-level invalid-row restore) tests? PROPOSAL.
4. Should evidence manifests be committed beside task reports (`docs/templates/Task-report.md` has repro_* fields but no evidence section)?

## Confidence
- Playwright/vitest/Node/fast-check behavior as cited: high (vendor docs, version-matched).
- Repository anchors and trace #9 hops: high (read today); seq 46: medium (derived).
- Video has no audio: low (absence of documentation).
- Oracle-problem framing: medium (abstract only).
- Routing triggers below: medium (not measured natively; A4 to test).

## Negative triggers (must NOT route to eh-verification as primary)
1. Suggest three titles for a poem.
2. Đổi màu thanh Đức tin sang vàng nhạt.
3. Fix the IndexedDB upgrade blocked error when two tabs are open (→ eh-persistence).
4. Giam draw call khi mo Cai dat (→ eh-performance).
5. Viết lại cảnh Eliora thú nhận ở nhà nguyện (→ eh-story).
6. Add a Retry-After header to the completions endpoint (→ eh-backend).
7. Make the quick-menu icons larger on mobile (→ eh-vn-ui).

## Positive triggers (must route)
1. Kiểm tra hồi quy load game và chụp bằng chứng.
2. kiem tra hoi quy load game va chup bang chung
3. Write a bug report for the double-click choice bug with seed, mask and seq.
4. Does this screenshot prove the empty-media route made no requests?
5. Tạo kịch bản tái hiện lỗi chìa khóa bị nhân đôi sau khi tải lại.
6. The environment test is green in CI; does that show the cathedral works on a real GPU?
7. Trace the q1 brass-key decision from CHOOSE to a regression test.
8. tai hien loi flaky trong playwright, can trace zip

## Files written
- `.claude/skills/eh-verification/SKILL.md`
- `.claude/skills/eh-verification/references/{rationale,sources,worked-example,review-rubric}.md`
- `.claude/skills/eh-verification/assets/verification-pack-starter.md`, `verification-pack-load-game.md`, `evidence-manifest-load-game.json`, `event-trace-starter.md`, `event-trace-brass-key.md` (shared artifact #9)
- `.claude/skills/eh-verification/scripts/check-evidence.mjs`, `check-evidence.test.mjs`
- `docs/skills/research/R15-eh-verification.md`, `docs/skills/research/R15-sources.json`
