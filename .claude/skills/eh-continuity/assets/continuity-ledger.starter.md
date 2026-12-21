# Continuity ledger · <chapter or scene id>

Shared artifact #2 · owner eh-continuity · consumers: eh-story (rewrites), eh-psyche (item rules), eh-verification (regression tests).
Canon status of this ledger: <PROTOTYPE | CANON (Core ref) | mixed, see column>.
Graph: <mock seed / content version> · Join(s) checked: <node ids>.
Machine copy: `<name>.ledger.json` (format: `../references/ledger-format.md`). Check: `node .claude/skills/eh-continuity/scripts/check-ledger.mjs <name>.ledger.json`.

## 1. Event ledger
One row per event that changes an item, a memory, a relationship or what someone knows.

| Event | Node:option | Route(s) | Prerequisites | Actor knowledge before → after | Inventory delta | Witness | Reveal timing (player) | Merge condition (which join, what survives) | Contradiction severity if a later line ignores it | Label |
|---|---|---|---|---|---|---|---|---|---|---|
| E01 | | | | | | | | | critical / major / minor / style | |

## 2. Routes into each join
| Join | Route | Choices on the path | State at the join (key facts only) |
|---|---|---|---|
| | | | |

## 3. Knowledge matrix (at join <id>)
| Fact | World truth | Character belief / knowledge | Speaker knowledge | Player knowledge (shown where) | Safe shared wording |
|---|---|---|---|---|---|
| | | | | | assert / guard / do not assert |

## 4. Shared lines
| Line id | Join | Text | Presupposes (asserts) | Guard | Checker result | Verdict (PASS / GUARD / REWRITE / MOVE) |
|---|---|---|---|---|---|---|
| | | | | | | |

## 5. Counterexample kept
<Rejected line, the route on which it fails, file `<name>.counterexample.json` (must exit 1).>

## 6. Open questions for the author / Core
- <One targeted question per UNKNOWN that changes a verdict.>
