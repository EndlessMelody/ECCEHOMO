# Persistence contract · SaveV1 on IndexedDB v1, as shipped + two proposals   (shared artifact #6, persistence half)

Owner: eh-persistence (R12). API half: [completions](../../eh-backend/assets/api-contract-completions.md), [error catalogue](../../eh-backend/assets/api-contract-errors.md), [save sync (PROPOSAL)](../../eh-backend/assets/api-contract-save-sync-PROPOSAL.md). Consumers: eh-runtime (RESTORE), eh-psyche (derived state, PROTOTYPE), eh-verification (tests), eh-vn-ui (messages), eh-cache (graphHash skew).
Proposal / ADR: P-002 (save store, as implemented); new items below are PROPOSAL · Branch: `feat/p-005-living-cathedral` @ `7169d9c` · Class: A/B review, no schema change.

## 1. Schema delta
| Store / field | Before | After | DB_VERSION | schemaVersion | Label |
|---|---|---|---|---|---|
| `saves` (keyPath `slot`, index `byWriteSeq`) | — | unchanged | 1 → 1 | 1 → 1 | FACT |
| `profile` (keyPath `profileId`) | — | unchanged | 1 → 1 | — | FACT |
| `saveBackups` (keyPath `slot`, one generation) | — | unchanged | 1 → 1 | — | FACT |
| PROTOTYPE psyche (stats, `brass-key`, memories) | not stored | not stored (derived from `run.decisions`) | — | — | FACT, `src/app/psyche.ts:1-3` |
Full map: [../references/schema-map.md](../references/schema-map.md).

## 2. Validation (read path, in order) — FACT, `codec.ts:56-69`, `selectors.ts:41-49`
| Step | Rule | Error code | Message |
|---|---|---|---|
| unsafe scan | no `__proto__`/`constructor`/`prototype`, no symbol keys, depth ≤ 8 | corrupt | Bản lưu bị hỏng. |
| envelope | `StoredSlot` strict (row) / `PortableSave` strict (file, ≤ 2 MiB) | corrupt / too-large | … / Tệp quá lớn (tối đa 2 MiB). |
| version | `schemaVersion > 1` → stop | future-schema | Bản lưu đến từ phiên bản mới hơn. |
| body | `SaveBody` strict; decisions ≤ 512, flags ≤ 256, seq ≤ 100 000 | corrupt | Bản lưu bị hỏng. |
| checksum | SHA-256 of canonical JSON = `sum` / `checksum` | corrupt | Bản lưu bị hỏng. |
| identity | `graphHash` = build's T01 hash | graph-mismatch | Bản lưu thuộc nội dung khác của trò chơi. |
| path | `verifyRun(graph, run)` | corrupt | Bản lưu bị hỏng. |

## 3. Write path — FACT, `idb.ts:77-115`, `commit.ts:28-47`
- Transaction: `saves`, `profile`, `saveBackups` · readwrite · `durability: 'strict'` (saves are rare; Chrome default became relaxed in 121, R12-S07).
- Prepared before tx: body (`bodyOf`), `sum` (`persistence.ts:173-174`). Inside: profile get → slot get → pure `planCommit` → backup put → slot put → profile put → `tx.done`.
- Guards: Web Locks writer (`locks.ts`; a missing API or a rejected request both yield writer, `locks.ts:6,14`; lock never re-requested, so a reader tab must reload after the writer closes), lease `${sessionId}:${epoch}` (`commit.ts:30`), `expectedRevision` for `slot` targets only. Auto/quick: lease only.

