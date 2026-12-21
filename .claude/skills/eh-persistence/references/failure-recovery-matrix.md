# Failure and recovery matrix

Invariant for every row: **a failure changes no stored row** (saves, saveBackups, profile), never reports "Đã lưu", keeps gameplay running, and leaves an export path. Messages are `MESSAGES` in `src/app/persistence.ts:53-65`.

| # | Failure | Detected where | Data effect today | Player sees | Recovery path | Test today | Gap / PROPOSAL |
|---|---|---|---|---|---|---|---|
| 1 | Parse error / tampered row (bad JSON in file, schema fail, checksum mismatch) | `decodeRecord` / `decodePortable` (`codec.ts:56-69, 83-100`) | none; row kept, slot `invalid` (`selectors.ts:46`) | "Bản lưu bị hỏng." on the slot; Continue falls back by `writeSeq` | download raw row (`exportRaw`), load another slot; overwrite only with explicit confirm (revision kept, `selectors.ts:11-12`) | `store.test.ts` "newest save damaged" (S05), e2e S05/S07 | none |
| 2 | Unsafe keys / depth (`__proto__`, >8 deep) | `findUnsafe` before Zod (`codec.ts:33-43`) | none | "Bản lưu bị hỏng." | as #1 | `codec.test.ts` "rejects (not strips)" | none |
| 3 | Newer schema (`schemaVersion > 1`) | `futureVersion` (`codec.ts:47-50`) | none | "Bản lưu đến từ phiên bản mới hơn." | keep row; newer build loads it; never downgrade (§13.6) | `store.test.ts` "newer schema…" | none |
| 4 | `graphHash` mismatch | `codec.ts:66, 99` | none | "Bản lưu thuộc nội dung khác của trò chơi." | only a Core-approved node mapping (§10); never nearest-node guess | `store.test.ts` | mapping table not designed (UNKNOWN) |
| 5 | Path fails replay (`verifyRun`) | `selectors.ts:47-48`, `importText` | none | "Bản lưu bị hỏng." | as #1 | `restore.test.ts`, S07 forged seq | none |
| 6 | Quota exceeded on commit | `toError` maps `QuotaExceededError` (`idb.ts:23`) after the single tx aborts | **none**: backup put, slot put and profile put are one tx, all rolled back (W3C abort rule, R12-S01) | "Phiên này chỉ lưu tạm. Hãy xuất file…", durability `volatile` | Export current run; previous valid row still in `saves` | unit S09 (`persistence.test.ts:245`), e2e S09 asserts rows+backups+profile unchanged | e2e injects a **synchronous** throw from `put`; the real path is an async abort at commit. Add a case that aborts the tx with a `QuotaExceededError` on `tx.error` (PROPOSAL); it must accept `quota` or `unavailable` (an abort with `tx.error === null` rejects as `AbortError`; same message and durability, R11 review F3). No `storage.estimate()`/`persist()` call exists (DESIGN §10) |
| 7 | IDB unavailable (private mode, blocked, `indexedDB` undefined) | `main.tsx:18` picks `MemorySaveStore`; open errors → `unavailable` | nothing persisted | "chỉ lưu tạm" | export | S09 unit (unavailable) | none |
| 8 | `versionchange` from another tab (it opens a newer DB) | idb `blocking` closes this connection (`idb.ts:53-57`) | none | **nothing**: `IdbSaveStore()` is built without events (`main.tsx:18`) | next write reopens at v1 → `VersionError` → `unavailable`, volatile | none | Wire `onVersionChange` to a "reload to update" notice; flush first (§10 "Hai tab") (PROPOSAL) |
| 9 | This tab is newer and an old tab blocks the upgrade | idb `blocked` | open promise waits; FIFO queue stalls | **nothing** (no `blocked` code is ever produced) | close other tabs | none | Map `onBlocked` to `fail({code:'blocked'})` ("Hãy đóng các tab khác…") and stop queueing (PROPOSAL); UNKNOWN until DB v2 exists |
| 10 | Two writers, same manual slot, same `expectedRevision` | `planCommit` revision check inside tx (`commit.ts:33-35`) | second write: none | "Ô này vừa thay đổi ở nơi khác…", list refreshed | pick again / other slot | `store.test.ts` conflict, `persistence.test.ts` S04 | none |
| 11 | Two writers on auto/quick (no revision check) | lease (`commit.ts:30`) + Web Locks writer (`locks.ts:4-16`) | stale writer: none | "Tiến độ đang được lưu ở tab khác. Tab này chỉ đọc." | reader tab reads, cannot write | `persistence.test.ts` S08 ×2, e2e S08 (Chromium only) | without Web Locks, **or when `navigator.locks.request` rejects** (`locks.ts:14` `.catch(() => resolve(true))`), both tabs are writers until one claims; last claimer wins (by design). The lock is never re-requested (`locks.ts:12`): after the writer tab closes, **reload the reader tab** to write |
| 12 | Write from before a Load lands late | `dropBelow`, `AbortController`, lease (`persistence.ts:94-101, 263-265`) | none | status unchanged | — | S10 unit + e2e | none |
| 13 | Restore twice (same slot) | `load` → reducer `RESTORE` → `point` | profile pointer/lease only; rows and backups unchanged | same node, same decisions, same PROTOTYPE psyche | — | OBSERVATION: R12 probe 2026-12-18 passed (see worked-example) | add as permanent test (PROPOSAL) |
| 14 | Damaged profile row | `profileOf` rebuilds with max `writeSeq` (`commit.ts:14-18`) | rewritten on next commit only | nothing | Continue still finds newest | `store.test.ts` | none |
| 15 | Import too large | `bytes > MAX_IMPORT_BYTES` before reading (`persistence.ts:357`) and in `decodePortable` | none | "Tệp quá lớn (tối đa 2 MiB)." | — | S07 | none |
| 16 | Backup lost after 2+ overwrites | `saveBackups` holds one generation per slot | the older good backup is replaced | nothing | none in UI (`readBackup` unused) | OBSERVATION: probe, backup revision 2 after 3 quick saves | if Core wants "restore previous", surface `readBackup` and skip backing up an `invalid` row over a valid backup (PROPOSAL) |

## Triage order for a bug report
1. Get seed, graphHash, buildId, mask, seq, input, browser (§11).
2. `node .claude/skills/eh-persistence/scripts/triage-save.mjs <file> --graph-hash <hash>` → maps to rows 1–4, 15 (applies the `save.ts` limits and strict keys; output quotes untrusted strings).
3. If the verdict is `schema-ok`, load the file in the app (import into an empty slot) or run `verifyRun` in a vitest first: `schema-ok` does not replay the route. Only if that passes and behaviour is still wrong → eh-runtime. A recomputed checksum proves nothing about authorship (§10).
4. Never ask the player to clear site data before an export.

## SQLite (DESIGN backend) failure rows
| Failure | Expected handling (§14 + R12-S08..S11) |
|---|---|
| `SQLITE_BUSY` | `busy_timeout` 3000 ms (§14, proposed budget, calibrate from p99 write time); then 503 (eh-backend) |
| Crash mid-migration | migration inside one transaction before `listen`; version in `PRAGMA user_version` |
| Power loss after commit | durable only with WAL + `synchronous=FULL`; NORMAL may roll back the last commits |
| DB on network share | WAL unsupported; refuse to start |
