---
type: event-trace            # shared artifact #9 (master-prompt-kit §E): one owner, named consumers
owner: eh-verification
consumers: [eh-psyche, eh-continuity, eh-runtime, eh-persistence, eh-vn-ui]
event: ""                    # nodeId/optionId of the accepted narrative event
fixture: { seed: 42017, graphHash: "", mask: null, seq: null }
status: draft                # draft | anchored | tested
---

# Event trace · <nodeId>/<optionId> · <what the player did>

One row per hop. A hop is "anchored" only when the Anchor column names a file:line that was read, and "tested" only when the Test column names a test that was run (with the run id in Evidence). Leave a cell as UNKNOWN rather than guessing.

| # | Hop | Input → output | Anchor (file:line, symbol) | Invariant that must hold | Test that checks it | Evidence (artifact, what it cannot prove) |
|---|---|---|---|---|---|---|
| 1 | Accepted command | | | | | |
| 2 | Pure reduction | | | | | |
| 3 | Derived projection | | | | | |
| 4 | View / presentation | | | | | |
| 5 | Save commit | | | | | |
| 6 | Restore | | | | | |
| 7 | Re-projection after restore | | | | | |
| 8 | Evidence | | | | | |
| 9 | Regression test | | | | | |

## Counterfactual rows
For each branch that should *not* produce the outcome (other option, missing prerequisite, stale stamp, load before/after), one line: input, expected difference, test.

## Breaks to look for
Where can the chain duplicate, lose or reorder the event? (double click, replayed stamp, autosave racing a load, projection cached across runs, persisted derived state drifting from decisions)

## Done when
Every hop anchored; every invariant has a test; at least one test executed with recorded output; known gaps listed as PROPOSAL.
