# Review rubric (eh-runtime)

Apply to any diff touching the anchors in SKILL.md. A single FAIL in sections A–C blocks the change; D–E are advisory unless the change claims to address them.

## A. Ownership and stamps
| # | Check | Pass | Fail |
|---|---|---|---|
| A1 | Navigation goes through `dispatch` → `handleIntent` → `reduce` | no new `reduce`/`send` call outside `engine/` and `createSession.ts` | a component or timer navigates directly |
| A2 | UI advance uses `READ_ADVANCE` | grep of `src/ui` shows no `type: 'ADVANCE'` | raw `ADVANCE` from UI (DR-eh-runtime-03) |
| A3 | Inputs carry the stamp of the view they were issued from | stamp captured at render/schedule time | stamp re-read from `getView()` at fire time |
| A4 | RESTORE/START/RETURN_TITLE bump epoch | `reduce.ts:31,41,49` unchanged or tested | epoch reused |

## B. Timing and cancellation
| # | Check | Pass | Fail |
|---|---|---|---|
| B1 | Deferred callbacks check token + stamp + paused + disposed | all four guards present | any guard missing |
| B2 | New overlay calls `setOverlay(name, open)` on open and close, and is listed in `overlays` | symmetric, listed | asymmetric or unlisted |
| B3 | Resume uses remaining active time | test asserts `deadline − elapsed` | full delay restart or catch-up |
| B4 | Hidden tab pauses and releases held Skip | `'hidden'` reason + `releaseSkip` | any timer fires while hidden |
| B5 | Effects mirror setup in cleanup (StrictMode) | returns detach/unsubscribe | listener leak or one-sided cleanup |

## C. ECCEHOMO invariants (tests must exist and pass)
| # | Invariant | Evidence required |
|---|---|---|
| C1 | Auto and Skip never pick an option; default settings turn Auto off at choice | vitest at controller or session level |
| C2 | READ_ADVANCE during reveal completes text without seq change | vitest |
| C3 | Stale stamp: controller ignores, reducer `REJECTED stale` | vitest |
| C4 | Restore resets Auto/Skip and does not replay `NODE_ENTERED` | vitest (`reduce.test.ts:99`, controller :293) |
| C5 | `npx vitest run src/engine src/app/readingTiming.test.ts src/app/readingController.test.ts src/app/session.test.ts src/app/playthrough.test.ts` passes (or the wider `src/engine src/app`); `readingController.test.ts` must be in the run because it holds C1 (`:194`) | pasted file and test counts; FAIL if `readingController.test.ts` is absent |

## D. Evidence hygiene
- D1 Labels FACT/WIP/OBSERVATION/PROPOSAL on each claim; WIP files named.
- D2 Library claims match `package.json` versions or say they could not be matched.
- D3 Any numeric constant introduced without evidence is labelled "proposed budget" with a calibration method.

## E. Scope
- E1 No change to `SaveV1`, mock hash, dependencies or narrative content.
- E2 Design divergences reported, not silently resolved (see worked-example table).
