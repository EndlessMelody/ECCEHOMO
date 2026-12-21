# API contract · error catalogue (shared by every `/api/v1/*` route)

Status: DESIGN for the status codes in §14 line 651; PROPOSAL for the body shape and `code` names (needs Core).
Owner: eh-backend · Consumers: client outbox retry logic, eh-persistence (artifact #6), eh-a11y-i18n (any player-facing text).

## Body shape (PROPOSAL)
`Content-Type: application/problem+json` (RFC 9457, R11-S09):

```json
{ "type": "about:blank", "title": "Conflict", "status": 409, "code": "event-id-conflict", "detail": "eventId already stored with different fields" }
```

Rules: `status` equals the HTTP status. `code` is the stable machine key; clients branch on `code` and status, never on `title`/`detail`. `detail` may name a field path, never a submitted value, file path, SQL, env name or stack (RFC 9457 security note; OWASP, R11-S10). Unknown extension members are ignored by clients.

## Catalogue

| Status | `code` | Raised by (Fastify layer) | Fastify source | Retry by client | Routes |
|---|---|---|---|---|---|
| 400 | `invalid-body` | Parsing (`FST_ERR_CTP_INVALID_JSON_BODY`, `FST_ERR_CTP_EMPTY_JSON_BODY`, proto poisoning) or handler `safeParse` fail | Errors.md, Server.md `onProtoPoisoning` | no | all POST/PUT |
| 400 | `idempotency-key-required` | preValidation hook | custom | no | save sync (PROPOSAL) |
| 401 / 403 | `unauthenticated` / `forbidden` | onRequest auth hook | custom | no | save sync only; identity UNKNOWN |
| 404 | `not-found` | `setNotFoundHandler` scoped to `/api` | Server.md | no (treat feature as off) | all |
| 409 | `event-id-conflict` | handler, after read-back compare | custom | no | completions (DESIGN) |
| 412 | `revision-mismatch` | handler, inside the write transaction | custom | no (ask player) | save sync (PROPOSAL) |
| 413 | `body-too-large` | Parsing, `bodyLimit` | `FST_ERR_CTP_BODY_TOO_LARGE` | no | all with body |
| 415 | `unsupported-media-type` | Parsing (no parser) | `FST_ERR_CTP_INVALID_MEDIA_TYPE`; requires removing default `text/plain` parser | no | all with body |
| 422 | `idempotency-key-reused` | handler, fingerprint differs | custom (draft-09 §2.7) | no | save sync (PROPOSAL) |
| 428 | `precondition-required` | preValidation hook | custom (RFC 6585 §3) | no | save sync (PROPOSAL) |
| 429 | `rate-limited` | onRequest, @fastify/rate-limit `errorResponseBuilder` | plugin README | yes, after `Retry-After` | all writes |
| 500 | `internal` | `setErrorHandler` fallback | Lifecycle.md | yes, backoff | all |
| 503 | `unavailable` | health DB check; write still `SQLITE_BUSY` / `SQLITE_BUSY_SNAPSHOT` after the short API busy budget (proposed 200 ms; eh-persistence); `return503OnClosing` while closing | Server.md | yes, send `Retry-After` (proposed 2 s) and honour it, then backoff | all |

## Mapping rule in `setErrorHandler` (PROPOSAL)
1. `error.code` in the Fastify table above → its catalogue row.
2. `error.statusCode === 429` → `rate-limited`, keep the plugin's `retry-after` header.
3. Our own `ApiError(status, code)` → as thrown.
4. Anything else → 500 `internal`; log `err.message` and stack server-side only (no body content).

## Client retry matrix (DESIGN §14 line 653)
Retry only: network failure, 429, 500, 503 (same idempotency key, same precondition). The draft's 409 "in progress" is not used: one synchronous transaction leaves no in-progress state (R12 review F1). Schedule 2, 5, 15, 60, 300 s + jitter; wait at least `Retry-After`. Give up after 5 attempts or 24 h. All other 4xx: drop the item, never retry.

## Counterposition kept visible
Fastify's own default error body is `{statusCode, error, message}` (R11-S01), which is simpler and needs no mapping code. Choose it if Core rejects problem JSON; keep the `code` field either way.
