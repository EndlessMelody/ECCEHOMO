# Request lifecycle test plan (Fastify inject + vitest)

Skeletons only. They become real files (`server/app.test.ts`) only after Core accepts the server work. `vitest.config.ts` already includes `server/**/*.test.ts` (FACT). The repo runs vitest, not `node:test`, for app code; `node --test` is used only for this skill's own script.

## Why inject
`app.inject()` (light-my-request) boots plugins and runs the full lifecycle without `listen()`, no port, no network (R11-S03, Fastify Testing guide v5.12.10). It exercises the same hooks as production: onRequest (rate limit) → preParsing → Parsing (bodyLimit, content-type) → preValidation → Validation → preHandler → handler → onSend → onResponse (R11-S02).

## Fixture contract
`server/app.ts` exports `buildApp({ db, serveWeb, rateLimit?, logStream? })` (DESIGN §14 line 649). Tests pass `new Database(':memory:')`, a small rate limit, and a writable stream to capture logs. Each test builds its own app and closes it in `afterEach`.

```ts
// server/app.test.ts (SKELETON)
import Database from 'better-sqlite3'
import { Writable } from 'node:stream'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from './app'

const event = { eventId: '17efc781-b96d-4ce4-8cb6-084728e598ed', buildId: 'demo-0001', mode: 'first', activeSeconds: 3020, schema: 1 }
let close: (() => Promise<void>) | undefined
afterEach(async () => { await close?.(); close = undefined })

async function setup(opts: { max?: number } = {}) {
  const lines: string[] = []
  const logStream = new Writable({ write(c, _e, cb) { lines.push(String(c)); cb() } })
  const db = new Database(':memory:')
  const app = await buildApp({ db, serveWeb: false, rateLimit: { max: opts.max ?? 1000, timeWindow: 60_000 }, logStream })
  close = () => app.close()
  const post = (payload: unknown, headers: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url: '/api/v1/completions', payload: payload as object, headers: { 'content-type': 'application/json', ...headers } })
  const rows = () => db.prepare('SELECT * FROM completions').all()
  return { app, db, post, rows, lines }
}

describe('POST /api/v1/completions', () => {
  it('T1 inserts once and stamps time on the server', async () => {
    const { post, rows } = await setup()
    const r = await post(event)
    expect(r.statusCode).toBe(201)
    expect(rows()).toHaveLength(1)
  })
  it('T2 identical retry is 200 and adds no row', async () => {
    const { post, rows } = await setup()
    await post(event)
    expect((await post(event)).statusCode).toBe(200)
    expect(rows()).toHaveLength(1)
  })
  it('T3 same id with other fields is 409 and leaves the row alone', async () => {
    const { post, rows } = await setup()
    await post(event)
    const r = await post({ ...event, activeSeconds: 3021 })
    expect(r.statusCode).toBe(409)
    expect(r.json().code).toBe('event-id-conflict')
    expect(rows()).toMatchObject([{ active_seconds: 3020 }])
  })
  it('T4/T5 extra or poisoned keys are 400', async () => {
    const { app, rows } = await setup()
    for (const payload of [JSON.stringify({ ...event, receivedAt: 1 }), '{"__proto__":{"x":1}}', '', '{']) {
      const r = await app.inject({ method: 'POST', url: '/api/v1/completions', payload, headers: { 'content-type': 'application/json' } })
      expect(r.statusCode).toBe(400)
    }
    expect(rows()).toHaveLength(0)
  })
  it('T6 body over 2048 bytes is 413', async () => {
    const { post } = await setup()
    const r = await post({ ...event, pad: 'x'.repeat(2100) })
    expect(r.statusCode).toBe(413)
  })
  it('T7 text/plain is 415, not 400', async () => {
    const { post } = await setup()
    const r = await post(JSON.stringify(event), { 'content-type': 'text/plain' })
    expect(r.statusCode).toBe(415)
  })
  it('T8 rate limit answers 429 with retry-after', async () => {
    const { post } = await setup({ max: 2 })
    await post(event); await post(event)
    const r = await post(event)
    expect(r.statusCode).toBe(429)
    expect(Number(r.headers['retry-after'])).toBeGreaterThan(0)
  })
  it('T11 logs carry no body values', async () => {
    const { post, lines } = await setup()
    await post(event)
    const all = lines.join('\n')
    expect(all).not.toContain(event.eventId)
    expect(all).not.toContain(event.buildId)
  })
})

describe('health and unknown routes', () => {
  it('T9 health is 503 without leaking the DB path when the DB is closed', async () => {
    const { app, db } = await setup()
    db.close()
    const r = await app.inject({ method: 'GET', url: '/api/v1/health' })
    expect(r.statusCode).toBe(503)
    expect(r.body).not.toMatch(/sqlite|[A-Z]:\\|\/var\//i)
  })
  it('T10 unknown /api path is JSON 404', async () => {
    const { app } = await setup()
    const r = await app.inject({ method: 'GET', url: '/api/v1/nope' })
    expect(r.statusCode).toBe(404)
    expect(r.headers['content-type']).toMatch(/json/)
  })
})
```

## Save-sync sequence tests (PROPOSAL only, never before Core ACCEPT)
The decisive test is S3, "a retry must not overwrite a newer revision nor create a duplicate":

```ts
it('S3 retry of a completed PUT replays the stored response', async () => {
  const put = (key: string, ifMatch: string, body: unknown) => app.inject({ method: 'PUT', url: '/api/v1/saves/manual-02',
    headers: { 'content-type': 'application/json', 'if-match': ifMatch, 'idempotency-key': `"${key}"` }, payload: body as object })
  // r1 exists from setup
  const first = await put('K2', '"r1"', bodyA)
  const retry = await put('K2', '"r1"', bodyA)      // client never saw `first`
  expect(first.statusCode).toBe(200)
  expect(retry.statusCode).toBe(200)
  expect(retry.headers.etag).toBe('"r2"')          // not r3
  const other = await put('K3', '"r1"', bodyB)      // second device, stale base
  expect(other.statusCode).toBe(412)
  expect(other.json().currentRevision).toBe(2)
})
// Also assert in S3: sync_saves and slot_backups rows deep-equal to a snapshot taken before the retry.
// S9: advance the injected clock past expiresAt, retry K2 → 412, no write.
// S10: open a second better-sqlite3 connection on a temp file DB; commit r2 on A, then B PUT If-Match r1 →
//      412 (or 503 then 412); final revision 2. One connection cannot show this race (R12 probe P1).
// S12 (client unit): three offline saves on manual-02 → exactly one PUT with If-Match "r2".
```

## Client retry timing (unit, no server)
Test the outbox scheduler as a pure function `nextAttempt(attempts, now, retryAfter?)` with an injected clock (pattern: `src/app/testing/fakeClock.ts`). Assert 2/5/15/60/300 s floors, jitter bounds, `Retry-After` wins when larger, and drop after 24 h. Never use real timers or a real network in tests (§14 "Không tự gửi request đến production trong test").
