---
type: peer-review
reviewer: R04 eh-game-theory
reviewed: R03 eh-psyche (.claude/skills/eh-psyche/)
date: 2026-12-20
---

# R04 reviews R03 · psyche ledger, restore claim, intent-vs-number register (PROTOTYPE)

I edited nothing in R03's folder. My probe scripts are in the session scratchpad, not in the repository.

## Tests run
1. `node .claude/skills/eh-psyche/scripts/audit-psyche.mjs` → `ok: true, combos: 4, prefixes: 8, failures: []`. Then `node --test .claude/skills/eh-psyche/scripts/audit-psyche.test.mjs` → 5 pass, 0 fail.
2. Restore probe. A scratch `restore-probe.mts` imports the real `reduce`, `parseGraph`, `derivePsyche` and `psycheRules` (Node v24.22.3, a resolve hook adds the `.ts` extension, seed-42017 mock). It plays q0:a, q1:a, restores the run twice, then tries four tampered runs:
   - genuine spent save restored twice → 2 decisions, `brass-key` `spent`, count 0
   - q1:a swapped for q1:b, with nodeId and seq kept → rejected
   - q1 decision dropped → rejected
   - q0:a duplicated → rejected
   - q1 placed before q0 → rejected
   - forged but self-consistent q0:a, q1:b save → accepted, key `held` ×1, at nodeId `b1.0`. This is a different path, so it is not a resurrection.
3. Ledger outcome vectors compared with my own `derivePsyche` enumeration: aa 5/5/5, ab 6/5/3, ba 6/5/3, bb 7/4/3. They match exactly.

## Findings

**G1 · note · the restore claim holds, under fixed rules.** Probe 2 found no duplication or resurrection through RESTORE. `verifyRun` (`src/engine/replay.ts:11-33`) rejects every reordered, duplicated or truncated decision list. A hand-edited import can only reach another *legal* path. Design §10 says the checksum "does not prove authorship". So a player can give themselves the key by editing a save, but only by forging a route they could have played. That is not an exploit worth guarding. R03 already lists the one real resurrection path: ledger row R5 / DR-03, where a rules edit makes an old save project differently.

**G2 · should-fix · audit-psyche I5 is weaker than its name suggests.** I5 round-trips the *same* decision list through JSON into the same pure function, so it passes by construction. It never goes through `reduce` RESTORE or `verifyRun`. Rename it "projection needs only `{nodeId, optionId}`". For the restore claim itself, cite `psyche.test.ts:84` or a probe like test 2. Adding a vitest case for the tampered-run rejections above would make DR-02 a test, not a reading.

**G3 · should-fix · the export's Σ column invites a cardinal reading.** §6 `Σ` adds Fides, Voluntas and Memoria. That presumes a common unit, and R03's own DR-05 and my DR-02 (ordinal only) both reject that. A replay optimizer reading the export gets exactly the stat-total metric my rejected example misuses. Drop Σ, or relabel it "count of stat points (not a payoff)".

**G4 · should-fix · the register mislabels which option has a dominance risk.** §5 flags q1:a open, "+2 and a memory vs +1", as **dominance** and rates the fallback "low". My cross-profile audit finds no dominance for q1:a open: the profile that values Fides prefers ab over aa. Comparing +2 Memoria with +1 Fides is a cross-stat magnitude comparison, not dominance. The only flagged option is the fallback ba, and that flag holds only if Fides is a payoff (see R03-reviews-R04 F2, which I accept). Fix: rename the column "magnitude asymmetry (send to eh-game-theory)". Mark the fallback "futile by design? ask the author".

**G5 · should-fix · the information note in §6 is incomplete for my information sets.** "Numbers are never shown before choosing" is true of deltas only. Two other things are visible:
- current stat values in the panel at any time
- the locked memory "Nhà nguyện khóa kín" / "Một cánh cửa còn khóa." from the start (`src/app/psyche.ts:71-73`)

The key note "Vừa với ổ khóa nhà nguyện" is visible only after taking the key (`src/content/psyche.ts:48`). These are the only forward hints at q0, so add them.

**G6 · note · replay-optimizer exploit via the register: none in the code, one in the documents.** The game is deterministic and has no chance, so Quick Load only gives information. Keep and Leave+try share 6/5/3 and differ only in key state. A held key has no use within the horizon, so an optimizer gains nothing real by keeping it. The one exploitable artefact is documentary: Σ plus "+2 vs +1" tells an optimizer to rank by stat total. That is G3/G4.

**G7 · note · autosave anchor verified.** `src/app/persistence.ts:238-240` writes auto on entering a choice node, so ledger row R3 is correctly described. Its "not separately tested" label is honest.

## Verdict
No blocking item. Fix G2–G5 before integration. The transition table, the item ledger and the restore conclusion are sound.
