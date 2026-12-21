---
type: research-report
tags: [eccehomo, skills, research, backend]
---

# R11 · eh-backend · Backend APIs and application boundaries

**ID:** R11 · **Skill:** `eh-backend` · **Second-round peer:** R12 (eh-persistence) · **Checkout:** `feat/p-005-living-cathedral` @ `7169d9c` (plus uncommitted tree) · **Accessed:** 2026-12-18.

## Scope
Contract-first design and review of `/api/v1/*` routes for the DESIGN Fastify 5 + SQLite backend: request and response schema, ownership and authorization boundary, idempotency, conflict handling (409/412/428), body and rate limits, Retry-After, error body shape, logging without private data, client offline/consent behaviour, and Fastify `inject` lifecycle tests.

## Non-goals
- SQLite DDL, migrations, WAL, IndexedDB, backups and recovery → eh-persistence (R12).
- Cache-Control, ETag for static assets, service worker → eh-cache.
- Consent toggle UI and copy → eh-vn-ui / eh-a11y-i18n.
- Scaffolding `server/`: not allowed without an ACCEPTed proposal.

## Existing overlaps
- eh-persistence: owns shared artifact #6; links `.claude/skills/eh-backend/assets/api-contract-*.md`. Overlap at "revision conflict": local store = R12, HTTP status and headers = R11.
- eh-cache: server response headers. eh-verification: request logs as evidence.
- Installed plugin skills: `engineering:system-design`, `engineering:testing-strategy`, `security-review`, `code-review`. They are generic; eh-backend adds §14 constraints, repo anchors and the PROPOSAL gate.

## Checked files and symbols (FACT)
- `server/` does not exist (`ls server` → no such file).
- `docs/system-design.md:605-653` §14: routes, Zod rules (l.632), SQL with `ON CONFLICT(event_id) DO NOTHING` (l.643-644), `buildApp({db, serveWeb})` and `bodyLimit 2048` (l.649), status codes (l.651), consent and retry 2/5/15/60/300 s (l.653); "không nhận save" (l.607). §10 `outbox` store l.462 (DESIGN), save write rule with expectedRevision l.464; T11 l.690.
- `package.json:13-19` scripts `api` (tsx watch, `--env-file=.env`, `server/main.ts`), `dev:all`, `check:server`, `verify`; deps fastify 5.12.10, @fastify/rate-limit 11.3.0, @fastify/static 11.0.0, better-sqlite3 13.2.0, zod 4.6.7, tsx 4.23.16, concurrently 10.1.0. Installed versions match (`node -p` on package.json files).
- `tsconfig.server.json` includes `server/**`, `scripts/**`, `src/contracts/**`. `vitest.config.ts` includes `server/**/*.test.ts`. `vite.config.ts:9` proxy `/api` → `http://127.0.0.1:8787`.
- `.env.example`: `VITE_EVENTS_ENABLED=false`, `PORT=8787`, `HOST=127.0.0.1`, `DB_PATH=./var/eccehomo.sqlite`, `SERVE_WEB=false`. `.env` not read.
- `.oxlintrc.json:15` web code may not import `node:*`, `fastify`, `server/`; `:76-82` server may import `src/contracts` only.
- `src/contracts/save.ts`: `MAX_IMPORT_BYTES` l.4, `MAX_DECISIONS/FLAGS` l.5-6, `SlotId` l.16, `SaveBody` l.42, `SaveV1.revision` l.56, `StoredSlot.sum` l.67, `PortableSave` l.84. `src/ports/save.ts:23` `expectedRevision`. `src/storage/commit.ts:33` conflict rule. `src/storage/store.test.ts:48` conflict test. `src/storage/codec.test.ts:42` smuggled revision rejected.
- No telemetry contract or outbox code in `src/` (grep `outbox|consent|EVENTS_ENABLED`: only comments in `save.ts:83`, `idb.ts:2`).
- Zod 4.6.7 in repo: `z.uuid` exists; `z.strictObject` rejects an own `__proto__` key from `JSON.parse` (ran with node).

