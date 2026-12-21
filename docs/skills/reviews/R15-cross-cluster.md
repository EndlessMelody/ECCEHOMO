---
type: review
reviewer: R15 (eh-verification)
round: 2 · cross-cluster, verification side
date: 2026-12-20
scope: "## Verification" of all 15 .claude/skills/eh-*/SKILL.md + docs/skills/artifacts.json
---

# R15 cross-cluster review · Do the verification steps catch the main failure?

Method: (1) read each Verification section; (2) ran every script test by file path; (3) ran each documented CLI on its own example and compared output and **real exit code** with the claim; (4) asked whether the named check would fail on the topic's main failure scenario (the "ECCEHOMO test" in `docs/skills/research/topics-kit.md`). No Playwright, no `npm run verify`. Edited only this file.

## Script tests (`node --test <file>`, Node v24.22.3, Windows 11, 2026-12-20)
| Skill | Test file | Pass | Fail |
|---|---|---|---|
| eh-a11y-i18n | grapheme-check.test.mjs | 10 | 0 |
| eh-backend | check-api-contract.test.mjs | 7 | 0 |
| eh-cache | audit-dist.test.mjs | 5 | 0 |
| eh-continuity | check-ledger.test.mjs | 8 | 0 |
| eh-game-theory | dominance-audit.test.mjs | 10 | 0 |
| eh-media | check-media.test.mjs | 7 | 0 |
| eh-performance | frame-stats.test.mjs | 12 | 0 |
| eh-persistence | triage-save.test.mjs | 8 | 0 |
| eh-psyche | audit-psyche.test.mjs | 5 | 0 |
| eh-story | check-scene-brief.test.mjs | 9 | 0 |
| eh-theology | check-dossier.test.mjs | 11 | 0 |
| eh-verification | check-evidence.test.mjs | 10 | 0 |
| eh-vn-ui | check-capture-manifest.test.mjs | 6 | 0 |
| **Total** | 13 files | **108** | **0** |

eh-runtime and eh-existential have no scripts (by design). Every pass count matches what its SKILL.md says, where it states one.

## Documented CLI checks, observed
All matched their stated result. The ones expected to fail did fail, with exit 1: grapheme NFD, continuity counterexample (3 FAIL), dominance audit (`DOMINATED: ba` in the base block), story starter, theology starter. The ones expected to pass gave exit 0: backend contract, cache `dist`, continuity ledger, media, frame-stats example, psyche audit (imports `src/app/psyche.ts` through Node type stripping), story example (`beats=5 variants=3 draftRows=11`), theology example, vn-ui (`OK 2 sets`), verification manifest.

## Findings
| # | Skill | Severity | Finding | Fix (owner) |
|---|---|---|---|---|
| F1 | eh-runtime | **blocking** | Its main failure is "Auto must stop at a choice". The test for that is `src/app/readingController.test.ts:194`, but the Verification command `npx vitest run src/engine src/app/readingTiming.test.ts` does not include that file. A regression there would leave the stated check green. | Add `src/app/readingController.test.ts` to the command (R09) |
| F2 | eh-persistence | should-fix | The main failure is "restore twice, check decision history and key count". The listed vitest set restores only once (`psyche.test.ts:84`). No test restores twice (grep for "twice/again" in restore, psyche and persistence tests finds none). | Add a double QUICK_LOAD case, or name it as a planned gap (R12) |
| F3 | eh-performance | should-fix | `frame-stats.mjs` has no renderer field and no check for software renderers (0 matches for swiftshader/software). A SwiftShader run from headless CI passes as an `OBSERVATION` and can't be told apart from a run on a real GPU. | Require a `renderer` field in the run JSON and fail when a GPU claim comes from a software renderer. It can reuse `SOFTWARE_RENDERER` from eh-verification (R14) |
| F4 | eh-backend | note | `server/` does not exist, so the main failure (a retried save duplicates or overwrites) cannot be caught now. The skill says so and gates the inject tests on Core approval. That is honest, not a defect. | Re-review when `server/` lands |
| F5 | eh-a11y-i18n | note | Duplicate live announcements are a manual tier marked UNKNOWN until a real NVDA/VoiceOver run. The script covers graphemes only. That is correct scoping. A Playwright accessibility-tree assertion could cover part of it. | Optional PROPOSAL (R08) |
| F6 | eh-cache | should-fix | `audit-dist.mjs dist` passes on a `dist/` built at 2026-12-18 17:03, older than the working tree. A stale `dist` gives a false PASS. | Add "rebuild or record the build time and SHA of `dist`" to Verification (R13) |
| F7 | eh-story, eh-theology, eh-existential | note | Their scripts and greps check structure (fields, labels, removed jargon). The main failures (lost ambiguity, a second reading of John 19, Kierkegaard ≠ Sartre) are judgements; each skill correctly routes them to the rubric with stated PASS criteria. Self-reported "looks fine" must not replace the rubric. | none |
| F8 | eh-game-theory | note | The outcome check runs a scratch `.mts` file outside the repo. That works, but it is the only manual step with no recorded expected output in SKILL.md (it points to the asset). | Paste the 4 expected outcomes inline (R04) |
| F9 | eh-media, eh-vn-ui | note | Their main failures (old-epoch callback; Continue shown only when valid) are caught by repository tests they name (`mediaEffects.test.ts` has 5 epoch references; `glass-ui.spec.ts:13`). Fine, but both test files fall under `npm run e2e`/`verify`, which this skill and the others defer to Core. | none |
| F10 | eh-verification (own) | should-fix | `check-evidence.mjs` validates the manifest but not the event trace (#9): a trace hop without an anchor or a test is not caught by any machine check, only by rubric V8. | Add a trace checker or a rubric row (R15, next round) |
| F11 | artifacts.json | note | A9 lists consumers `eh-runtime, eh-psyche, eh-persistence, eh-continuity`. The trace asset also credits `eh-vn-ui` (hop 4), and artifacts.json leaves it out. | Add `eh-vn-ui` to A9 consumers (Director) |
| F12 | all with scripts | note | Every Verification line passes a file path to `node --test`, and three skills warn that passing a directory fails on Windows/Node 24 (reproduced). The rest of the library is consistent with that. | none |

## Verdict
No skill reports a check it cannot run. One blocking gap (F1): the stated command misses the test for the skill's main failure. Four should-fix items (F2, F3, F6, F10) are places where a green check could still hide the main failure. Native routing and the e2e/verify runs were not observed here (UNKNOWN; Core runs them).
