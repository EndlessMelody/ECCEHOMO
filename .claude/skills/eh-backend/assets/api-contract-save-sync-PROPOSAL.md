# API contract · `PUT /api/v1/saves/{slot}` · save sync with revision check

Status: PROPOSAL (no P-number; needs Core). **Contradicts DESIGN §14 line 607: "không nhận save" (the backend receives no saves).** Do not implement, scaffold or route it in `server/` until Core ACCEPTs a proposal that also amends §14 and §10.
Owner: eh-backend (API) + eh-persistence (storage) · Consumers: none yet.
Contract version: 0.2 (draft, revised after R12 review) · Last checked against: fastify 5.12.10, better-sqlite3 13.2.0, zod 4.6.7, `src/contracts/save.ts` at 7169d9c.

Why this file exists: the topic route-in "Thêm endpoint đồng bộ save có kiểm tra revision" needs a worked method. The file shows that method (optimistic concurrency plus an idempotency key) so a reviewer can judge it. It is a design aid, not a plan.

**Blockers before any implementation** (each one needs Core):
1. **Identity model** (UNKNOWN). There is no login (§14).
2. **Client base-revision state** (see "Client revision tracking"). It needs a new IndexedDB store, which means a DB v2 schema change owned by eh-persistence. `SaveV1`, `StoredSlot` and `Profile` have no field for it today.
3. **Privacy text and deletion route** for server copies of choice sequences.

## Purpose and data rights
- Purpose: copy a **manual** slot to a server copy so a second device can continue.
- Receives: `SaveBody` (FACT shape, `src/contracts/save.ts:42`). It includes `run.decisions` and `run.flags`, which together are the player's choice sequence. §14 forbids collecting choice sequences, and that is the main privacy cost.
- Syncable slots: `manual-01..12` only.
  - `auto-0..2` rotate by a per-device `autoCursor` (`src/storage/commit.ts:21`), so two devices would write unrelated runs into the same slot id.
  - `quick` has no local revision check (`commit.ts:33` applies to `slot` targets only).
  - Any other `{slot}` → 404 `not-found`.
- Authorization boundary: **UNKNOWN, blocking.** Without an identity model, `{slot}` is shared by every caller. The options for Core are:
  - account login;
  - a device-pairing token;
  - no sync, using the export/import that is already built (`PortableSave`, `save.ts:84`).
- Retention and deletion: a player-initiated DELETE and an export of server data are required. Neither is defined yet.

## Request
- `PUT /api/v1/saves/{slot}`, where `slot` matches `^manual-(0[1-9]|1[0-2])$`. PUT fits because the client names the target and sends the full new state (RFC 9110 §9.2.2 lists PUT as idempotent).
- Headers:
  - `Content-Type: application/json`.
  - Exactly one precondition. Either `If-Match: "r<serverRevision>"`, which updates the **server** revision this device last confirmed, or `If-None-Match: *`, which creates the slot only if it is empty. Never send the local `StoredSlot.revision`: it is a per-device counter (`commit.ts:37`).
  - `Idempotency-Key: "<uuid>"`. This follows IETF draft-ietf-httpapi-idempotency-key-header-09, an Internet-Draft, not an RFC. Use one key per outbox item and reuse it on every retry of that item.
  - `Authorization`: depends on the UNKNOWN identity model.
- Body limit: proposed budget 64 KiB. Calibrate it as 2 × the largest fixture at `MAX_DECISIONS = 512` and `MAX_FLAGS = 256` (`save.ts:5-6`). It must never exceed `MAX_IMPORT_BYTES`.
- Schema: `SaveBody` plus `checksum` (Hex64). Strict: client-sent `slot`, `revision` and `savedAt` keys are rejected, the same rule as `src/storage/codec.test.ts:42`.
- The server re-validates exactly like the local read path: `findUnsafe` (depth and forbidden keys), strict `SaveBody` with its bounds, the checksum, and a `graphHash` that is one of the builds the server accepts. Data coming back down is untrusted again, so the receiving device still runs `decodeRecord` and `verifyRun`. A save from another graph arrives as `graph-mismatch` and does not load (eh-persistence matrix rows 1–5).

## Response
- 200/201 body `{ "slot": "manual-02", "revision": 4, "savedAt": "..." }` with header `ETag: "r4"`. Here `revision` is the **server** revision.
- Errors use the same problem shape as completions ([api-contract-errors.md](api-contract-errors.md)). A 412 also carries the extension `currentRevision`.