## Sources
| ID | Source | Status |
|---|---|---|
| R11-S01 | Fastify Validation-and-Serialization, v5.12.10 | checked |
| R11-S02 | Fastify Lifecycle, v5.12.10 | checked |
| R11-S03 | Fastify Testing guide, v5.12.10 | checked |
| R11-S04 | Fastify bundled reference docs 5.12.10 (Server, Errors, ContentTypeParser, Logging) | checked |
| R11-S05 | @fastify/rate-limit 11.3.0 README (installed) | checked |
| R11-S06 | RFC 9110 HTTP Semantics (§9.2.2, 10.2.3, 13.1.1, 13.2.2, 15.5.x, 15.6.4) | checked |
| R11-S07 | RFC 6585 (428, 429) | checked |
| R11-S08 | draft-ietf-httpapi-idempotency-key-header-09 (active I-D, 21 Nov 2026) | checked |
| R11-S09 | RFC 9457 Problem Details | checked |
| R11-S10 | OWASP Logging Cheat Sheet | checked |
| R11-S11 | Node.js test runner docs (v26.15.1) | checked |
Primary/authoritative: S04, S05 (installed code docs), S06, S07, S09. Counterposition: S08 assigns 422 where §14 uses 409; Fastify default error body (S01) versus problem JSON (S09). Failures: none. First RFC 9110 fetch returned only the table of contents; later offset reads confirmed each cited section.

## Second plausible design (rejected)
1. Validation by a Zod type-provider plugin or Ajv JSON Schema. Rejected: it is a new dependency (needs a proposal), or it duplicates the contract (DR-eh-backend-01).
2. Product level: build save sync now because the route-in asks for it. Rejected: §14 forbids it, no identity model exists, and export/import already covers device transfer. Delivered only as a labelled PROPOSAL contract.

## Unsupported assumption
The proposed 20 POST/min per source budget (from the §14 example) suits real traffic. No measurement exists. Calibrate from 429 counts and completions per session once Core runs the backend.

## Hard edge case
Lost response then retry on a precondition-guarded update. With `If-Match` alone, the retry of a successful write gets a false 412, because the server is already at r+1, and the player sees a "newer save elsewhere" dialog. The fix is to look up the idempotency key before the precondition, in the same transaction (DR-05, test S3). A related trap: Fastify parses `text/plain` natively, so the §14 "415 wrong MIME" silently becomes 400 unless that parser is removed.

## What would change the recommendation
- Core amends §14 to allow server saves → the PROPOSAL contract becomes the starting point, but the identity model must come first.
- The idempotency draft becomes an RFC with different codes → revisit DR-03.
- Multiple replicas or PostgreSQL → add the in-progress state and 409 for completions too.
- Core accepts a Zod type-provider dependency → revisit DR-01.

## Unresolved decisions for Core
1. Error body: RFC 9457 problem JSON with `code`, or Fastify default plus `code`?
2. Keep 409 for `eventId` reuse (recommended) despite the draft's 422?
3. Retention job owner and schedule (30 days proposed in §14).
4. Should server save sync exist at all? Recommended answer: no. If yes, choose an identity model, retention policy and deletion route, and write a proposal amending §14/§10.
5. Allowed `trustProxy` value for the deployment.

## Confidence
- Fastify 5.12.10 behaviour (lifecycle, bodyLimit, parsers, inject): **high** (version-matched docs; not yet run against a real `server/`).
- HTTP status semantics (RFC 9110/6585/9457): **high**.
- Idempotency-Key details: **medium** (draft may change).
- Save-sync design: **medium** as a method, **low** as a product fit.
- Rate-limit numbers: **low** (proposed budget).

## Negative triggers (must NOT route to eh-backend)
1. "Polish the quick-save icon" → eh-vn-ui.
2. "Migrate save cũ lên schema v2 trong IndexedDB" → eh-persistence.
3. "Hai tab ghi đè cùng một save" (local only) → eh-persistence.
4. "index.html cũ vẫn được cache sau deploy" → eh-cache.
5. "Chìa khóa đồng bị nhân đôi khi tải lại" → eh-psyche.
6. "Toast 'Đã lưu' hiện quá sớm" → eh-vn-ui / eh-runtime.
7. "Auto vẫn chạy sau khi đóng Cài đặt" → eh-runtime.

