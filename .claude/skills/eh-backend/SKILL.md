---
name: eh-backend
description: >-
  Design, review or test an ECCEHOMO HTTP API route on the Fastify 5 + SQLite backend described in system-design §14 (server/app.ts, buildApp, /api/v1/health, /api/v1/completions) - request and response contract, Zod strict validation, idempotency by eventId or Idempotency-Key, 409/412/428 conflict rules, body and rate limits, Retry-After, problem responses, private-data-free logging, opt-in consent and offline retry, plus Fastify inject lifecycle tests. Produces an API contract, an error catalogue and an inject test plan. Use for cues like "add an endpoint", "idempotent POST", "revision conflict on the server", "them endpoint dong bo save". Not for IndexedDB or SQLite schema, migrations and save recovery (use eh-persistence), cache headers and service worker (use eh-cache), or button and icon styling (use eh-vn-ui). Thiết kế và kiểm thử route API backend.
---

# eh-backend · API contracts at the application boundary

## When to use
- Adding, changing or reviewing a route under `/api/v1/*`, or the Fastify app that serves it.
- Writing the contract (request, response, status codes, limits, idempotency, conflict) before any `server/` code exists.
- Planning request-lifecycle tests with `app.inject` (no network, no `listen`).
- Answering "is it safe to retry this request?", "what status for a stale revision?", "what may we log?".

## Do not use
- IndexedDB stores, SQLite DDL, migrations, WAL, backups, restore → **eh-persistence** (R12). You hand it the API part of shared artifact #6.
- Cache-Control, service worker, stale build after deploy → **eh-cache**; add eh-backend only when server headers change.
- Quick-save icon, toast copy, dialog layout → **eh-vn-ui**.
- Narrative meaning of saves, keys or faith → eh-story / eh-psyche. The word "save" alone is not a backend cue.

## Prerequisite checks
1. `server/` exists? On `7169d9c` it does **not** (FACT). Then you write contracts and test plans only; do not scaffold `server/` unless the task is an ACCEPTed proposal.
2. Is the route in `docs/system-design.md` §14 (`GET /api/v1/health`, `POST /api/v1/completions`)? If not → it is a **PROPOSAL**; label every artifact so and list it for Core. §14 states the backend never receives saves: any save-sync route contradicts design and needs Core first.
3. Stack versions from `package.json`: fastify 5.12.10, @fastify/rate-limit 11.3.0, @fastify/static 11.0.0, better-sqlite3 13.2.0, zod 4.6.7, tsx, vitest 5.1.2. Fastify docs bundled at `node_modules/fastify/docs/` match the installed version; prefer them over web "latest".
4. Never read `.env`; read `.env.example` only. Never add a dependency (e.g. a Zod type provider) without an ACCEPTed proposal.

## Inputs and outputs
- **In:** the user intent, the §14 text, `src/contracts/*.ts` schemas, any existing route or proposal.
- **Out:** one filled contract from [assets/api-contract-starter.md](assets/api-contract-starter.md), status rows from [assets/api-contract-errors.md](assets/api-contract-errors.md), and an inject test plan from [references/lifecycle-tests.md](references/lifecycle-tests.md). For artifact #6, eh-persistence links your `assets/api-contract-*.md`.

## Procedure
1. **Classify the route.** In §14 → design-backed. Not in §14 → PROPOSAL; continue as a design aid, but STOP before code and list "Core decision needed".
2. **Ownership and authorization boundary.** Who may call it, and whose data does it touch? §14 has no login: a route that reads or writes per-player data has no owner check available → STOP and record UNKNOWN "identity model" for Core. Anonymous, write-only aggregate events (completions) are fine.
3. **Request schema.** Define a `z.strictObject` in `src/contracts/` (server may import contracts only, `.oxlintrc.json` server override). Bound every string, number and array. Server-assigned fields (time, revision) never come from the client.
4. **Transport limits.** Set `bodyLimit` per route (Fastify default is 1 MiB; §14 wants 2048 B). Remove the default `text/plain` parser (`removeContentTypeParser`) or reject it in `preValidation`, otherwise `text/plain` gives 400 instead of 415.
5. **Idempotency.** Pick one:
   - Client-generated resource ID in the body (completions `eventId`) → insert with `ON CONFLICT DO NOTHING`, then read back and compare fields: equal → 200, different → 409.
   - Mutating an existing resource (PROPOSAL save sync) → `Idempotency-Key` header (IETF draft-09, not an RFC) with stored fingerprint and response; reuse with other payload → 422. Key lookup, precondition and write run in one synchronous `BEGIN IMMEDIATE` transaction, so there is no "in progress" state and no 409 for it.
