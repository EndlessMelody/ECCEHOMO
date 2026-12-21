# eh-verification · Rationale and decision records

Format: [shared decision record](../../../../docs/skills/shared/decision-record.md). Source IDs refer to [sources.md](sources.md).

## Evidence-limits table (what each artifact can and cannot carry)

| Artifact | Can establish | Cannot establish | Conditions to record | Basis |
|---|---|---|---|---|
| vitest result (`*.test.ts`) | the asserted property of pure/app code under the given fixture and fake clock | DOM, IndexedDB, real timers, browser engines | vitest version, Node, seed, store (Memory vs IDB) | FACT `vitest.config.ts:3`; R15-S06 |
| fast-check model run | property over many generated command sequences; minimal counterexample with seed + path | properties the model does not express; that the model is right | seed, path, numRuns, model version | R15-S07 |
| Playwright result (pass/fail) | that assertions held in that browser project | anything not asserted; real devices (iPhone 13 project is emulation) | project, browser version, viewport, reducedMotion | FACT `playwright.config.ts:10-17`; §15 note on WebKit vs real iPhone |
| Playwright trace | ordered actions, DOM snapshots, console, network requests of the page | audio; GPU quality; passing runs (only kept on failure here) | `trace` mode | R15-S01; FACT `playwright.config.ts:4` |
| Request log / HAR / CDP ledger | which requests the page (and, with CDP, initiators) made and how they ended | requests outside the observed scope (other contexts, service workers unless captured, other processes) | listener scope, start time, browser | R15-S03; FACT `tests/e2e/multimodal.spec.ts:120-148` |
| Screenshot / `toHaveScreenshot` | pixels at one instant in one environment | network silence, focus order, screen-reader output, stored state, other OS/GPU/fonts | OS, browser, viewport, fonts, hover position | R15-S02 |
| Video (Playwright `video`) | visual sequence over time, scaled to fit 800×800 | audio: docs do not mention an audio track, so treat as silent | mode, size | R15-S04 (UNKNOWN on audio, treated conservatively) |
| Audio API log (instrumented `Audio`/`AudioContext`) | whether audio objects were created/played | what a speaker emitted | instrumentation, browser | FACT `tests/e2e/multimodal.spec.ts:68` |
| WebGL renderer string | which rasterizer answered (e.g. SwiftShader) | real GPU performance when software; may be masked by privacy settings | renderer, `failIfMajorPerformanceCaveat`, pinned tier | R15-S11; FACT `src/stage/cathedral/quality.ts:13,98-112` |
| IndexedDB dump (`readSaves`) | rows, revision, sum, decisions at that moment | crash durability; which row the next load picks | DB name, stores | FACT `tests/e2e/fixture.ts:85-111` |
| Self-report ("looks right", model confidence) | nothing testable | everything | — | master-prompt-kit §G; R15-S09 |

## DR-eh-verification-01 · Lowest failing layer first   (label: PROPOSAL)
- **What:** a regression is first written at the lowest layer that can fail (engine → app → browser), and only the residue goes to Playwright.
- **Why:** engine and app tests are pure/deterministic (no clock, randomness; FACT `src/engine/reduce.ts:1`, fake clock `src/app/testing/fakeClock.ts:4`) and ran here in 258 ms (OBSERVATION, 17 tests, Windows 11, Node v24.22.3). Playwright runs share CPU with WebGL and are ordered to avoid starving reading tests (FACT `playwright.config.ts:13-16`).
- **Evidence:** OBSERVATION above; R15-S06, R15-S07.
- **How:** procedure step 3 in SKILL.md.
- **Alternative:** "every bug gets an e2e test". Same criteria: higher fidelity for DOM/IDB, but slower, flakier, and on a shared machine often not runnable; reject as default, keep for DOM/IDB/network/renderer behavior.
- **Cost and failure case:** a pure test can pass while wiring is broken (e.g. memo in `createSession.ts:106-117`). Mitigation: keep one browser-level test per user-visible chain (`glass-ui.spec.ts:148`).
- **Verification:** each matrix row names its layer; reviewer rejects an e2e-only row whose oracle is pure.
- **Revisit when:** browser-mode vitest is adopted, or e2e becomes cheap on CI.

