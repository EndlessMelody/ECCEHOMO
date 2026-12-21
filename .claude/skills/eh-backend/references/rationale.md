# eh-backend · rationale

Format: [shared decision record](../../../../docs/skills/shared/decision-record.md). Source IDs: [sources.md](sources.md).

### DR-eh-backend-01 · Validate with the shared Zod contract inside the route, not with a type-provider plugin   (label: PROPOSAL)
- **What:** Route bodies are checked by `CompletionEvent.safeParse(request.body)` (or a `setValidatorCompiler` wrapper returning `{ value } | { error }`) using a schema in `src/contracts/`. No JSON Schema duplicate, no extra package.
- **Why:** The client and server must agree on one schema; `src/contracts/` is the only folder both may import (FACT, `.oxlintrc.json` server override; `tsconfig.server.json` includes `src/contracts/**`).
- **Evidence:** FACT Fastify's default validator is Ajv v8 and `setValidatorCompiler` accepts other libraries if they return `{value}`/`{error}` (R11-S01). FACT `z.strictObject` rejects an own `__proto__` key from `JSON.parse` (checked with zod 4.6.7 in this repo). FACT §14 line 632 asks for `z.strictObject`.
- **How:** Parse in the handler (simplest) or register a validatorCompiler that maps Zod issues to a 400 `invalid-body` with field paths only.
- **Alternative (second plausible design):** a Zod type-provider package or JSON Schema via Ajv. Same criteria (single source of truth, no new dependency, error shape control): the type provider gives typed `request.body` but is a new dependency (needs an ACCEPTed proposal, CLAUDE.md); plain Ajv JSON Schema duplicates the contract and drifts. Rejected for now.
- **Cost and failure case:** handler-level parsing runs after `preHandler`, so an auth hook would see an unvalidated body; keep hooks body-agnostic. `schemaErrorFormatter` is Ajv-shaped (R11-S01), so a custom error handler is needed.
- **Verification:** inject T4/T5 → 400, zero rows.
- **Revisit when:** Core accepts a type-provider dependency, or Fastify ships first-party Standard Schema support.

### DR-eh-backend-02 · Completions idempotency by body `eventId` with read-back compare   (label: DESIGN §14, method detail PROPOSAL)
- **What:** `INSERT ... ON CONFLICT(event_id) DO NOTHING`; if no row changed, read by ID and compare `build_id, mode, active_seconds`: equal → 200, else 409.
- **Why:** POST is not idempotent by method (RFC 9110 §9.2.2, R11-S06), so a retry after a lost response would double-count without a client key.
- **Evidence:** DESIGN §14 lines 643–651. FACT better-sqlite3 runs synchronously, so there is no window where the row is "in progress" inside one process.
- **Alternative:** `Idempotency-Key` header with a separate key table. Adds a table, a fingerprint and a TTL for a write-once event that already has a natural ID. Rejected.
- **Cost and failure case:** after the 30-day purge, a very late replay inserts again. Bounded by the client's 24 h drop rule.
- **Verification:** inject T1–T3.
- **Revisit when:** multiple writers (PostgreSQL) or the event becomes mutable.

### DR-eh-backend-03 · 409 for eventId reuse, 422 for Idempotency-Key reuse   (label: PROPOSAL; contradictory evidence)
- **What:** Keep §14's 409 for a reused `eventId` with different fields; use 422 for a reused header key with a different fingerprint (save-sync PROPOSAL only).
- **Why:** In completions the `eventId` *is* the resource identity; a different body conflicts with the stored resource state, which is RFC 9110's 409 meaning (R11-S06 §15.5.10). The IETF draft treats the header key as request metadata and assigns 422 to its misuse (R11-S08 §2.7).
- **Evidence and ranking:** design intent (§14) outranks an external draft per the shared ranking rule; the draft is an active Internet-Draft (-09, Nov 2026), not a standard, and may change.
- **Alternative:** 422 everywhere (follow the draft). Changes the DESIGN code for no client benefit; the client drops the item either way.
- **Verification:** catalogue rows for both codes have distinct `code` values; client tests branch on `code`.
- **Revisit when:** the draft becomes an RFC with different codes, or Core edits §14.

