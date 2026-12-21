# API contract · `<METHOD> /api/v1/<path>`

<!-- Clean starter. Copy, then replace every <...>. Delete no section: write "n/a because ..." instead.
     The checker (scripts/check-api-contract.mjs) requires the headings below, a Status line,
     a status table, and PROPOSAL status for any route outside system-design §14. -->

Status: <DESIGN §14 | PROPOSAL P-xxx (needs Core)>
Owner: <skill or person> · Consumers: <client module, eh-persistence, ...>
Contract version: 1 · Last checked against: fastify <x.y.z>, zod <x.y.z>, commit <sha>

## Purpose and data rights
- What the route is for, in one sentence:
- Data it receives / never receives:
- Who may call it (authorization boundary):
- Who owns the data, how long it is kept, how it is deleted:

## Request
- Method, path, path params:
- Headers required (Content-Type, If-Match, Idempotency-Key, ...):
- Body limit (bytes) and accepted media types:
- Schema (`src/contracts/<file>.ts`, `z.strictObject`):

```ts
// export const <Name>Request = z.strictObject({ ... })
```

- Server-assigned fields (never accepted from client):

## Response
- Success body and headers (ETag, Location, ...):
- Error body shape (one shape for every non-2xx):

## Status codes

| Status | When | Body `code` | Client action | Retry? |
|---|---|---|---|---|
| <2xx> | | | | |
| 400 | | | | no |
| 413 | | | | no |
| 415 | | | | no |
| 429 | | | | yes, after Retry-After |
| 503 | | | | yes, backoff |

## Idempotency
- Mechanism (resource ID in body / Idempotency-Key header / naturally idempotent method):
- Fingerprint (which fields are compared):
- Replay result and key lifetime:

## Concurrency and conflicts
- Precondition (If-Match revision / none and why):
- Conflict result and what the body tells the client:

## Limits
- Body, rate (proposed budget + how to calibrate), string/array bounds:

## Diagnostics and privacy
- Logged per request:
- Never logged:
- Health/readiness signal:

## Offline and consent behaviour
- Client queue, consent gate, retry schedule, expiry:
- What gameplay does while the API is down:

## Tests (Fastify inject)
| # | Given | When | Then |
|---|---|---|---|
| T1 | | | |

## Open decisions for Core
- 
