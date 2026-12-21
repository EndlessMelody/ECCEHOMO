# API contract · `POST /api/v1/completions` (+ `GET /api/v1/health`)

Status: DESIGN §14 (`docs/system-design.md` lines 605–653). `server/` not built on `7169d9c`.
Owner: eh-backend · Consumers: future client outbox (§10 line 462, DESIGN), eh-persistence (artifact #6), Core aggregate CLI.
Contract version: 1 · Last checked against: fastify 5.12.10, @fastify/rate-limit 11.3.0, zod 4.6.7, better-sqlite3 13.2.0, commit 7169d9c.

Labels: FACT = in repo or primary source; DESIGN = §14 intent; PROPOSAL = this skill's addition, needs Core.

## Purpose and data rights
- Purpose (DESIGN): one aggregate event per opted-in completion, so Core can measure demo length.
- Receives: `eventId`, `buildId`, `mode`, `activeSeconds`, `schema`. Never receives saves, line text, choice sequences, device IDs or transcripts (DESIGN §14 line 607).
- Callers: any same-origin web client; no login, no admin route in the client (DESIGN table lines 609–615).
- Data owner: Core. Retention: PROPOSAL from §14 line 653, delete rows older than 30 days in a daily task. Sent data does not disappear when consent is later withdrawn (§14); the consent dialog must say so (hand copy to eh-vn-ui).

## Request
- `POST /api/v1/completions`, no path params.
- Headers: `Content-Type: application/json` (charset parameter allowed). No auth header. `Idempotency-Key` not used: the body ID is the key.
- Body limit: 2048 bytes (`bodyLimit: 2048`, DESIGN). Media types: `application/json` only; remove Fastify's default `text/plain` parser (FACT, `node_modules/fastify/docs/Reference/ContentTypeParser.md:4`) so `text/plain` gets 415, not 400.
- Schema (PROPOSAL path `src/contracts/telemetry.ts`, fields DESIGN):

```ts
export const CompletionEvent = z.strictObject({
  eventId: z.uuid(),
  buildId: z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/),
  mode: z.enum(['first', 'replay']),
  activeSeconds: z.number().int().min(0).max(86_400),
  schema: z.literal(1),
})
```

- Server-assigned: `received_at = unixepoch()`. A client timestamp field is rejected as an extra key.

## Response
- 201 `{ "ok": true, "eventId": "<uuid>" }` (PROPOSAL body; §14 fixes only the codes).
- 200 same body for an identical duplicate.
- Errors (PROPOSAL): `application/problem+json` per RFC 9457 with `type`, `title`, `status`, and extension `code` from [api-contract-errors.md](api-contract-errors.md). `detail` names the failing field path only, never the value.
- `GET /api/v1/health`: 200 `{"ok":true}` when `SELECT 1` succeeds; 503 `{"ok":false}` otherwise, no stack or DB path (DESIGN line 619).

## Status codes

| Status | When | Body `code` | Client action | Retry? |
|---|---|---|---|---|
| 201 | Row inserted | — | Delete outbox item | no |
| 200 | Same `eventId`, all fields equal to stored row | — | Delete outbox item | no |
| 409 | Same `eventId`, any of `buildId`/`mode`/`activeSeconds` differs | `event-id-conflict` | Delete item, log locally (client bug) | no |
| 400 | Not JSON, empty body, schema fail, extra key, `__proto__` key | `invalid-body` | Delete item | no |
| 404 | Unknown `/api/*` path (JSON, never `index.html`) | `not-found` | Feature off: delete queue | no |
| 413 | Body > 2048 bytes | `body-too-large` | Delete item | no |
| 415 | Content-Type not `application/json` | `unsupported-media-type` | Delete item | no |
| 429 | Rate limit hit | `rate-limited` | Wait `Retry-After` seconds | yes, after Retry-After |
| 503 | DB unavailable, server closing | `unavailable` | Backoff 2/5/15/60/300 s + jitter | yes, backoff |
| 500 | Unexpected | `internal` | Backoff as 503 | yes, backoff |

## Idempotency
- Mechanism: client-generated UUID `eventId`, written once into the outbox before the first send (DESIGN §14 line 653).
- Insert `... ON CONFLICT(event_id) DO NOTHING` (DESIGN SQL). If `changes === 0`, `SELECT build_id, mode, active_seconds FROM completions WHERE event_id = ?` and compare; `received_at` is excluded from the fingerprint.
- Replay result: 200 forever while the row exists; after the 30-day purge a replay would insert again with 201. Acceptable because the client drops items after 24 h (DESIGN), so a replay > 30 days later cannot happen from a correct client.

## Concurrency and conflicts
- No precondition headers: events are immutable and never updated. better-sqlite3 runs statements synchronously on one connection, so two identical POSTs in the same process serialize; the second sees the row and gets 200 (no "in progress" state, unlike the IETF draft's 409 case).
- Busy budget (PROPOSAL): better-sqlite3 blocks the event loop while waiting on a lock, so a 3000 ms `busy_timeout` (§14) would also stall `GET /api/v1/health`. With one process and one connection there is no contention; another process (Core's aggregate CLI, the retention job) can cause it. Use a short busy budget on the API connection (proposed 200 ms, calibrate from p99 lock wait), map `SQLITE_BUSY` to 503 + `Retry-After`, run the CLI read-only, and keep the DB on a local disk (WAL needs one host). This deviates from §14's 3000 ms: Core to confirm.
- Multiple replicas: not supported with SQLite (DESIGN line 647); revisit with PostgreSQL behind the same repository interface.

## Limits
- Body 2048 B (DESIGN). Strings bounded by regex. Rate: proposed budget 20 POST/min per source (§14 example) via `@fastify/rate-limit` `{ max: 20, timeWindow: '1 minute' }` on this route only. Calibrate: expected completions per player ≈ 1–3 per session, so 20/min means a 10× margin; tune from 429 counts after a week of Core-only traffic.
- Health route: not rate limited by the POST budget (PROPOSAL; low cost, no write).

## Diagnostics and privacy
- Log per request (PROPOSAL): `reqId`, method, route pattern, status, duration. Custom `req` serializer, no headers, no body (DESIGN "không log body"). Fastify's default request log includes the remote address; replace it.
- Never log: body fields, `eventId` (a stable cross-request identifier), IP beyond the rate-limit window, `DB_PATH`, SQL text, stack traces in responses.
- `requestIdHeader`: leave disabled or validate (Fastify docs say the header value is not validated: log-injection risk, OWASP).
- Health: `GET /api/v1/health` is the only readiness signal; no metrics endpoint in the client.

## Offline and consent behaviour
- Off by default: `VITE_EVENTS_ENABLED=false` (FACT, `.env.example`). Enqueue only when flag on AND player opted in (DESIGN).
- Outbox row: `{eventId, payload, attempts, nextAttemptAt, expiresAt}` (DESIGN §10 line 462). Retry on network error, 429, 5xx: 2, 5, 15, 60, 300 s + jitter; use `max(schedule, Retry-After)`; drop after 5 attempts or 24 h. Never retry other 4xx.
- Consent turned off → delete unsent items. API down → gameplay unaffected; no UI blocking, no error dialog (PROPOSAL: a quiet status in Settings only).

## Tests (Fastify inject)
Skeletons in [../references/lifecycle-tests.md](../references/lifecycle-tests.md).

| # | Given | When | Then |
|---|---|---|---|
| T1 | empty `:memory:` DB | POST valid event | 201, one row, `received_at` set by server |
| T2 | T1 row | POST identical body | 200, still one row |
| T3 | T1 row | same `eventId`, `activeSeconds` +1 | 409 `event-id-conflict`, row unchanged |
| T4 | — | extra key `receivedAt` | 400, zero rows |
| T5 | — | body `{"__proto__":{}}` | 400 |
| T6 | — | 2049-byte JSON | 413 |
| T7 | — | `text/plain` valid JSON text | 415 |
| T8 | rate limit max 2 (test config) | 3 POSTs | third 429 with `retry-after` header |
| T9 | DB closed | GET health | 503 `{"ok":false}`, body has no path |
| T10 | — | GET `/api/v1/nope` | 404 JSON, not HTML |
| T11 | log capture stream | T1 | captured log lines contain no `eventId`, no `buildId` |

## Open decisions for Core
- Accept RFC 9457 problem bodies, or a minimal `{ "code": "..." }`?
- Keep 409 for `eventId` reuse (DESIGN) although IETF draft-09 uses 422 for key reuse? Recommendation: keep 409 here (the eventId is the resource, so it is a state conflict); see rationale DR-eh-backend-03.
- Exact retention job and who runs it.
