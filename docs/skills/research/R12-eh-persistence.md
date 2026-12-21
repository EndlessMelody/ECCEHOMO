---
type: research-report
tags: [eccehomo, skills, research, persistence]
---

# R12 · eh-persistence · Database and save integrity

**Scope:** IndexedDB DB `eccehomo` v1 (stores, keys, indexes, transactions, durability, upgrade, versionchange/blocked), SaveV1 validation and future migration, revision/lease conflicts, two-tab writers, quota failure, `saveBackups`, import/export, non-destructive recovery; SQLite durability for the DESIGN backend only.
**Non-goals:** HTTP routes and telemetry retry (eh-backend), HTTP/Cache API/service worker (eh-cache), RESTORE reducer semantics (eh-runtime), psyche rules (eh-psyche), dialog UI (eh-vn-ui). No change to SaveV1 or any code.

## Overlaps
eh-backend (API half of shared artifact #6; linked, not copied), eh-cache (graphHash skew after deploy), eh-runtime (epochs, stamps), eh-psyche (derive vs persist), eh-verification (runs the suite). Installed plugin skills with partial overlap: `engineering:system-design`, `engineering:testing-strategy`, `data:sql-queries` (generic, no repo anchors).

## Checked files and symbols (FACT unless marked)
- `src/contracts/save.ts:4-90` `MAX_*`, `FORBIDDEN_KEYS`, `SlotId`, `SaveBody` (`schemaVersion: z.literal(1)` :44), `SaveV1`, `StoredSlot`, `Profile`, `PortableSave`.
- `src/storage/idb.ts:8-10` DB `eccehomo` v1, stores saves/profile/saveBackups; `:44-51` upgrade creates `byWriteSeq` index; `:52-58` blocked/blocking/terminated; `:80` commit tx `durability:'strict'` over all three stores; `:100-103` backup → slot → profile puts; `:23` `QuotaExceededError → quota`.
- `src/storage/commit.ts:28-47` `planCommit` (lease :30, expectedRevision :33, backup = previous raw row :46).
- `src/storage/codec.ts:33-43` `findUnsafe`; `:47-50` future-schema; `:56-69` decodeRecord order; `:83-100` decodePortable.
- `src/storage/selectors.ts:28-64` `readSlots`, `pickContinue` (writeSeq, not clock).
- `src/app/persistence.ts:94-101` FIFO queue, `:144` `flags: {}`, `:151-208` write, `:250-279` load (restore + `point`), `:356-372` import.
- `src/app/locks.ts:4-25`; `src/main.tsx:18` `new IdbSaveStore()` **with no events**.
- `src/app/psyche.ts:1-3, 34-77` (WIP, PROTOTYPE) derives from decisions.
- Tests: `store.test.ts`, `codec.test.ts`, `save.test.ts`, `persistence.test.ts` (S01–S10), `psyche.test.ts:84-104`, `restore.test.ts`, `tests/e2e/save-flow|save-library|save-resilience.spec.ts`, `fixture.ts:85-110 readSaves`.
- `docs/system-design.md` §10 (431-473), §13 item 6, §14 (605-654).

## Findings
1. **Quota keeps the last valid save by atomicity, not by `saveBackups`.** All three puts share one transaction; abort undoes them (R12-S01). e2e S09 asserts rows, backups and profile unchanged. OBSERVATION (probe, 2026-12-18): MemorySaveStore with failing commit → stored state equal, `saveState:'error'`. Gap: S09 injects a synchronous `put` throw, not the async commit-time abort that real quota usually produces.
2. **`saveBackups` is one generation per slot and unreachable from the UI.** OBSERVATION: after 3 quick saves the backup is revision 2. `readBackup` has no caller outside tests. A damaged current row is backed up over a valid older backup.
3. **Restore twice is idempotent.** OBSERVATION (probe): Quick load ×2 at `q1` → decisions `[q0:a]`, history and PROTOTYPE `brass-key` list (one, `held`) identical; rows and backups unchanged (load only calls `point`). Psyche is derived (`psyche.ts:1-3`) — confirmed.
4. **versionchange/blocked are silent.** Handlers exist in `idb.ts` but `main.tsx:18` passes none; `SaveError 'blocked'` is never produced. First DB v2 would leave old tabs volatile without a notice and may stall the new tab's queue (UNKNOWN until reproduced).
5. **`byWriteSeq` index is never queried**; harmless, keep it (removal needs a version bump).
6. **Design drift:** §10 `profile` holds settings/consent; code uses `localStorage` for settings and read history.
7. **No migration path exists**; `future-schema` rejects v>1 and keeps the row. Plan in `references/migration-fixtures.md`.
8. Existing suite: `npx vitest run src/storage src/app/persistence.test.ts src/app/psyche.test.ts src/app/restore.test.ts src/contracts/save.test.ts` → 7 files, 70 tests passed (2026-12-18). Playwright not run (brief).

## Sources
| ID | Source | Status |
|---|---|---|
| R12-S01 | W3C Indexed Database API 3.0 (WD 2026-10-30) | checked |
| R12-S02 | idb README (v8) | checked |
| R12-S03 | MDN Web Locks API | checked |
| R12-S04 | MDN Broadcast Channel API | checked |
| R12-S05 | MDN Storage quotas and eviction criteria | checked |
| R12-S06 | MDN StorageManager.persist() | checked |
| R12-S07 | Chrome blog, durability defaults to relaxed (counterposition) | checked |
| R12-S08 | SQLite Transaction | checked |
| R12-S09 | SQLite WAL | checked |
| R12-S10 | SQLite Foreign Keys | checked |
| R12-S11 | SQLite PRAGMA | checked |
| R12-S12 | Local system-design §10/§13/§14 | checked |
No failed fetches. Details: `docs/skills/research/R12-sources.json`.

## Second plausible design (rejected)
Bulk-migrate every save inside `upgradeneeded` on DB version bump. Atomic and simple, but runs before UI/export exists, one bug damages all 16 slots, forces DB bumps for body-only changes, and is blocked by old tabs. Chosen: lazy per-row migration in memory, write on next commit with backup (DR-04).

## One unsupported assumption
That a real quota failure in Chromium/WebKit surfaces as `tx.error.name === 'QuotaExceededError'` through idb's `tx.done` rejection (so `toError` maps it to `quota`, not `unavailable`). Spec does not pin the name at commit time; to establish: e2e with real quota pressure or a commit-time abort injection (RT-3).

## Hard edge case
A tab running old code (v1) is open while a new deploy opens DB v2: old tab receives versionchange, idb closes its connection silently, next autosave fails `VersionError` → "chỉ lưu tạm"; meanwhile, if the old tab had not yet closed, the new tab's `openDB` waits on `blocked` and its FIFO save queue stalls with no message. Needs DR-05 wiring in a build *before* v2.

## What would change the recommendation
- A save-sync proposal ACCEPTed (server becomes a second writer → revision semantics must become server-authoritative; see eh-backend save-sync PROPOSAL).
- Psyche or any state gaining non-replayable inputs (then persist inputs with a schema change).
- Evidence that strict durability is unavailable or very slow on WebKit (then measure; consider relaxed + export prompt).

## Unresolved decisions for Core
1. Make `saveBackups` a player-facing "restore previous version", or keep it internal? (and stop backing up invalid rows over valid ones)
2. Land versionchange/blocked notices (DR-05) now, before any DB v2?
3. Add RT-1 (restore twice) and RT-3 (async quota abort) as permanent tests?

## Confidence
- Current transaction/atomicity behaviour: **high** (code + spec + e2e).
- Restore idempotency and derived psyche: **high** for the memory store (probe); **med** for IDB (covered indirectly by e2e S02/S03).
- Quota error naming across engines: **low** (UNKNOWN above).
- versionchange impact: **med** (code reading; not reproduced).
- SQLite rules: **med** (docs; backend not built).

## Negative triggers (must NOT route here)
1. "Add a POST /api/v1/completions retry with Retry-After" → eh-backend
2. "Cache-Control cho index.html sau khi deploy" → eh-cache
3. "Chìa khóa đồng nên tăng Fides bao nhiêu?" → eh-psyche
4. "Restyle the Save/Load dialog grid on mobile" → eh-vn-ui
5. "Reduce font cache misses" → eh-performance / eh-cache
6. "Auto van chay sau khi dong cai dat" → eh-runtime
7. "Viết cảnh Eliora giữ chìa khóa" → eh-story

## Positive triggers (must route here)
1. "Migrate save cũ khi đổi schemaVersion lên 2"
2. "Two tabs overwrite the same save slot"
3. "Quick save báo QuotaExceededError, bản lưu cũ còn không?"
4. "Load hai lan thi chia khoa bi nhan doi trong ban luu" (unaccented)
5. "Bump IndexedDB to version 2 and add a checkpoints store"
6. "Bản lưu bị hỏng sau khi cập nhật, khôi phục thế nào mà không xóa?"
7. "SQLite WAL and busy_timeout for the completions table"

## Files written
- `.claude/skills/eh-persistence/SKILL.md`
- `.claude/skills/eh-persistence/references/{rationale,sources,worked-example,review-rubric,schema-map,failure-recovery-matrix,migration-fixtures}.md`
- `.claude/skills/eh-persistence/assets/persistence-contract-starter.md`, `persistence-contract-eccehomo.md`
- `.claude/skills/eh-persistence/scripts/triage-save.mjs`, `triage-save.test.mjs`
- `docs/skills/research/R12-eh-persistence.md`, `docs/skills/research/R12-sources.json`

## Revisions (2026-12-19, after R11 review `docs/skills/reviews/R11-reviews-R12.md`)
- **F5 (blocking), fixed.** `scripts/triage-save.mjs` now applies the `src/contracts/save.ts` limits and strictness: strict keys on row, file, body, run and decisions; `MAX_DECISIONS` 512, `MAX_FLAGS` 256, `MAX_SEQ` 100 000, seed range, locale enum, token/hex/slot/flag-key regexes, flag value types, UTC `savedAt`. The order follows `codec.ts`. The verdict `valid` is renamed `schema-ok` and documented as "route not replayed". Matrix triage step 3 now says to load the file in the app before routing to eh-runtime. A new test reads `save.ts` and fails if any mirrored constant or regex drifts. Regression tests cover R11 crafted input a (recomputed checksum with seq −5, seed −1, locale `xx`, extra key, bad flag key, missing `optionId`, string `activeMs`), each violation also tested alone, and crafted input d (20 000 decisions; 513 rejected, 512 accepted).
- **F6 (should-fix), fixed.** Untrusted strings (node id, key names, file path) are printed through `JSON.stringify`, truncated to 64 characters. A regression test with ESC/CR/LF in `nodeId` and a flag key confirms no raw control characters reach the output.
- **F1 (should-fix), fixed.** Artifact #6 §4 has a PROPOSAL row with the server-side order (idempotency-key lookup → revision precondition → write + backup → stored response → commit, one IMMEDIATE transaction). It cites eh-backend S3 and DR-eh-backend-05.
- **F4 (should-fix), fixed.** SKILL.md step 4, matrix row 11, DR-03 and artifact #6 §3 now say that a *rejected* `navigator.locks.request` also makes the tab a writer (`locks.ts:14`). They also say that the lock is never re-requested, so a reader tab must reload after the writer tab closes.
- **F3 (note), applied.** RT-3 / matrix row 6 now accept `quota` or `unavailable`, because an abort with a null `tx.error` rejects as `AbortError`.
- **F7 (note), fixed.** The CLI checks `statSync(file).size` before reading. An oversized file is `too-large` (exit 1), not a read error. The same pass fixed a pre-existing argument bug: without `--graph-hash`, the first positional argument was skipped.
- **F2 (note).** No change needed; R11 fixed it on their side.
- Test run: `node --test .claude/skills/eh-persistence/scripts/triage-save.test.mjs` → tests 8, pass 8, fail 0.
