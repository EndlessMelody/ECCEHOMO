---
type: event-trace
owner: eh-verification
consumers: [eh-psyche, eh-continuity, eh-runtime, eh-persistence, eh-vn-ui]
event: q1/a "Mở cửa nhà nguyện bằng chìa khóa" (PROTOTYPE)
fixture: { seed: 42017, graphHash: 2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981, mask: 0, seq: 46 }
status: anchored             # every hop read on 2026-12-18; one test file executed (src/engine), the rest planned
---

# Event trace · q1/a · Eliora opens the chapel with the brass key (PROTOTYPE)

**Canon status.** `Eliora`, `brass-key`, `chapel`, `fides/voluntas/memoria` come from the uncommitted working script `src/content/psyche.ts` (its header, lines 1-4, says it stands in "until real content lands"). Nothing here is CANON. The mock graph nodes `q0`, `q1` are real (`docs/system-design.md` §11).

Precondition: decisions so far `[q0:a]` (key taken, `src/content/psyche.ts:63`), current node `q1`, seq 46 (INTERPRETATION: q0 is seq 20 per `tests/e2e/save-flow.spec.ts:55`; +1 CHOOSE, +5 lines of `a0`, +20 lines of `m1`).

| # | Hop | Input → output | Anchor | Invariant | Test | Evidence |
|---|---|---|---|---|---|---|
| 1 | Accepted command | Click "Mock A" → `{type:'CHOOSE', at:{runId,epoch,seq:46,nodeId:'q1'}, optionId:'a'}` | stamp check `src/engine/reduce.ts:54-61` | a command with any stale stamp field is REJECTED stale, never applied | `reduce.test.ts:56` "CHOOSE records exactly one decision; replaying it is stale" | **executed** `npx vitest run src/engine`: 17/17 passed (R15, 2026-12-18). Cannot show UI double-click handling (that is T03, `first-choice.spec.ts`) |
| 2 | Pure reduction | state(q1, [q0:a]) → state(a1.0, seq 47, [q0:a, {seq:46,q1,a}]) + `NODE_ENTERED a1.0` | `src/engine/reduce.ts:70-74` | exactly one decision appended; seq +1; no clock or randomness | same as 1 | as 1 |
| 3 | Derived projection | decisions → `derivePsyche`: `requires:'brass-key'` met (state `held`) → key `spent`, memory `chapel`, memoria 3→5 | `src/app/psyche.ts:27-32` resolve, `:40-54` fold; rules `src/content/psyche.ts:67-71` | projection is a pure function of decisions; nothing Psyche-specific is stored | `psyche.test.ts:47` (opened) and `:57` (no key → fallback) | planned, not run by R15 |
| 4 | View / presentation | `getPsyche()` memoised per RunState → `GameShell` `useSyncExternalStore` → `PsychePanel` `[data-item="brass-key"]`, `count-brass-key` "× 0", `[data-memory="chapel"][data-unlocked=true]`; rail label "Hành trang" (no count) | `src/app/createSession.ts:106-117`; `src/ui/GameShell.tsx:32`; `src/ui/PsychePanel.tsx:66-78`; `src/ui/CharacterRail.tsx:37` | the panel shows what the projection says, nothing cached across runs | `psyche.test.ts:107` (same object until the run changes); `glass-ui.spec.ts:148` (× 0, chapel unlocked) | screenshot is a review aid only: cannot show focus, stored state or traffic |
| 5 | Save commit | Lưu nhanh **before** hop 1: `bodyOf` → `SaveBody{schemaVersion:1, buildId, graphHash, seed, run{nodeId:q1, seq:46, decisions:[q0:a], flags:{}}}` → SHA-256 of canonical JSON → IDB `saves` row `quick`, `durability:'strict'` | `src/app/persistence.ts:135-147`, `:173-174`; `src/contracts/save.ts:36-48`; `src/storage/idb.ts:80` | the row contains decisions only; key state is *derived*, so it cannot drift from them | `glass-ui.spec.ts:148` (indirect); readSaves dump (`tests/e2e/fixture.ts:85`) | planned; a dump proves what was stored, not crash durability |
| 6 | Restore | Tải nhanh → confirm → `readSlots` checks graphHash + `verifyRun` → `RESTORE` → new epoch, decisions rebuilt from the graph path | `src/app/persistence.ts:92`, `:114-126`; `src/engine/reduce.ts:35-44`; `src/engine/replay.ts:11` | epoch+1 makes every pre-load stamp stale; an invalid path is rejected `invalid` | `reduce.test.ts:99`, `:108` | **executed** (same 17/17 run) |
| 7 | Re-projection | RunState changed → `getPsyche` recomputes over `[q0:a]` → key `held`, count 1, one item, chapel locked | `src/app/createSession.ts:110-114` | exactly one key after load; the spent outcome does not survive | `psyche.test.ts:84` "save → use key → restore gives back exactly one key" | planned |
| 8 | Evidence | manifest with §11 fields; each artifact with proves / cannot prove | `evidence-manifest-load-game.json` | no claim beyond what an artifact can carry (R1–R9) | `check-evidence.mjs` | **executed**: `ok` |
| 9 | Regression test | browser-level end-to-end of hops 1–7 | `tests/e2e/glass-ui.spec.ts:148-184` | the whole chain in a real page with IndexedDB | Playwright desktop + mobile projects | not run (shared machine rule) |

## Counterfactual rows
| Variation | Expected difference | Test |
|---|---|---|
| q0:b then q1:a (mask 1) | fallback outcome "Thử cánh cửa nhà nguyện đã khóa": voluntas +1, key stays `left`, chapel locked | `psyche.test.ts:57` (projection); restore path is a **GAP** (LG-04) |
| q0:a then q1:b (mask 2) | key stays `held` count 1, fides +1 | `psyche.test.ts:52` |
| Replay the q1 CHOOSE stamp after the load | REJECTED stale, no second decision | `reduce.test.ts:108` |
| Autosave pending when the load lands | the load wins | `save-resilience.spec.ts:149` (S10) |

## Breaks this trace guards against
- Persisting `items`/`stats` alongside decisions: two sources of truth, and a restored save could hold a spent key *and* a held key. The design avoids it (`src/app/psyche.ts:2-3`); a reviewer must reject any diff that adds Psyche fields to `SaveBody` without a proposal.
- Memo keyed on something other than RunState identity: the panel would show the spent key after a load.
- Rules that name a missing node/option: `checkPsycheRules` drops them (`src/app/psyche.ts:12-24`), and `psyche.test.ts:16` fails the build.

## Contributions
eh-verification: this trace, oracles, evidence limits. eh-psyche: rules and projection invariants. eh-runtime: hops 1–2, 6. eh-persistence: hop 5 and row validation. eh-vn-ui: hop 4 presentation and focus.