## Status codes

| Status | When | Body `code` | Client action | Retry? |
|---|---|---|---|---|
| 201 | `If-None-Match: *` and the slot is empty | — | Set `serverRevision` = returned revision | no |
| 200 | Guarded update matched; saved as revision+1 | — | Set `serverRevision` = returned revision | no |
| 200 (replay) | Same `Idempotency-Key` and fingerprint, already committed | — | Same as the original response | no |
| 412 | Guarded `UPDATE … WHERE revision = ?` changed 0 rows, or `If-None-Match: *` but the slot exists | `revision-mismatch` (+`currentRevision`) | Ask the player: load the server copy, or keep the local one and save it to another slot | no (a new item after the player chooses) |
| 428 | No `If-Match` / `If-None-Match` | `precondition-required` | Client bug; fix it | no |
| 400 | Missing `Idempotency-Key`, schema failure, checksum mismatch | `invalid-body` / `idempotency-key-required` | Fix | no |
| 422 | `Idempotency-Key` reused with a different fingerprint | `idempotency-key-reused` | Client bug; use a new key | no |
| 404 | `{slot}` is not `manual-*` | `not-found` | Do not sync this slot | no |
| 401/403 | Identity missing or wrong (UNKNOWN model) | `unauthenticated` / `forbidden` | Re-pair or sign in | no |
| 503 | `SQLITE_BUSY` / `SQLITE_BUSY_SNAPSHOT` after the short API busy budget, DB down | `unavailable` | Wait at least `Retry-After`, then back off | yes, same key, after Retry-After |
| 413 / 415 / 429 | as completions | as catalogue | as catalogue | as catalogue |

The draft's 409 "request still in progress" (§2.7) is **not used here**. The whole check-and-write is one synchronous transaction (see below), so no other request can ever observe an in-progress key: R12 probes P4/P5 showed that `db.transaction` refuses async functions and that uncommitted rows are invisible to other connections. A two-phase design (commit `in-progress`, do the work, then mark `done`) was rejected. It would need a lease and expiry for stuck rows, and it buys nothing for a write that takes milliseconds.

## Idempotency
- Key store row: `(owner, key) → fingerprint, responseStatus, responseBody, expiresAt`. It has no status column because only committed keys exist. The key is composite with the owner, as draft-09 §5 advises.
- Fingerprint: SHA-256 of `slot + precondition header + canonical body`. Compute it, and verify the checksum, **before** the transaction. Nothing inside the transaction may `await`.
- One `BEGIN IMMEDIATE` transaction (`db.transaction(fn).immediate()` in better-sqlite3). IMMEDIATE takes the write lock up front, so a stale snapshot cannot fail late with `SQLITE_BUSY_SNAPSHOT` (R12 probe P1 under DEFERRED). The steps, in order:
  1. `SELECT` the key row. If it exists with the same fingerprint, return the stored response. If the fingerprint differs, return 422.
  2. `If-None-Match: *` → `INSERT … ON CONFLICT DO NOTHING`. If `changes === 0`, return 412.
  3. `If-Match: "rN"` → copy the current row to `slot_backups`, then run `UPDATE saves SET body=?, revision=revision+1, saved_at=? WHERE owner=? AND slot=? AND revision=N`. If `changes === 0`, roll back and return 412 with `currentRevision`. The 412 decision comes from the guarded update (R12 probe P2), not from an earlier `SELECT`.
  4. Insert the key row with the response. Commit.
- Storage sketch for eh-persistence to own (PROPOSAL): `sync_saves(owner, slot, revision, body, sum, saved_at, PRIMARY KEY(owner, slot))`, `slot_backups(owner, slot, revision, body, PRIMARY KEY(owner, slot))` (one generation, like `saveBackups`, `idb.ts:100`), and `idem_keys(owner, key, fingerprint, response_status, response_body, expires_at, PRIMARY KEY(owner, key))`. Turn on `foreign_keys=ON` per connection only if an owners table is referenced.
- Key lifetime: proposed 48 h, published (draft-09 §2.3). That is longer than the client's 24 h retry window, so clock skew between the client and the server cannot expire a key while the client is still retrying it.