### DR-eh-backend-04 · Optimistic concurrency with If-Match → 412/428 for any future update route   (label: PROPOSAL)
- **What:** Updates require `If-Match: "r<revision>"` or `If-None-Match: *`; mismatch 412 with `currentRevision`; none 428.
- **Why:** The ECCEHOMO test: retrying must not overwrite a newer revision. Preconditions make "the base I edited" explicit (RFC 9110 §13.1.1 lost-update; §13.2.2 → 412; RFC 6585 §3 → 428).
- **Evidence:** FACT the local store already enforces `expectedRevision` (`src/storage/commit.ts:33`, `src/storage/store.test.ts:48`); the server rule mirrors it.
- **Alternative:** expected revision in the JSON body with 409 on mismatch. Simpler for clients, still correct, but loses standard semantics, 428, and caches/proxies' understanding. Acceptable fallback if Core prefers body-only contracts.
- **Cost and failure case:** a precondition alone turns a *retry of a successful write* into a false 412 (the server is already at r+1). Hence DR-05. A precondition checked by SELECT under DEFERRED fails late with `SQLITE_BUSY_SNAPSHOT` (R12 probe P1); use `BEGIN IMMEDIATE` and the guarded UPDATE's `changes` (probe P2). Offline queues that send one item per save get a false 412 against their own earlier upload: the client must coalesce per slot and track the server revision (a DB v2 store, blocker for the PROPOSAL).
- **Verification:** save-sync S2, S4, S6.

### DR-eh-backend-05 · Pair preconditions with an idempotency key on updates   (label: PROPOSAL)
- **What:** The idempotency lookup runs before the precondition check, in the same synchronous `BEGIN IMMEDIATE` transaction. Because nothing else can see an uncommitted key, there is no in-progress state; the draft's 409 is dropped. A two-phase design (commit `in-progress`, work, mark `done`) was rejected: it needs lease/expiry recovery for stuck rows and buys nothing for a millisecond write.
- **Why:** Without it, the "lost response then retry" path shows the player a false "newer save elsewhere" dialog; with it, the retry replays the original 200.
- **Evidence:** R11-S08 §2.6 (retry after completion gets a response consistent with the original).
- **Alternative:** treat 412 whose `currentRevision === base + 1` and matching checksum as success on the client. Works without a key table but relies on checksum equality and leaks a heuristic into every client. Rejected.
- **Verification:** S3 (row and backup byte-equal), S9, S10.

### DR-eh-backend-06 · Logs carry route, status, timing and reqId only   (label: PROPOSAL from DESIGN "không log body")
- **What:** Custom `req` serializer; no headers, no body, no `eventId`; IP only inside the rate-limit store; `requestIdHeader` off or validated.
- **Why:** OWASP lists session IDs, tokens and non-consented data among things not to log (R11-S10). Fastify's request-ID header is not validated (R11-S04 Logging.md), a log-injection vector.
- **Verification:** inject T11 with a captured stream.

## Rejected: "save sync" as a normal feature
Second plausible product design: add `PUT /api/v1/saves/{slot}` now because the topic route-in asks for it. Rejected because §14 forbids receiving saves and choice sequences, there is no identity model, and export/import already moves a save between devices. Kept only as a labelled PROPOSAL contract to teach the method.

## Failure scenarios to remember
- `text/plain` body returns 400 instead of 415 because Fastify ships a `text/plain` parser by default.
- SPA fallback (`@fastify/static` wildcard) returns `index.html` with 200 for `/api/v1/typo`; the client's JSON parse fails and it retries forever. Register `/api` and its 404 before static (§14 line 649).
- Rate-limit key is the proxy's IP when `trustProxy` is wrong: everyone shares one bucket and gets 429.

## Maintenance
Re-check this file when fastify or @fastify/rate-limit versions change in `package.json`, when `server/` first lands, or when draft-ietf-httpapi-idempotency-key-header advances past -09.
