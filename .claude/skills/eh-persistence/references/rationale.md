# Rationale (decision records)

Format: [decision-record.md](../../../../docs/skills/shared/decision-record.md). Source IDs in [sources.md](sources.md).

### DR-eh-persistence-01 · One readwrite transaction for slot, backup and pointer   (label: FACT for current code; rule is PROPOSAL to keep)
- **What:** every save writes `saveBackups`, `saves` and `profile` in one `readwrite` transaction with `durability: 'strict'` (`src/storage/idb.ts:80-103`).
- **Why:** the player must never see Continue pointing at a slot that was not written, or lose the last good save when the disk is full.
- **Evidence:** FACT, W3C abort undoes all changes of the transaction (R12-S01 §2.7.1). FACT, e2e S09 asserts rows, backups and profile unchanged after a quota throw (`tests/e2e/save-resilience.spec.ts:113-147`). OBSERVATION, R12 probe 2026-12-18 (vitest, MemorySaveStore with failing commit): rows, backups, profile unchanged and `saveState: 'error'`. INTERPRETATION, the last valid save survives quota because of atomicity, **not** because of `saveBackups` (the backup write is rolled back too).
- **How:** prepare body and SHA-256 before opening the transaction (`persistence.ts:173-174`); keep the plan pure in `commit.ts`; only IDB requests inside.
- **Alternative:** write-ahead copy (write new row to `saveBackups` first in its own tx, then swap). Same criteria: two transactions open a window where pointer and row disagree after a crash; more code; rejected.
- **Cost and failure case:** strict flush is slower (R12-S07 reports relaxed 3–30× faster in Chrome); saves are rare (choice points), so cost is acceptable. Failure: someone adds `await fetch()` or a `crypto.subtle` call inside the transaction → it auto-closes (R12-S02) → `TransactionInactiveError` → "unavailable".
- **Verification:** S09 unit and e2e; review check "no non-IDB await between `transaction()` and `tx.done`".
- **Revisit when:** a store such as `checkpoints` or `outbox` must be written with the save (§10 lists them in the same tx).

### DR-eh-persistence-02 · Derive psyche and other projections; persist only decisions   (label: FACT + PROPOSAL, PROTOTYPE subject)
- **What:** state that is a pure function of `run.decisions` (PROTOTYPE psyche: stats, `brass-key`, memories) is never stored.
- **Why:** prevents a restored run from carrying a stored key count that disagrees with its decisions (duplication on reload).
- **Evidence:** FACT, `src/app/psyche.ts:1-3, 34-54` derive from decisions; FACT, `psyche.test.ts:84-104` one restore gives exactly one key. OBSERVATION, R12 probe: restoring the same quick save twice gives identical decisions `[q0:a]`, identical history and one `brass-key` `held`, and leaves rows and backups unchanged.
- **How:** new projection → pure function + test; if a value cannot be recomputed (e.g. random roll), persist the *input* (seed, decision) not the output.
- **Alternative:** persist a psyche snapshot in `run.flags`. Faster to read, but two sources of truth; requires schema validation of every stat and item; restore must reconcile. Rejected.
- **Cost and failure case:** derivation cost grows with decisions (≤ `MAX_DECISIONS` 512, trivial). Failure: rules change between builds → the same decisions give different stats. That is a content-version question: tie rules to `contentVersion` and treat a change like a `graphHash` change (eh-cache, eh-psyche).
- **Verification:** restore-twice test (worked example).
- **Revisit when:** a projection needs non-replayable input, or `flags` start being written (today always `{}`, `persistence.ts:144`, and dropped on restore, `persistence.ts:257`).

### DR-eh-persistence-03 · Concurrency: lock for liveness, lease and revision for safety   (label: FACT)
- **What:** Web Locks `ifAvailable` picks one writer tab (`locks.ts:4-16`); the profile lease rejects stale writers (`commit.ts:30`); manual slots require `expectedRevision` (`commit.ts:33`).
- **Why:** two tabs must not silently overwrite each other.
- **Evidence:** R12-S03 locks are origin-scoped across tabs, `ifAvailable` yields `null`; R12-S04 BroadcastChannel gives no delivery guarantee, so it is only a "re-read" hint (`locks.ts:19-25`). §10 requires the revision check even without Web Locks.
- **Alternative:** BroadcastChannel-based leader election. No guarantee of delivery (R12-S04) → split brain. Rejected.
- **Cost and failure case:** auto/quick writes have no revision guard, only the lease; without Web Locks (or when the lock request rejects, `locks.ts:14`) a tab that starts a new epoch (`claim: true`) can take the lease from a live tab. Accepted by design; the loser becomes read-only.
- **Verification:** `persistence.test.ts` S08 ×2, `store.test.ts` conflict and stale cases, e2e S08 (Chromium).
- **Revisit when:** save sync to a server is proposed (see [api-contract-save-sync-PROPOSAL](../../eh-backend/assets/api-contract-save-sync-PROPOSAL.md)).

### DR-eh-persistence-04 · Migrate on read in memory, write on next commit   (label: PROPOSAL)
- **What:** future migrations run as pure `vN→vN+1` steps on decoded data; stored rows are only replaced by a normal commit that backs up the old row.
- **Why:** §10 "giữ nguyên save gốc"; §13.6 no in-place downgrade; a failing migration must not destroy the only copy.
- **Evidence:** R12-S07 (strict durability recommended for migration so the old copy can be recovered); R12-S01 upgrade tx exclusive.
- **Second plausible design (rejected):** bulk-migrate every row inside `upgradeneeded`. It is atomic and one-off, but (a) runs before the app can show UI or offer export, (b) a bug corrupts all 16 slots at once, (c) needs DB version bumps for body-only changes, (d) an older tab blocks it (matrix row 9). Chosen design is per-row, lazy, reversible.
- **Cost:** v1 parsing code stays in the build forever (small).
- **Verification:** fixtures M01–M09 in [migration-fixtures.md](migration-fixtures.md).
- **Revisit when:** Core ACCEPTs a schema change.

### DR-eh-persistence-05 · Surface versionchange and blocked   (label: PROPOSAL)
- **What:** pass `{ onVersionChange, onBlocked }` to `IdbSaveStore` in `main.tsx:18`; map blocked to the existing `blocked` message.
- **Why:** today both are silent (matrix rows 8–9); the first DB v2 deploy would make old tabs fail with "chỉ lưu tạm" and could stall the new tab's queue.
- **Evidence:** R12-S01 §2.1.1, §2.7.3; R12-S02 callbacks; §10 "nhắc tab còn lại reload".
- **Alternative:** do nothing until DB v2. Cheaper now, but the fix must ship in a build *before* v2 so old tabs already listen. Recommend landing it with or before the first v2 proposal.
- **Verification:** e2e with two pages, second page opens `eccehomo` at version 2 → first page shows reload notice; no row changed.
- **Revisit when:** DB v2 proposal opens.

### DR-eh-persistence-06 · SQLite durability for the DESIGN backend   (label: DESIGN + PROPOSAL)
- **What:** WAL, `synchronous=FULL` if a 201 must survive power loss (otherwise NORMAL is acceptable for telemetry), `busy_timeout` 3000 ms (§14, proposed budget), migrations in one transaction gated by `PRAGMA user_version`, `BEGIN IMMEDIATE` for write transactions, `foreign_keys=ON` per connection once any FK exists.
- **Evidence:** R12-S08..S11.
- **Cost:** FULL syncs each commit; volume is one row per completion, negligible.
- **Revisit when:** `server/` is created; calibrate busy_timeout from measured p99 lock wait.
