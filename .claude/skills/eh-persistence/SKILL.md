---
name: eh-persistence
description: >-
  Use when changing or reviewing how ECCEHOMO stores and recovers progress in IndexedDB (DB version, stores, indexes, upgrade, versionchange), SaveV1 validation or migration, revision conflicts, two tabs writing one profile, quota exceeded, saveBackups, import/export or non-destructive recovery of damaged saves; also SQLite durability for the DESIGN backend. Cues include "migrate save cu", "two tabs overwrite the save", "QuotaExceededError", "restore twice duplicates the key", "IndexedDB upgrade blocked". Produces a persistence contract (schema map, migration fixtures, failure and recovery matrix) and tests. Not for HTTP routes or event ingestion (use eh-backend), cache invalidation of built assets (eh-cache), or which story decisions exist (eh-psyche, eh-continuity). Tieng Viet - luu game, ghi dong thoi hai tab, khoi phuc ban luu hong.
---

# eh-persistence · Save and database integrity

Advisory procedure. It never grants write permission; `.claude/settings.json`, `guard-branch.mjs` and CLAUDE.md still decide. Never read `var/` or any `*.sqlite`, never touch a real player's IndexedDB, never change the `SaveV1` shape without an ACCEPTed proposal.

## When to use
- A diff touches `src/contracts/save.ts`, `src/ports/save.ts`, `src/storage/**`, `src/app/persistence.ts`, `src/app/locks.ts`, or the save E2E specs.
- Someone proposes DB v2 (new store/index), `SaveV2`, a migration, a graph-change mapping table, or a new save-related error code.
- A bug report mentions lost progress, a wrong Continue target, "Bản lưu bị hỏng", "Tab này chỉ đọc", "Phiên này chỉ lưu tạm", duplicate items after load.
- A feature adds persisted state (read set, checkpoints, outbox, psyche): decide derive vs persist.
- DESIGN backend work needs SQLite transaction, WAL or migration rules (§14) and saves are NOT involved.

## Do not use
- HTTP status codes, Fastify routes, idempotent `event_id` insert, retry/backoff of telemetry → **eh-backend** (link its contract, do not copy).
- Stale graph/JS after deploy, service worker, Cache API → **eh-cache** (call eh-persistence only if `graphHash` compatibility of existing saves is at risk).
- Which choices give which stats/items (PROTOTYPE psyche rules) → **eh-psyche**; branch facts → **eh-continuity**.
- Reducer/stamp/epoch semantics of `RESTORE` → **eh-runtime**. Save/Load dialog layout and copy → **eh-vn-ui**.
- Writing the regression suite itself, screenshots → **eh-verification** (this skill supplies the cases).

## Prerequisite checks
1. `git status` / branch is `feat/*` or `fix/*` before any edit; otherwise advise only.
2. `src/content/mock/graph.json` exists (`npm run mock`); seed 42017 hash matches CLAUDE.md. A different hash invalidates every fixture.
3. Read `docs/system-design.md` §10, §13 item 6, §14 and `docs/skills/shared/project-facts.md`.
4. Confirm the change class: (A) read-path only, (B) write-path/transaction, (C) schema (DB version or `schemaVersion`), (D) DESIGN SQLite. C needs an ACCEPTed proposal before code; STOP otherwise and draft one (`docs/templates/Proposal.md`).

## Inputs and outputs
- **In:** the diff or proposal, the failing scenario (seed, graphHash, buildId, mask, seq, browser per §11), optionally a save file.
- **Out:** a filled persistence contract (start from [assets/persistence-contract-starter.md](assets/persistence-contract-starter.md); example [assets/persistence-contract-eccehomo.md](assets/persistence-contract-eccehomo.md)), labelled FACT/PROPOSAL/UNKNOWN, plus named tests to add.

## Procedure
1. **Map the scope.** Locate every object store and key the change touches in [references/schema-map.md](references/schema-map.md). If it needs a store marked DESIGN (`checkpoints`, `read`, `history`, `outbox`) → class C, STOP for a proposal.
2. **Derive before persist.** If the new state is a pure function of `run.decisions` (e.g. PROTOTYPE psyche, `src/app/psyche.ts:1-3`), do not persist it. Persisting derived data creates two sources of truth that restore can split. Only persist what cannot be recomputed.
3. **Transaction scope.** All rows that must agree (slot row, its backup, profile pointer) go in ONE `readwrite` transaction with `durability: 'strict'` (`src/storage/idb.ts:80`). Hash/serialize before opening it; never `await` non-IDB work inside (idb README, auto-close). Decision logic stays pure in `commit.ts` so memory and IDB stores share it.
4. **Concurrency.** Decide which guard covers each write: Web Locks writer (`locks.ts`; missing API **or a rejected request** both make the tab a writer, `locks.ts:6,14`), lease (`commit.ts:30`), `expectedRevision` (`commit.ts:33`, manual slots only). Auto/quick writes rely on the lease alone. If a new write kind is added, state its guard or it is a lost-update bug.
5. **Read path is untrusted.** Every row/file goes through `findUnsafe → StoredSlot/PortableSave → future-schema → SaveBody → checksum → graphHash → verifyRun` (`codec.ts:56-69`, `selectors.ts:41-49`). Never reorder so that Zod sees `__proto__` first; never auto-fix a row.
6. **Schema change (class C).** Follow [references/migration-fixtures.md](references/migration-fixtures.md): pure step functions `vN → vN+1`, run on read in memory, never rewrite on read, upgrade only on the next commit (old row goes to `saveBackups`). Bump `DB_VERSION` only for store/index changes; `oldVersion` branches must be cumulative. No downgrade in place (§13.6).
7. **Failure behaviour.** For each row of [references/failure-recovery-matrix.md](references/failure-recovery-matrix.md) touched, state expected data effect (must be "no row changed" for every failure) and UI effect (`describeError`). Branch: if the change can turn a failure into a partial write → reject the design.
8. **DESIGN backend (class D).** Saves never go to the server (§14). For SQLite: migration in one transaction before `listen`, `PRAGMA user_version` for its version, WAL + `synchronous=FULL` if commits must survive power loss (NORMAL trades durability), `busy_timeout`, `foreign_keys=ON` per connection only if FKs exist. Route API shape to eh-backend.
9. **Write the contract** and the tests (step Verification). If evidence conflicts, apply the ranking in `docs/skills/shared/decision-record.md`; ask Core one question if it changes the outcome.

