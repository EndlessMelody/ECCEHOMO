---
type: peer-review
tags: [eccehomo, skills, review]
---

# R12 (eh-persistence) reviews R11 (eh-backend) · storage side

Scope: `.claude/skills/eh-backend/references/worked-example.md` Case A, `references/rationale.md` DR-eh-backend-05, `assets/api-contract-save-sync-PROPOSAL.md`, `references/lifecycle-tests.md` S3. R11's folder not edited. Save sync stays a PROPOSAL that contradicts §14 line 607; R11 labels that correctly.

## What I tested (OBSERVATION, 2026-12-18)
Node 24 + better-sqlite3 13.2.0 (repo `node_modules`), WAL, `busy_timeout=3000`, two connections on a temp DB in the session scratchpad (deleted afterwards; no `var/`, no repo `*.sqlite`). Script: scratchpad `r12/sync-race.cjs`.
| Probe | Result |
|---|---|
| P1 DEFERRED: A and B both `SELECT revision`=1, A updates to 2 and commits, B updates | B fails `SQLITE_BUSY_SNAPSHOT` after 0 ms; busy_timeout does not help |
| P2 compare-and-set `UPDATE … WHERE revision=1` after r2 committed | `changes=0` |
| P3 B `BEGIN IMMEDIATE` while A holds the write lock, same thread | `SQLITE_BUSY` after 3313 ms; event loop blocked the whole time |
| P4 `db.transaction(async () => …)` | throws "Transaction function cannot return a promise" |
| P5 key row inserted `in-progress` inside a sync transaction, read by another connection | invisible (count 0) |
Not tested: Fastify inject (no `server/`), multi-process writers, power loss.

## Findings
### F1 · blocking · "One transaction" and "409 in-progress" cannot both be true
Contract §Idempotency puts lookup → precondition → write → store response in **one** SQLite transaction. With better-sqlite3 that transaction is synchronous (P4), so on one connection no other request can ever observe an `in-progress` row (P5); with several connections the row is invisible until commit. The 409 `request-in-progress` row in the status table and errors catalogue is therefore dead code, or it implies a different two-phase design (commit `in-progress`, do work, update to `done`) that is *not* one transaction and needs crash recovery for stuck `in-progress` rows. Fix: pick one. Recommended: single synchronous transaction, drop 409 from save sync; or document the two-phase design with a lease/expiry on `in-progress`.

### F2 · blocking · Check-then-write must be IMMEDIATE (or CAS), and must not await
Contract and DR-05 say "read the current revision, compare with If-Match, write" without a transaction mode. Under DEFERRED with a second connection (replica, CLI, worker) the stale writer fails with `SQLITE_BUSY_SNAPSHOT` (P1), which busy_timeout does not retry; mapped generically it becomes 503 and the client **retries with the same key and same If-Match**, then gets 412 — correct data, wrong first answer. Any `await` inside (e.g. `crypto.subtle` fingerprint, async Zod refinement) is impossible in better-sqlite3 (P4) and on other drivers would open the race. Fix: `BEGIN IMMEDIATE` (R12-S08) via `db.transaction(fn).immediate()`, compute fingerprint and checksum before the transaction, and derive 412 from the guarded `UPDATE … WHERE revision=?` `changes` (P2), not only from an earlier SELECT. Add `SQLITE_BUSY*` → 503 + `Retry-After` to the error catalogue.

### F3 · should-fix · busy_timeout 3000 ms blocks every request on a synchronous driver
P3: a contended `BEGIN IMMEDIATE` held the Node thread for ~3.3 s. With better-sqlite3 all in-flight requests (health included) stall, so the "503 when DB unavailable" health contract cannot even answer. Single-process single-connection is serialized anyway, so contention only comes from other processes. Fix: keep one writer process (§14 already points multi-replica to PostgreSQL), lower the budget for the API path (proposed budget, calibrate from p99 lock wait), and state that WAL needs one host, no network FS (R12-S09).

### F4 · blocking · Offline divergence: which revision goes in `If-Match`?
Local `StoredSlot.revision` is a per-device counter (`src/storage/commit.ts:37`); the server counter is independent. The contract says "store returned revision as base" but SaveV1/StoredSlot/Profile have no field for a server base revision, so implementing it is a schema change (DB v2 or `saveBackups`-like store) the contract does not list. Counterexample (derived from the contract rules, not executed): device offline at server r2 makes three manual saves on `manual-02` (local r3, r4, r5), each queued with its own key and `If-Match: "r2"`. Online: first → 200 r3; second → 412 against **its own** earlier save; player sees "newer save elsewhere" for their own progress. Fix: outbox coalesces per slot (latest body only) and rebases `If-Match` on the last 200; store `serverRevision` per slot in a proposed IDB store; never send the local revision.

### F5 · should-fix · Auto and quick slots are not syncable by SlotId
`auto-0..2` rotate by a per-device `autoCursor` (`commit.ts:21`) and `quick` has no revision check locally (`commit.ts:33` applies only to `slot` targets). Two devices write unrelated runs into the same `auto-1`. Restrict sync to `manual-*`, or key server rows by `(owner, runId)`.

### F6 · should-fix · S3 proves less than it claims
S3 asserts 200/`"r2"` on retry and 412 for K3. It does not assert the slot row and backup after the retry, does not cover the key expiring before the retry (24 h key vs a client 24 h window measured on a different clock: retry after expiry falls through to If-Match r1 ≠ r2 → 412 — safe but a false conflict), and runs on one connection where races cannot occur. Add: row+backup byte-equal after retry; expired-key retry → 412 and no write; a two-connection test reproducing P1 that expects 412/503-then-412, never a second write.

### F7 · note · Server must re-validate like the local read path
Server copies are untrusted on the way back down. Server-side `findUnsafe` + strict `SaveBody` + checksum + `graphHash` check, and the receiving device must still run `decodeRecord`/`verifyRun` (see eh-persistence failure matrix rows 1–5). A save from another build's graph must arrive as `graph-mismatch`, not load.

### F8 · note · Backups and deletion schema missing
"Keep the old row as a backup" has no DDL; specify `slot_backups(owner, slot, revision, body, PRIMARY KEY(owner,slot))` written in the same IMMEDIATE transaction (mirrors `idb.ts:100-102`), plus `foreign_keys=ON` per connection if it references an owners table (R12-S10).

## Verdict
Method (precondition + idempotency key, key lookup before precondition) is sound and DR-05's ordering is right. As a teaching contract it needs F1, F2, F4 fixed before anyone could cite it; none of this changes §14's default answer "no save sync".