## Positive triggers (must route to eh-backend)
1. "Thêm endpoint đồng bộ save có kiểm tra revision" (→ PROPOSAL path).
2. "them endpoint dong bo save co kiem tra revision".
3. "Make POST /api/v1/completions idempotent and return 409 on conflicting retries".
4. "Viết test Fastify inject cho route completions".
5. "Which status code for a stale revision on PUT, 409 or 412?"
6. "Don't log the request body or IP in the API server".
7. "Client retry khi API trả 429 với Retry-After".

## Files written
- `.claude/skills/eh-backend/SKILL.md`
- `.claude/skills/eh-backend/references/rationale.md`, `sources.md`, `worked-example.md`, `review-rubric.md`, `lifecycle-tests.md`
- `.claude/skills/eh-backend/assets/api-contract-starter.md`, `api-contract-completions.md`, `api-contract-save-sync-PROPOSAL.md`, `api-contract-errors.md`
- `.claude/skills/eh-backend/scripts/check-api-contract.mjs`, `check-api-contract.test.mjs`
- `docs/skills/research/R11-eh-backend.md`, `docs/skills/research/R11-sources.json`

## Revisions (after R12 review `docs/skills/reviews/R12-reviews-R11.md`, 2026-12-19)
| Finding | Severity | Status | Change and reason |
|---|---|---|---|
| F1 · one transaction vs 409 in-progress | blocking | **fixed** | Dropped 409 `request-in-progress` from the save-sync contract, the error catalogue, the retry matrix, SKILL step 5, DR-05, the worked example and the rubric. One synchronous transaction leaves no observable in-progress state (R12 probes P4/P5). A two-phase design was rejected in DR-05 (it needs lease/expiry for little gain). |
| F2 · check-then-write mode | blocking | **fixed** | The contract now requires `BEGIN IMMEDIATE` (`db.transaction(fn).immediate()`), with fingerprint and checksum computed before the transaction and no `await` inside. The 412 comes from the guarded `UPDATE … WHERE revision=?` `changes === 0`. `SQLITE_BUSY`/`SQLITE_BUSY_SNAPSHOT` → 503 + `Retry-After` is in the catalogue. SKILL step 6, DR-04. |
| F4 · offline divergence, false 412 | blocking | **fixed as spec + kept as blocker** | Added "Client revision tracking": a PROPOSAL `syncState` IDB store holding `serverRevision` per slot, outbox coalescing per slot, rebase only after 200/201, and never sending the local revision. It is a DB v2 change owned by eh-persistence, so it is listed as PROPOSAL blocker 2. Test S12 added. |
| F3 · busy_timeout blocks event loop | should-fix | **fixed** | Added a busy-budget step to SKILL (step 8) and to both contracts: one writer process, a short API busy budget (proposed 200 ms, calibrate from p99 lock wait), then 503. The deviation from §14's 3000 ms is flagged for Core. |
| F5 · auto/quick not syncable | should-fix | **fixed** | Sync is restricted to `manual-*`; other slots get 404 (test S11). |
| F6 · S3 proves too little | should-fix | **fixed** | S3 now asserts the row and backup are byte-equal after the retry. Added S9 (expired key → 412, no write; key lifetime raised to 48 h > 24 h client window), S10 (two connections, never a second write) and S12. |
| F7 · server re-validation | note | **fixed** | The contract requires server-side `findUnsafe` + strict `SaveBody` + checksum + accepted `graphHash`, and client `decodeRecord`/`verifyRun` on download. |
| F8 · backup DDL | note | **fixed (sketch)** | Added a storage sketch (`sync_saves`, `slot_backups`, `idem_keys`) for eh-persistence to own; `foreign_keys` only if an owners table exists. |

Verification after revision: `node --test .claude/skills/eh-backend/scripts/check-api-contract.test.mjs` → tests 7, pass 7, fail 0. The checker reports OK on both contracts. The checker rules were unchanged; the contract wording was fixed instead (exact headings, "Never logged: body …"). Save sync stays PROPOSAL; §14's default answer is still "no save sync".