## Repository anchors
- `src/contracts/save.ts` `SaveBody` (schemaVersion literal 1), `SaveV1`, `StoredSlot`, `Profile`, `PortableSave`, `MAX_*`, `FORBIDDEN_KEYS`.
- `src/storage/idb.ts` `DB_NAME='eccehomo'`, `DB_VERSION=1`, `upgrade`, `blocking`, `commit`, `point`, `readBackup`; `toError` maps `QuotaExceededError`.
- `src/storage/commit.ts` `planCommit` (lease, revision, backup = previous row), `planPoint`, `profileOf`.
- `src/storage/codec.ts` `canonicalJson`, `findUnsafe`, `decodeRecord`, `decodePortable`, `encodePortable`.
- `src/storage/selectors.ts` `readSlots`, `pickContinue` (writeSeq, never clock).
- `src/app/persistence.ts` FIFO `enqueue`, `dropBelow`, `write`, `load`, `files.importText`, `MESSAGES`.
- `src/app/locks.ts` `acquireWriter`, `createSaveChannel`; `src/main.tsx:18` builds `IdbSaveStore()` with no events.
- Tests: `src/storage/store.test.ts`, `codec.test.ts`, `src/app/persistence.test.ts`, `psyche.test.ts`, `restore.test.ts`, `tests/e2e/save-flow|save-library|save-resilience.spec.ts`.

## Verification
- `npx vitest run src/storage src/app/persistence.test.ts src/app/psyche.test.ts src/app/restore.test.ts src/contracts/save.test.ts` → all pass (70 tests on 2026-12-18).
- `node --test .claude/skills/eh-persistence/scripts/triage-save.test.mjs` → 8 pass (includes a drift guard against `src/contracts/save.ts`). Triage a reported file: `node .claude/skills/eh-persistence/scripts/triage-save.mjs <file> --graph-hash <hash>` (exit 0 `schema-ok`, 1 rejected, 2 usage). `schema-ok` is not "loadable": the route is not replayed, so load it in the app before blaming eh-runtime.
- Before commit: `npm run verify`, then `npm run e2e` (S01–S11). S09 must show rows, backups and profile unchanged after a quota failure.
- Review with [references/review-rubric.md](references/review-rubric.md); every failure row says "no row changed".

## Rollback
- Code: revert the commit on the branch; no data migration runs on read, so reverting a read-path change is safe.
- Schema: never downgrade `DB_VERSION` in a release; a newer DB opened by older code fails open (`VersionError` → "unavailable", volatile). Ship a forward fix instead and keep export working (§13.6).
- Player data: recovery is export-first (`exportRaw`, `exportSlot`), never delete. Do not instruct players to clear site data unless they exported.

## Related skills
eh-backend (API half of artifact #6), eh-cache (graph/hash version skew), eh-runtime (RESTORE, epochs), eh-psyche (derived state, PROTOTYPE), eh-verification (runs the suite), eh-vn-ui (Save/Load dialog).

## References
- [references/schema-map.md](references/schema-map.md): open first for any store/key/index question.
- [references/failure-recovery-matrix.md](references/failure-recovery-matrix.md): bug triage and error handling.
- [references/migration-fixtures.md](references/migration-fixtures.md): only for class C changes.
- [references/rationale.md](references/rationale.md): why the rules; second plausible designs.
- [references/worked-example.md](references/worked-example.md): restore-twice and quota cases with tests.
- [references/review-rubric.md](references/review-rubric.md), [references/sources.md](references/sources.md).
- API half of the contract (owned by eh-backend): [api-contract-completions.md](../eh-backend/assets/api-contract-completions.md), [api-contract-errors.md](../eh-backend/assets/api-contract-errors.md), [api-contract-save-sync-PROPOSAL.md](../eh-backend/assets/api-contract-save-sync-PROPOSAL.md).
- Shared: [../../../docs/skills/shared/project-facts.md](../../../docs/skills/shared/project-facts.md), [decision-record.md](../../../docs/skills/shared/decision-record.md).
