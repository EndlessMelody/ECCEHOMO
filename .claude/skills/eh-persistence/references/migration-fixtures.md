# Migration fixtures plan: SaveV1 → hypothetical v2

**PROPOSAL, test data only.** SaveV1 is not being changed. Nothing here is implemented; `codec.ts:47-50` rejects every `schemaVersion > 1` today. Use this plan when Core ACCEPTs a real schema change.

## Hypothetical v2 (illustration)
A realistic, minimal example:
- v2 renames nothing, adds `run.checkpointSeq: number[]` (seqs of choice checkpoints, DESIGN `checkpoints`) and requires `schemaVersion: 2`.
- Step `v1ToV2(body)` = `{ ...body, schemaVersion: 2, run: { ...body.run, checkpointSeq: body.run.decisions.map(seqOfDecision) } }` where `seqOfDecision` comes from `verifyRun` (`restore.test.ts:120-123` shows `q0:b` → seq 20). Derived, so no information is invented.

## Rules the fixtures must prove
1. **Pure, sequential steps.** `migrations: Record<number, (b: unknown) => unknown>`; read path runs `v → v+1` until current, then the strict schema. No step skips a version.
2. **Checksum belongs to the stored version.** Verify `sum` against the canonical body *as stored* (v1) before migrating; the migrated body gets a new sum only when written.
3. **Never rewrite on read.** Loading a v1 row in a v2 build changes no row (non-destructive; §10 "giữ nguyên save gốc"). The upgraded row is written on the next normal commit; the v1 row goes to `saveBackups` in the same transaction.
4. **No downgrade.** A v1 build reading a v2 row returns `future-schema` and keeps it (§13.6).
5. **Portable files.** Import accepts v1 and v2; export writes the current version only.
6. **DB_VERSION is independent.** A body-only change does not bump `DB_VERSION`; adding `checkpoints` store would, with a cumulative `if (oldVersion < 2)` branch.

## Fixture set (synthetic, seed 42017, graph hash from CLAUDE.md)
| ID | Input | Build | Expected |
|---|---|---|---|
| M01 | v1 row at `q0`, seq 20, no decisions | v2 | valid; migrated `checkpointSeq: []`; store unchanged after load |
| M02 | v1 row at `b0.0`, seq 21, `[q0:b]` | v2 | valid; `checkpointSeq: [20]`; decisions identical |
| M03 | v1 row, checksum tampered | v2 | `corrupt` (checksum checked before migration) |
| M04 | v2 row | v1 (current code) | `future-schema` version 2; row kept (already covered by `store.test.ts`) |
| M05 | v1 row, then commit in v2 | v2 | `saves` holds v2, `saveBackups` holds the exact v1 row |
| M06 | v1 portable file | v2 import | accepted into empty slot only; conflict if slot revision moved |
| M07 | v1 row whose step throws (e.g. path fails replay) | v2 | `corrupt`, row kept, Continue falls back |
| M08 | v2 row with unknown extra field | v2 | `corrupt` (strictObject) |
| M09 | quota during first v2 commit | v2 | v1 row and old backup unchanged (row 6 of the matrix) |

Store fixtures as builders in the test file (like `store.test.ts:13-16`), not as committed JSON copies of player data. Generate sums with `canonicalJson` + `sha256Hex`.

## Where tests go
`src/storage/migrate.test.ts` (new, vitest) for M01–M08 on `MemorySaveStore`; M05 and M09 also in `tests/e2e/save-resilience.spec.ts` because only real IDB proves the single-transaction rollback.

## IndexedDB upgrade checklist (for the DB v2 that may come with it)
- `upgrade(db, oldVersion, newVersion, tx)` branches cumulative; never `deleteObjectStore` a store with player data without a prior export path.
- Upgrade transaction is exclusive and versionchange-mode only (R12-S01 §2.7.3); keep it fast, no network.
- Wire `blocked` and `blocking` to UI before shipping (matrix rows 8–9).
- Data copy during upgrade: if the old store is deleted, do it only after the new store is written in the same upgrade transaction (Chrome blog advice on strict durability for migrations, R12-S07).
