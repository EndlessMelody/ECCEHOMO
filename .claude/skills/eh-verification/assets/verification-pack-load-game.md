---
type: verification-pack
scenario_id: LG (load game regression)
owner: eh-verification (R15)
base_sha: 7169d9c + uncommitted Glass UI working tree
status: ready-to-run
verdict: inconclusive    # only `npx vitest run src/engine` was executed for this pack (17/17 passed, 2026-12-18)
---

# Verification pack · LG · Loading a game restores exactly the accepted run, once

Filled ECCEHOMO example. Names from the Psyche script (`Eliora`, `brass-key`, `fides/voluntas/memoria`) are **PROTOTYPE**, not canon (`src/content/psyche.ts:1-4`). Mock text has no story; options are labeled "Mock A" / "Mock B".

## 1. Acceptance criterion
- Behavior: after a load the player is on the saved node, every earlier decision still counts exactly once, nothing derived from a later (unsaved) decision survives, and no save row is written by the load itself.
- Source: T06 and T10 in `docs/system-design.md` §15; `reduce` RESTORE branch (`src/engine/reduce.ts:35-44`); Psyche is a projection of `decisions` (`src/app/psyche.ts:1-3`, `src/app/createSession.ts:108-117`).
- Oracles: (a) **specified**: fixture graph from `tests/e2e/fixture.ts:6-8`, which reads the generated graph, never the app runtime; (b) **derived**: `derivePsyche(rules, decisions)` recomputed from the saved decisions is the expected Psyche view; (c) **implicit**: no page error, no request outside the shell (`tests/e2e/multimodal.spec.ts:105-126` request ledger).

## 2. Scenario matrix
| ID | Fixture (seed · hash · mask) | Start state | Input | Expected state | Expected presentation | Observed | Evidence | Recovery |
|---|---|---|---|---|---|---|---|---|
| LG-01 | 42017 · 2f61…7981 · 0 | fresh profile | Bắt đầu → read to q0 → Continue | node q0, `decisions` [], save rows byte-identical before/after | choice screen with Mock A/B | covered by `save-flow.spec.ts:52` (S02); not run by R15 | readSaves dump, trace | new context per test |
| LG-02 | 42017 · … · 0 | at m0.0, quick save seq 0 | read to m0.2 → Tải nhanh → confirm | node m0.0, continue slot = quick | dirty-load alertdialog first | `save-flow.spec.ts:146` (S06); not run | trace, readSaves | — |
| LG-03 | 42017 · … · 0 | at q1, seq 46, decisions [q0:a] | Lưu nhanh → Mock A at q1 → Tải nhanh → confirm | node q1; decisions [q0:a]; Psyche brass-key `held`, count 1, one item; chapel locked | Hồ sơ Eliora › Hành trang shows `× 1` | app level `psyche.test.ts:84`; browser level `glass-ui.spec.ts:148`; neither run by R15 | see manifest `evidence-manifest-load-game.json` | `s.dispose()`; new context |
| LG-04 | 42017 · … · 1 | at q1, decisions [q0:b] (key left) | Mock A at q1 → save → load | fallback outcome only: voluntas +1, chapel locked, key `left` count 0 | offer reads "Thử cánh cửa nhà nguyện đã khóa" | **GAP**: projection covered (`psyche.test.ts:57`), restore path not | add vitest beside LG-03 | — |
| LG-05 | 42017 · … · 0 | load accepted while an old stamp is in flight | dispatch ADVANCE with pre-load stamp | REJECTED stale; node unchanged | no line jump | engine: `reduce.test.ts:108` **executed, passed** (17/17 file) | vitest console | — |
| LG-06 | 42017 · … · 0 | deferred autosave pending | load quick save | autosave must not supersede the load | — | `save-resilience.spec.ts:149` (S10); not run | trace, readSaves | — |
| LG-07 | 42017 · … · 0 | quick row whose `run` is not a path in this graph | Tải nhanh | RESTORE rejected `invalid`, prior state kept, row kept for export | recovery message, no crash | engine `verifyRun` (`src/engine/replay.ts:11`); browser path **GAP** | vitest + readSaves | restore row from `saveBackups` |
| LG-08 | as LG-03 | mobile project (iPhone 13 emulation) | same as LG-03 | same state | same `× 1` text | `glass-ui.spec.ts:148` runs in both projects; emulation is **not** a real iPhone (§15 budget note) | trace | — |

## 3. Reproduction script (LG-03)
```text
Repro LG-03
  seed        : 42017
  graphHash   : 2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981
  buildId     : dev                       # src/main.tsx:31 falls back to "dev" when VITE_BUILD_ID is unset
  gitSha      : 7169d9c + dirty tree      # "dev" alone is not reproducible
  mask        : 0                         # q0 → a, q1 → a
  seq         : 46                        # q0 is seq 20 (save-flow.spec.ts:55 waits for seq 20); 20 + CHOOSE + 5 a0 lines + 20 m1 lines = 46 (INTERPRETATION from §11 topology; confirm with data-save-seq)
  input       : Bắt đầu; Tiếp to q0; Mock A; Tiếp to q1; Menu → Lưu nhanh; Mock A; Menu → Tải nhanh → confirm; Menu → Hồ sơ Eliora → Hành trang
  browser     : chromium, Playwright 1.66.0, project desktop, reducedMotion reduce
Steps
  1. npm ci && npm run mock                              # expect hash 2f61…7981, 373 nodes
  2. npx vitest run src/app/psyche.test.ts               # app-level oracle, no browser
  3. npm run verify, then npx playwright test tests/e2e/glass-ui.spec.ts -g "brass key" --project=desktop
Expected
  data-node-id = q1; [data-item="brass-key"] count 1; count-brass-key "× 1"; [data-memory="chapel"] data-unlocked "false"
Observed
  (blank until run; R15 ran only step 2's sibling `npx vitest run src/engine`: 17 passed)
Minimal automated form
  psyche.test.ts "save → use key → restore gives back exactly one key" (already exists)
```

## 4. Evidence manifest
Machine-checked copy: [evidence-manifest-load-game.json](evidence-manifest-load-game.json) (`check-evidence.mjs` → `ok`).

| Artifact | Kind | Proves | Cannot prove | Conditions |
|---|---|---|---|---|
| `npx vitest run src/engine` output | vitest (executed) | CHOOSE records one decision; RESTORE makes earlier stamps stale | Psyche, IDB, UI | vitest 5.1.2, Node v24.22.3, Windows 11, 258 ms |
| `psyche.test.ts:84` | vitest (planned) | restored decisions → one held key | IndexedDB, rendering | MemorySaveStore, fixed `now` |
| Playwright trace (on failure only) | trace | actions, DOM snapshots, console, network of the page | audio, GPU, real phone | `trace: 'retain-on-failure'` |
| `readSaves(page)` dump | idb-dump | quick row holds [q0:a] at q1; no Psyche field stored | crash durability | DB `eccehomo` |
| Screenshot of Hành trang | screenshot | how it looked once | no-network, focus, stored state, other GPUs/fonts | 1280×720, review aid only |

## 5. Bug report
None filed: no row has failed in an executed run.

## 6. Regression tests
- Existing: `src/app/psyche.test.ts:84`, `tests/e2e/glass-ui.spec.ts:148`, `src/engine/reduce.test.ts:108`.
- Proposed (PROPOSAL, needs implementer): LG-04 restore after the key was left; LG-07 browser-level invalid-row restore; a fast-check model run for T02 (fast-check 5.0.1 is in `package.json:53` but no file imports it).
