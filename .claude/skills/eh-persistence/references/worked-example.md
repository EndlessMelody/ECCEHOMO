# Worked example: restore twice, then a full disk

Subject touches the **PROTOTYPE** Psyche script (`Eliora`, `brass-key`, `fides/voluntas/memoria` in `src/content/psyche.ts`). None of it is canon; it is used only because it makes duplication visible.

Jargon: **restore** = the reducer's `RESTORE` command after Load/Continue/Quick load. **Projection** = a value computed from stored facts (here, decisions) instead of stored itself. **Atomic transaction** = all writes happen or none do. **Lease** = the profile's record of which tab+epoch may write.

## Scenario A · "Restore twice gives two keys"
A developer adds a `brass-key` counter to the Psyche panel and wants it to "survive reloads".

### Rejected version
Persist the item in the save: on every save write `run.flags.brass_key_count = n`; on restore, `items.count += flags.brass_key_count` "so the player keeps what they had".
- Problems: (1) `flags` is always `{}` today and is dropped on restore (`persistence.ts:144, 257`), so the change silently needs a schema review; (2) `+=` is not idempotent: Quick load twice at `q1` gives count 2, a duplicated key; (3) stored count and decisions can disagree (`q0:b` = key left, but flag says 1).

### Improved version
Do not persist. `derivePsyche(rules, decisions)` (`src/app/psyche.ts:34`) recomputes items from `run.decisions` on every view. Restore replaces decisions (not appends), so any number of restores gives the same projection.

### Observable difference
Rejected: after Quick save at `q1` (decisions `[q0:a]`), choosing `q1:a` (key spent), then Quick load twice → panel shows 2 keys. Improved: panel shows exactly one `brass-key`, state `held`; memory `chapel` locked; decisions `[q0:a]`.

### Test (run 2026-12-18 as a temporary vitest probe, OBSERVATION: 3/3 passed)
```ts
s.dispatch({ type: 'QUICK_SAVE' }); await s.idle()            // at q1, decisions [q0:a]
s.dispatch({ type: 'CHOOSE', at: at(s), optionId: 'a' })       // spend key
const rows = structuredClone([...store.saves]), backups = structuredClone([...store.backups])
s.dispatch({ type: 'QUICK_LOAD' }); await s.idle(); const first = snapshot(s)
s.dispatch({ type: 'QUICK_LOAD' }); await s.idle(); const second = snapshot(s)
expect(second).toEqual(first)                                  // decisions, history, key list, node
expect(first.keys).toEqual([expect.objectContaining({ count: 1, state: 'held' })])
expect([...store.saves]).toEqual(rows); expect([...store.backups]).toEqual(backups)
```
Proposed home: `src/app/psyche.test.ts` next to "save → use key → restore" (line 84). Note the CHOOSE after the quick save also triggers an autosave into `auto-*`, so compare after it settles (the probe snapshots rows after `idle()` — keep that ordering).

## Scenario B · Quota failure must keep the last valid save
Second failure scenario. A developer "improves safety" by writing the backup first in its own transaction, then the new row.

- **Rejected:** `tx1: saveBackups.put(current)` commits; `tx2: saves.put(new) + profile.put` fails with `QuotaExceededError`. Data is still safe here, but a later successful retry overwrites the backup with the row it just backed up, and a crash between tx1 and tx2 leaves `saveBackups` newer than intent. Worse variant seen in reviews: `saves.put` first, backup second — quota on the backup leaves the new row without its predecessor.
- **Improved (current code):** one transaction (`idb.ts:80-103`); W3C abort rule rolls back all three puts (R12-S01).
- **Observable difference:** after a failed Quick save at `m0.1`, `readSaves(page)` returns rows, backups and profile byte-equal to before; status "Phiên này chỉ lưu tạm"; export file has `nodeId: m0.1, seq: 1` (e2e S09).
- **Test gap:** S09 throws synchronously from `put`. A real quota error usually arrives as a transaction abort at commit. Add: patch `IDBTransaction.prototype` so `oncomplete` never fires and `abort()` is called with `error.name = 'QuotaExceededError'`, or fill quota in a Chromium profile with a small `--storage-quota` (UNKNOWN whether Playwright exposes one; calibrate). Expected result identical to S09.
- **Also observed:** `saveBackups` keeps one generation; after 3 quick saves the backup is revision 2 (probe). It is not a backup history and not reachable from the UI (`readBackup` has no caller).

## When to avoid the technique
Do not derive from decisions when the value depends on something not replayable: wall-clock time, real randomness, or a content rule set that changed between builds. Then persist the input (seed, timestamp captured once) with a schema change, or tie the rules to `contentVersion` and treat a mismatch like `graph-mismatch`. Also avoid a transaction around Web Storage writes: `localStorage` has no transactions; keep settings out of the save transaction instead of pretending.

## Contradictory evidence
- Chrome says strict durability still has a small power-loss window (R12-S07); W3C says strict means committed only after storage confirms (R12-S01). Same rank (primary/vendor); keep both: claim "strict reduces, does not eliminate" and keep export as the last resort.
- §10 lists `profile` as holding settings and consent; code keeps them in `localStorage`. Code wins (ranking rule 1); record as drift in [schema-map.md](schema-map.md), ask Core only if a change depends on it.
