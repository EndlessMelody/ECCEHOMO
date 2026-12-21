---
type: story-bible
artifact: shared-1
owner: eh-story
consumers: [eh-continuity, eh-theology, eh-existential]
status: draft            # draft | pending_core | accepted
content_version: ""      # bump when any CANON row changes; read-marks key on textHash (§9)
graph_hash: ""           # sha256 of the graph this bible was checked against
updated: ""
---

# Story bible · <project or chapter>

Every row carries one label: CANON (approved by Core in a committed doc, give the path), PROTOTYPE (working script, may change), PROPOSAL (needs Core), INTERPRETATION (a reading others may dispute), UNKNOWN (say what would settle it). Labels are defined in `docs/skills/shared/decision-record.md`. A row without a label fails review.

## 1. Source of truth
| Kind of fact | Where it lives | Who may change it | Wins over |
|---|---|---|---|
| Story facts | | Core | |
| Lines as shipped | | | |
| Stats, items, memories | | | |
| Speaker display names | | | |

Rule: if the graph or code disagrees with this bible, the code is what the player sees; file the disagreement under §8, do not silently edit either.

## 2. Canon status register
| ID | Fact (one sentence) | Label | Approved in (path) | Routes where true | Depends on |
|---|---|---|---|---|---|
| F-01 | | | | | |

## 3. Timeline
Story time = when it happened in the world. Discourse time = when the player learns it. Keep both.
| ID | Story time | Event | Label | First shown at (node or scene) | Shown how (said, shown, implied, never) |
|---|---|---|---|---|---|
| T-01 | | | | | |

## 4. Narrator reliability
| Voice | Speaker id | Access (external, limited to X, omniscient) | Can it lie or be wrong? | Known distortions | How the player can detect it |
|---|---|---|---|---|---|
| Narration | | | | | |

## 5. Character voice
One block per speaking character.

### <Character> (label)
- Wants (scene-independent):
- Avoids saying:
- Pronouns used for self and for others, and what a shift means:
- Sentence habits (length, questions, imperatives, fragments):
- Concrete senses or objects she returns to:
- Deflection habits (how she hides):
- Words she never uses, and why:
- Three sample lines (calm, cornered, after a cost):
  1.
  2.
  3.

## 6. Knowledge and belief split
Fill one row per secret. eh-continuity owns the full ledger; this table is the story-side summary.
| Secret | World truth (label) | Character believes | Character says | Character withholds | Player may know by | Must stay ambiguous until |
|---|---|---|---|---|---|---|
| | | | | | | |

## 7. Promises and payoffs
A promise is anything that makes the player expect a later answer (an object, a locked door, a refused question).
| ID | Promise | Planted at | Expected payoff | Routes that pay it | Routes that do not, and why that is fine | Status |
|---|---|---|---|---|---|---|
| P-01 | | | | | | open |

## 8. Spoiler gates
Every surface below can show text out of scene order. List what must not appear there before the gate opens.
| Surface | Repository anchor | Must not reveal before | Current risk |
|---|---|---|---|
| Choice label | `src/contracts/graph.ts` ChoiceOption.label | | |
| Outcome label under a choice | `src/ui/ReadingChoice.tsx` | | |
| Backlog | `src/ui/ReadingPanels.tsx` | | |
| Save slot excerpt | `src/ui/SaveLoadDialog.tsx` | | |
| Psyche panel notes | `src/content/psyche.ts` | | |

## 9. Doctrine, belief and argument handoffs
| Line or scene | Claim type (character belief, invented ritual, scripture quoted, philosophical argument) | Hand to | Status |
|---|---|---|---|
| | | eh-theology / eh-existential | |

## 10. Open questions for Core
| ID | Question (one decision, options listed) | Blocks | Asked on |
|---|---|---|---|

## 11. Change log
| Date | Rows changed | Label change | By | Approved by |
|---|---|---|---|---|