6. **Concurrency.** For updates use optimistic concurrency: `If-Match` with the **server** revision as ETag; derive 412 from a guarded `UPDATE … WHERE revision = ?` with `changes === 0` inside `BEGIN IMMEDIATE`, never from an earlier SELECT under DEFERRED (stale snapshot → `SQLITE_BUSY_SNAPSHOT`); missing precondition → 428. Compute fingerprints and checksums before the transaction; nothing inside may `await`. Never last-write-wins. If the client can queue writes offline, it must coalesce per slot and track the last confirmed server revision, or it will get a false 412 against its own save (STOP: that is a client schema change for eh-persistence). Mirror the local rule in `src/storage/commit.ts:33`.
7. **Error responses.** Every non-2xx uses one shape (PROPOSAL: RFC 9457 problem JSON with a stable `code`). No stack, path, SQL or env in bodies. 404 for unknown `/api/*` is JSON, never `index.html`.
8. **Busy budget.** better-sqlite3 is synchronous: a contended lock blocks the whole event loop for `busy_timeout` (health included). Keep one writer process, use a short API busy budget (proposed 200 ms, calibrate from p99 lock wait), then 503 + `Retry-After`.
9. **Rate limit and Retry-After.** @fastify/rate-limit runs on `onRequest` and sends `retry-after`; key by IP only behind a Core-configured proxy (`trustProxy`). Number is a proposed budget (§14 example 20/min); calibrate from real completion volume.
10. **Diagnostics without private data.** Custom `req` serializer (method, route, status, reqId); no body, no headers, IP kept only as long as rate limiting needs; validate or ignore `requestIdHeader`.
11. **Client offline behaviour.** Consent off → nothing queued, queued items deleted. Retry only network errors, 429, 5xx; schedule 2/5/15/60/300 s + jitter, honour Retry-After, drop after 24 h (§14). Gameplay never waits on the API.
12. **Tests.** Write the inject plan: one test per status row, plus the retry and conflict sequences. Use `buildApp({ db: ':memory:' })`; never hit production.
13. **Check the contract** with `node .claude/skills/eh-backend/scripts/check-api-contract.mjs <file>`. Exit 0 required.

## Repository anchors
- `docs/system-design.md` §14 (lines 605–653): route contract, codes, SQL, consent and retry; §10 line 462 `outbox` store (DESIGN, not built); §15 T11 (line 690).
- `package.json`: scripts `api`, `dev:all`, `check:server`, `verify`; versions above.
- `tsconfig.server.json` (includes `server/**`, `src/contracts/**`); `vitest.config.ts` includes `server/**/*.test.ts`.
- `vite.config.ts:9` proxy `/api` → `http://127.0.0.1:8787`; `.env.example` `PORT`, `HOST`, `DB_PATH`, `SERVE_WEB`, `VITE_EVENTS_ENABLED=false`.
- `.oxlintrc.json` server override: server imports `src/contracts` only; web code may not import `fastify`, `node:*`, `server/`.
- `src/contracts/save.ts`: `SaveBody`, `SaveV1.revision`, `PortableSave`, `MAX_IMPORT_BYTES`; `src/ports/save.ts:23` `expectedRevision`; `src/storage/commit.ts:33` conflict rule; `src/storage/store.test.ts:48` conflict test.

## Verification
- `node --test .claude/skills/eh-backend/scripts/check-api-contract.test.mjs` → 7 pass, 0 fail (a bare directory argument fails on Node 24).
- `node .claude/skills/eh-backend/scripts/check-api-contract.mjs .claude/skills/eh-backend/assets/api-contract-completions.md` → `OK`.
- Once `server/` exists (Core-approved): `npm run check:server` and `npm test` pass; every row of the error catalogue has a matching inject test; a grep of test logs for a sample `eventId` or body field returns nothing.
- Review with [references/review-rubric.md](references/review-rubric.md).

## Rollback
Contracts and plans are documents: revert the file. If a route shipped, remove its registration (the client must already treat a 404 as "feature off"); keep the SQLite table and data untouched and hand any table change to eh-persistence. Never delete telemetry rows as a rollback step without Core.

## Related skills
eh-persistence (storage, migrations, artifact #6 owner) · eh-cache (headers, SW) · eh-vn-ui (consent toggle UI) · eh-a11y-i18n (error copy shown to players).

## References
- [references/rationale.md](references/rationale.md): decision records, rejected designs. Open when someone challenges a status code or the Zod placement.
- [references/lifecycle-tests.md](references/lifecycle-tests.md): vitest + inject skeletons. Open when writing tests.
- [references/worked-example.md](references/worked-example.md): retry-overwrites-newer-revision case. Open for save-sync discussions.
- [references/sources.md](references/sources.md): R11-S01…S11.
- [references/review-rubric.md](references/review-rubric.md): pass/fail checklist.
- [assets/](assets/): starter, completions contract, save-sync PROPOSAL, error catalogue.
- Shared: [project facts](../../../docs/skills/shared/project-facts.md), [decision record](../../../docs/skills/shared/decision-record.md).