## DR-eh-verification-02 · Machine-check evidence claims   (label: PROPOSAL)
- **What:** an evidence manifest JSON with `proves`/`cannotProve`/`conditions` per artifact, checked by `scripts/check-evidence.mjs` (R1–R9).
- **Why:** the commonest false positive in multimodal QA is a true artifact used for a claim it cannot carry (screenshot → "no traffic", silent video → "audio ok", SwiftShader → "GPU fine").
- **Evidence:** R15-S01…S04, R15-S11; CLAUDE.md bug-report fields; R15-S10 (oracle problem: deciding correctness is the bottleneck; humans remain the fallback oracle).
- **How:** fill the starter pack, export the manifest, run the checker.
- **Alternative:** prose checklist only. Cheaper, but nothing fails when a field is missing; rejected as sole control, kept as the review rubric.
- **Cost and failure case:** the checker only sees declared `claims`; an author can omit a claim to dodge a rule. Reviewer compares prose verdict with declared claims (rubric V6).
- **Verification:** `node --test …/check-evidence.test.mjs` → 10 pass (OBSERVATION, 2026-12-18).
- **Revisit when:** a new artifact kind (audio capture, real-device farm) is introduced.

## DR-eh-verification-03 · Mask-encoded routes as the reproduction key   (label: FACT for the mock, PROPOSAL for real content)
- **What:** reproduce a route by mask (bit i → option at `q<i>`), cross-checked against stated decisions (rule R8).
- **Why:** §11 fixes topology (12 binary choices, 4,096 routes) so mask + seed + graphHash pin a path exactly.
- **Evidence:** FACT `docs/system-design.md` §11 ("bit thấp nhất của mask điều khiển lựa chọn đầu").
- **Alternative:** record the click list only. Human-readable but ambiguous when labels repeat ("Mock A" everywhere). Keep both.
- **Failure case:** real content with loops or >2 options breaks the mask; §11 itself says to switch to reachability and property tests. STOP using R8 then.
- **Revisit when:** a real graph replaces the mock.

## Second plausible design (rejected): golden-screenshot suite as the regression backbone
Use `toHaveScreenshot` on every screen state as the main regression oracle. Rejected because baselines differ across browsers, platforms, hardware and headless mode (R15-S02), the dev machine is Windows while CI is ubuntu (FACT `ci.yml:21`), WebGL is software-rendered in CI (FACT comment `playwright.config.ts:13`), and pixels cannot carry state, focus, traffic or audio. Kept in a narrow role: `playwright.visual.config.ts` captures for human review, never as a pass/fail oracle without a pinned environment.

## Failure scenarios this skill must catch
1. **Vacuous pass:** `test.skip` on "no WebGL2" (`environment.spec.ts:14-15`) reports green while the cathedral was never rendered. Evidence must say "skipped", not "passed".
2. **Stale fixture:** e2e oracle reads `graph.json` (gitignored); if `npm run mock` was run with seed 1, assertions still agree with the app — both wrong. Always record the hash.
3. **Non-unique build:** `buildId` defaults to `dev` (`src/main.tsx:31`); two different builds share the id. R2 demands a git SHA.
4. **Declared dependency, missing test:** fast-check 5.0.1 is in `package.json:53` but no file imports it, so T02 is not implemented as a property test (FACT by grep, 2026-12-18).

## Maintenance
Re-verify anchors when `playwright.config.ts`, `fixture.ts`, `persistence.ts` or `psyche.ts` change; re-run the script test when the manifest shape changes; replace PROTOTYPE rows when canon lands.