## 4. Conflict and retry examples
| Case | Request | Stored before | Result | Retry rule |
|---|---|---|---|---|
| Two writers, same manual revision | `{slot:'manual-02', expectedRevision:0}` ×2 | rev 0 → 1 after first | second: `conflict expected 0 actual 1`, rows unchanged (`store.test.ts:47-54`) | refresh list (`persistence.ts:201`), player re-chooses; never auto-retry |
| Import into a slot that moved | `importText(…, 'manual-05', 0)` twice | rev 1 | "Ô này vừa thay đổi ở nơi khác…" (`persistence.test.ts:290`) | pick an empty slot |
| Stale writer after other tab took lease | auto, lease L1 after `point(L2)` | lease L2 | `stale`, tab read-only (`store.test.ts:64-72`) | none; reload tab |
| Autosave queued before Load | auto from epoch e-1 | — | dropped (`dropBelow`) or aborted; Continue unchanged (S10) | none |
| Quota | quick save | rev n | `quota`, rows/backups/profile unchanged (S09) | no automatic retry; next save point tries again; export offered |
| Save-sync PROPOSAL (server): retry of a write that already committed | `PUT` same `Idempotency-Key`, same `If-Match` | server r+1 already | **idempotency-key lookup runs before the revision precondition, in the same IMMEDIATE transaction**: replay stored 200, no second write, no false 412 ("Ô này vừa thay đổi…" for the player's own save). Order: key lookup → precondition → write + backup → store response → commit | eh-backend test S3 ([save-sync PROPOSAL](../../eh-backend/assets/api-contract-save-sync-PROPOSAL.md), DR-eh-backend-05); not implemented, contradicts §14 |
| SQLite DESIGN: `SQLITE_BUSY` | — | — | wait `busy_timeout` 3000 ms (proposed budget) then 503 | per eh-backend error catalogue |

## 5. Backward / forward compatibility
| Reader build | Stored data | Expected | Test |
|---|---|---|---|
| current (v1) | v2 row | future-schema, row kept, Continue falls back | `store.test.ts` "newer schema" ✔ |
| hypothetical v2 | v1 row | migrated in memory, row unchanged until next commit | M01–M09 ([migration-fixtures](../references/migration-fixtures.md)) — PROPOSAL |
| any | other `graphHash` | graph-mismatch, row kept; mapping only if Core approves | `store.test.ts` ✔ |
| older code | DB opened at a higher version | `VersionError` → unavailable, volatile, export works | none — add with DR-05 |

## 6. Failure and recovery (matrix rows)
| Row # | Failure | Data effect | UI | Test |
|---|---|---|---|---|
| 6 | Quota on commit | none (atomic) | Phiên này chỉ lưu tạm… + Xuất bản lưu | S09 unit + e2e ✔ (sync-throw only) |
| 8 | versionchange from other tab | none | **silent** today | none — PROPOSAL DR-05 |
| 9 | blocked upgrade | queue may stall | **silent** today | none — PROPOSAL DR-05 |
| 10–11 | two writers | none for loser | conflict / read-only | ✔ |
| 13 | restore twice | profile pointer only | identical | OBSERVATION probe ✔ — add test |
| 16 | backup evicted after 2 overwrites | older backup replaced | none | OBSERVATION probe |

## 7. Recovery tests
| ID | Kind | Steps | Expected | Status |
|---|---|---|---|---|
| RT-1 restore twice | vitest | q0:a → q1, Quick save, q1:a, Quick load ×2 | decisions `[q0:a]`, one `brass-key` held (PROTOTYPE), history equal, rows+backups equal | probe passed 2026-12-18; PROPOSAL to add to `psyche.test.ts` |
| RT-2 quota keeps last valid save | vitest + e2e | valid quick save, then failing commit | rows, backups, profile equal; `saveState:'error'`; export has current node | ✔ exists (S09) |
| RT-3 async quota abort | e2e (Chromium) | tx aborts at commit with `QuotaExceededError` | same as RT-2 | PROPOSAL (gap) |
| RT-4 versionchange notice | e2e two pages | page B opens `eccehomo` v2 | page A shows reload notice, no row changed | PROPOSAL (DR-05) |
| RT-5 triage of a reported file | node | `triage-save.mjs file --graph-hash …` | verdict matches matrix row | ✔ script + 8 tests (schema-ok ≠ loadable; replay in app) |

## 8. Rollback
Read-path/test additions revert cleanly (no data written). DR-05 is UI wiring only. Never ship a lower `DB_VERSION`.

## 9. Open questions for Core
- Should `saveBackups` become a player-facing "restore previous version" (needs UI and a rule never to back up an invalid row over a valid backup), or stay an internal safety net?
- Land DR-05 (versionchange/blocked notices) now, before any DB v2 proposal?
