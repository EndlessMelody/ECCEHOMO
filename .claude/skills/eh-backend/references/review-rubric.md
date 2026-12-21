# eh-backend · review rubric

Apply to any API contract, route diff or test plan. Each line is pass/fail. Any **blocking** fail means the change must not be committed.

## Scope and governance (blocking)
- [ ] The route is in §14, or every artifact carries `Status: PROPOSAL` and lists "Open decisions for Core". Fail: a non-§14 route was scaffolded in `server/` without an ACCEPTed proposal.
- [ ] No new dependency in `package.json`. Fail: a type provider or validator was added without a proposal.
- [ ] `.env` was not read or changed. Only `.env.example` is referenced.
- [ ] A route that touches per-player data names its identity model. Fail: an "UNKNOWN owner" route is implemented anyway.

## Contract completeness
- [ ] Request schema is a `z.strictObject` in `src/contracts/`. Every string, number and array is bounded.
- [ ] Server-assigned fields (time, revision) are rejected if sent by the client.
- [ ] `bodyLimit` is set per route. `text/plain` is handled so that the documented 415 actually happens.
- [ ] Every status in the contract has a row in [../assets/api-contract-errors.md](../assets/api-contract-errors.md) with `code`, client action and retry rule.
- [ ] `node .claude/skills/eh-backend/scripts/check-api-contract.mjs <file>` exits 0.

## Idempotency and conflicts (blocking for write routes)
- [ ] The duplicate path is stated: natural ID with read-back compare, or `Idempotency-Key` with a fingerprint and lifetime.
- [ ] Updates use a precondition (412/428) or an explicit expected revision. Fail: last-write-wins on player data.
- [ ] For updates, the idempotency lookup comes before the precondition check, in one `BEGIN IMMEDIATE` transaction with no `await` inside; 412 comes from a guarded UPDATE's `changes`.
- [ ] Offline-queued updates coalesce per slot and send the last confirmed server revision; only `manual-*` slots sync.
- [ ] No 409 "in progress" unless a two-phase design with lease/expiry is documented.
- [ ] A test proves that a retry neither duplicates nor overwrites a newer revision (T2/T3, S3/S4).

## Diagnostics and privacy (blocking)
- [ ] No body, header, `eventId`, key value, Authorization or `DB_PATH` in logs or error bodies. Checked by a log-capture test.
- [ ] Error bodies carry no stack, SQL or file path. The 503 health response is checked.
- [ ] `requestIdHeader` is off or validated.
- [ ] IP is used only for rate limiting. `trustProxy` names the exact proxy.

## Offline and consent
- [ ] Off by default (`VITE_EVENTS_ENABLED=false`). Nothing is queued without opt-in, and turning consent off deletes the unsent queue.
- [ ] Retries cover only network errors, 429 and 5xx, with jitter, `Retry-After` and a 24 h cutoff.
- [ ] Gameplay never awaits the API.

## Tests
- [ ] Uses `buildApp({ db: ':memory:' })` and `app.inject`. No `listen`, no external host, no production URL.
- [ ] One test per catalogue row used by the route, plus the lifecycle-order cases (413 before validation, 429 before parsing).
- [ ] `npm run check:server` and `npm test` pass (only once `server/` exists).

## Evidence quality
- [ ] Each claim about Fastify cites R11-S01…S05 at version 5.12.10. HTTP code claims cite an RFC section. The Idempotency-Key draft is labelled as an Internet-Draft.
- [ ] Every numeric limit not taken from §14 is labelled "proposed budget" with a calibration note.
