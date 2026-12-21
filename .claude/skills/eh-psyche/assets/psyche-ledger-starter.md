# Psyche ledger · <scene or chapter>   (status: draft | reviewed | accepted by Core)

Rules file and commit: `<path>@<sha>` · Graph: seed `<n>`, hash `<sha256>` · Canon status: CANON | PROTOTYPE
Author intent source: <Core doc / author note / UNKNOWN>

## 1. Stat glossary (one row per stat touched)
| Stat | Domain | Bound | Triggers (node:option → delta) | Meaning for the character, high / low (both with a cost) | Feedback (where shown, before or after choice) | Reversal | Restore invariant | Not |
|---|---|---|---|---|---|---|---|---|
| <id> (<label>) | int 0..<max>, base <b> | clamp per step | <q:x +n> | <high costs …> / <low costs …> | <panel, rail, offers> | <in-run / load> | value = fold of saved decisions, same rules build | <what it must never be read as> |

## 2. Memories and flags
| Memory | States | Trigger | Feedback | Reversal | Restore invariant |
|---|---|---|---|---|---|
| <id> | locked → unlocked | <q:x when …> | <tab, note> | <none / …> | unlocked ⇔ trigger in saved decisions |

## 3. Item transition table (`∅` = not yet met)
| Item | From | Trigger | To | Other effects | Legal? |
|---|---|---|---|---|---|
| <id> | ∅ | <q:x> | <state> | <deltas> | yes |
| <id> | <final state> | any rule | <earlier state> | — | **no (resurrection)** |
| <id> | any | load a save | projection of that save | — | replacement, not a transition |

Every `requires` names the held state and has a `fallback` with its own label: <list>.

## 4. Item ledger (routes and reloads)
| Case | Steps | Bag (state × count) | Stats | Memory | Evidence (test / code line) |
|---|---|---|---|---|---|
| Keep | | | | | |
| Leave | | | | | |
| Spend | | | | | |
| R1 save → spend → load | | | | | |
| R2 save after spend → load | | | | | |
| R3 autosave at the choice → spend → load | | | | | |
| R4 load another route | | | | | |
| R5 rules changed between save and load | | | | | |

## 5. Intent vs number register
| Option | Intent (whose perspective, one line) | Numbers | Same numbers as another option? | Moral-score risk (M1–M5) |
|---|---|---|---|---|
| <q:x> | | | | |

## 6. Export to eh-game-theory (shared artifact #3 Decision model)
| Option | Visible before choosing | Precondition | Delta vector (F, V, M…) | Item pre → post | Memory | Sum of deltas (for replay-optimiser check only) |
|---|---|---|---|---|---|---|
| <q:x> | <offer label> | <requires> | | | | |

## 7. Audit
Command: `node .claude/skills/eh-psyche/scripts/audit-psyche.mjs --transitions <file>` → <ok / failures>
Open questions for Core: <one line each>