## Client revision tracking (blocker 2)
- PROPOSAL store `syncState` (IndexedDB v2, owned by eh-persistence): `slot → { serverRevision | null, pending: { key, body, sum, baseRevision } | null }`.
- **Coalesce per slot.** A new manual save while offline *replaces* `pending.body`. It keeps `baseRevision`, and it gets a new key only if the previous item was never sent. Only the latest local state is ever uploaded.
- **Rebase on success.** After a 200/201, set `serverRevision` = response revision. Any newer pending body is then sent with `If-Match` = that revision and a new key.
- With these rules, three offline saves on `manual-02` (local r3, r4, r5) send one PUT with `If-Match: "r2"`, and no request can receive a 412 caused by this device's own earlier upload. Without them (separate queued items, each with `If-Match: "r2"`) the second item gets a false 412 against the player's own save. That is why this is a blocker and not an optimization.
- A 412 is final for that item: show the choice, and never auto-rebase over another device's revision.

## Concurrency and conflicts
- Optimistic concurrency: the server revision is the version. The server never merges and never applies last-write-wins. This mirrors the local rule (`src/storage/commit.ts:33`, `src/storage/store.test.ts:48`).
- A stale revision is 412, not 409: the request carried a precondition that evaluated false (RFC 9110 §13.2.2, §15.5.13).
- One writer process. better-sqlite3 is synchronous: a contended `BEGIN IMMEDIATE` blocks the Node event loop for the whole `busy_timeout` (R12 probe P3, about 3.3 s at 3000 ms). With one process and one connection, writes serialize without contention. Multiple replicas → PostgreSQL (§14 line 647). The API path uses a short busy budget (proposed 200 ms, calibrated from the p99 lock wait) and then returns 503.

## Limits
- Body: 64 KiB (proposed). Rate: proposed 30 PUT/min per owner. Slots: 12 per owner (`manual-*`). Calibrate from manual-save frequency. Sync is manual or debounced, never per line (local autosave rules are in §10 line 464).

## Diagnostics and privacy
- Log: reqId, route, status, an owner pseudonym (hash), slot id and revision numbers. Never logged: body, flags, decisions, checksum, Authorization, the `Idempotency-Key` value.
- Server copies of saves are personal gameplay data. They need a deletion route and Core-approved privacy text before any release.

## Offline and consent behaviour
- The local save is always the source of truth, and sync is a background copy. Offline → mark the slot "not synced" and keep playing.
- Retry the same item with the **same** key and the **same** `If-Match`. On 412, stop and ask the player.
- Sync is opt-in like telemetry, with its own toggle.

## Tests (Fastify inject)
Runs on Fastify inject with better-sqlite3; S10 needs two connections on a file DB in a temp folder.

| # | Given | When | Then |
|---|---|---|---|
| S1 | slot empty | PUT `If-None-Match: *`, key K1 | 201, `ETag: "r1"` |
| S2 | r1 | PUT `If-Match: "r1"`, K2 | 200, r2 |
| S3 | r2 after S2 | **retry** of S2 (K2, `If-Match: "r1"`, same body) | 200, `ETag: "r2"` (not r3); response equal to S2; `sync_saves` row **and** `slot_backups` row byte-equal to before the retry |
| S4 | r2 | PUT `If-Match: "r1"`, new key K3 (other device) | 412 `currentRevision: 2`; row and backup unchanged |
| S5 | r2 | K2 with a different body | 422; nothing changed |
| S6 | — | PUT without a precondition | 428 |
| S7 | — | body with `revision: 999` | 400 |
| S8 | log capture | S2 | no `flags`, `decisions` or key value in the logs |
| S9 | r2, K2 expired (clock advanced past `expiresAt`) | retry of S2 | 412 `currentRevision: 2`, no write (safe false conflict, documented) |
| S10 | two connections on one file DB, both at r1 | A commits r2; B (IMMEDIATE, short busy) updates `If-Match: "r1"` | B → 412, or 503 and then 412 on retry; **never** a second write; final revision 2 |
| S11 | — | PUT `/api/v1/saves/auto-1` | 404 |
| S12 | client unit (no server) | three offline saves on `manual-02`, then online | exactly one PUT, `If-Match: "r2"`; `serverRevision` = 3 after the 200 |

## Open decisions for Core
- Do we want server save sync at all, given §14 and the privacy cost? Default answer: no. Export/import already covers device transfer.
- If yes: the identity model, the `syncState` DB v2 store (eh-persistence), retention, a deletion route, and a proposal that amends §14 and §10.
