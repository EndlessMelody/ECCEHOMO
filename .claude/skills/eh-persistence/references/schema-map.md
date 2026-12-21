# Schema map (IndexedDB `eccehomo`, Web Storage, DESIGN SQLite)

Verified 2026-12-18 against `feat/p-005-living-cathedral` @ `7169d9c` plus working tree. Code wins over this page; re-check line numbers before quoting.

## IndexedDB database `eccehomo`, version 1 (FACT)
Source: `src/storage/idb.ts:8-10, 44-51`. Created in `upgrade(db, oldVersion)` under `if (oldVersion < 1)`.

| Store | keyPath | Indexes | Row schema | Written by | Read by | Status |
|---|---|---|---|---|---|---|
| `saves` | `slot` | `byWriteSeq` on `writeSeq` (created, **not queried**: `pickContinue` scans in memory, `selectors.ts:59-64`) | `StoredSlot{slot,revision,writeSeq,savedAt,sum,body}` (`save.ts:62-69`); `body` is `SaveBody` (unknown until decoded) | `commit` | `load` (getAll) | FACT |
| `profile` | `profileId` (`'default'`) | none | `Profile{profileId,writeSeq,autoCursor,continue,leaseId}` (`save.ts:73-79`) | `commit`, `point` | `load`, `commit`, `point` | FACT |
| `saveBackups` | `slot` | none | the previous `saves` row of that slot, raw, possibly invalid (`commit.ts:46`) | `commit` (same tx) | `readBackup` only; **no UI caller** (grep 2026-12-18) | FACT |
| `checkpoints` | `[runId, seq]` | — | state before each choice, max 30 per run | — | — | DESIGN §10, not created |
| `read` | `[contentVersion, locale, nodeId, textHash]` | — | read lines | — | — | DESIGN §10; today read history is in Web Storage (`READ_HISTORY_KEY`, `main.tsx:28`) |
| `history` | `[runId, seq]` | — | backlog lines, max 200 | — | — | DESIGN §10, not created |
| `outbox` | `eventId` | — | consented telemetry queue | — | — | DESIGN §10, not created; API side in [../../eh-backend/assets/api-contract-completions.md](../../eh-backend/assets/api-contract-completions.md) |

Drift between design and code (FACT): §10 says `profile` holds settings, locale, consent and kept runs. The code's `Profile` holds only write order, auto cursor, Continue pointer and lease. Settings live in `localStorage` (`src/storage/preferences.ts`). Any proposal that moves settings into IDB is a DB v2 change.

## Transactions (FACT)
| Operation | Stores | Mode | Durability | Notes |
|---|---|---|---|---|
| `load` | saves, profile | readonly | default | `idb.ts:68-70` |
| `commit` | saves, profile, saveBackups | readwrite | `strict` | `idb.ts:80`; backup put → saves put → profile put; any throw aborts all |
| `point` | saves, profile | readwrite | `strict` | `idb.ts:119`; writes profile only |
| `readBackup` | saveBackups | readonly (idb `db.get`) | default | `idb.ts:137` |

## Slot keys (FACT, `save.ts:12-16`)
16 keys: `manual-01`..`manual-12`, `quick`, `auto-0`..`auto-2`. `SlotId` regex rejects anything else; `readSlots` ignores rows with other keys (`selectors.ts:31-33`), it does not delete them.

## Identity and version fields in a save body (FACT)
`schemaVersion` literal 1, `buildId`, `contentVersion` (SaveToken), `graphHash` (64 hex), `seed`, `locale`. `run.flags` is always written as `{}` (`persistence.ts:144`) and is not passed to `RESTORE` (`persistence.ts:257`). `run.decisions` is the only story state; PROTOTYPE psyche is derived from it (`src/app/psyche.ts:1-3`).

## Web Storage (FACT)
`localStorage` via `WebStoragePreferences` (settings key `PREFERENCES_KEY`, read history `READ_HISTORY_KEY`). Not transactional, synchronous, write failure returns `false` (`preferences.ts:27-35`). Not part of SaveV1, not exported.

## DESIGN SQLite (§14), never on this checkout (`server/` does not exist)
One table `completions(event_id TEXT PRIMARY KEY, build_id, mode CHECK, active_seconds CHECK, received_at)` + index `ix_received`. No foreign keys, so `PRAGMA foreign_keys` is irrelevant until a second table references another. Saves are never stored server-side (§14). A save-sync table is a PROPOSAL only: see [../../eh-backend/assets/api-contract-save-sync-PROPOSAL.md](../../eh-backend/assets/api-contract-save-sync-PROPOSAL.md).

## What changes need which version bump
| Change | `DB_VERSION` | `schemaVersion` | Proposal |
|---|---|---|---|
| New store or index | +1, new `if (oldVersion < N)` branch | no | yes |
| New field in body | no | +1 with migration step | yes |
| New `SaveError` code or message | no | no | no (review only) |
| Querying `byWriteSeq` | no | no | no |
| Removing a store | +1; keep data exportable first | no | yes, and Core sign-off |
