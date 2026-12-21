---
type: scene-brief
owner: eh-story
scene_id: ""
status: draft            # draft | review | pending_core
labels_used: []          # every story fact below carries CANON | PROTOTYPE | PROPOSAL | INTERPRETATION | UNKNOWN
bible: ""                # path to the story bible this scene was checked against
---

# Scene brief · <scene id>

## 1. Brief
- Place and moment (story time):
- Graph position: entry node, choice node, branch lines, merge node. Lines after the merge may only state facts true on every incoming route.
- Point-of-view character and what she wants in this scene:
- What stands in her way:
- Value at start → value at end (for example trust → suspicion):
- What the player decides here, and what the choice label shows:
- What must stay ambiguous at the end (and until which gate):
- Facts this scene may assert (each with label and bible row):
- Facts this scene must not assert:

## 2. Beat sheet
A beat is one exchange of action and reaction. Every cell is required; "none" is allowed only in Cost with a reason.
| # | Want | Obstacle | Decision | Cost | Observable change (what the player sees or hears) | Lines |
|---|---|---|---|---|---|---|
| 1 | | | | | | |

## 3. Says / believes / withholds
| Variant | Says (on screen) | Believes (never on screen) | Withholds | Tell (gesture, silence, phrasing) | World truth |
|---|---|---|---|---|---|
| V1 | | | | | UNKNOWN |

## 4. Draft lines
Graph form: `speaker` is a cast id or `NAR` for narration (never empty), `text` is one line. There is no stage-direction or emotion field, so gesture lives in narration lines.
| Node | speaker | text |
|---|---|---|

## 5. Voice samples
Three lines per speaking character: calm, cornered, after a cost.

## 6. Exposition-removed test
1. Mark every line that explains a feeling, a motive or the past.
2. Delete them. Read what is left aloud, or in the game with Auto off.
3. A cold reader must still answer: what does she want, what is she avoiding, what did the choice cost.
4. The cold reader must NOT be able to answer the question listed under "must stay ambiguous".
| Removed line | Why it was exposition | Replaced by (gesture, object, silence, or nothing) |
|---|---|---|

Result: pass | fail, with the cold reader's answers.

## 7. Handoffs
- eh-continuity: merge lines, knowledge rows changed.
- eh-psyche: stats, items, memories touched.
- eh-theology / eh-existential: only if a line makes a doctrinal or philosophical claim.
