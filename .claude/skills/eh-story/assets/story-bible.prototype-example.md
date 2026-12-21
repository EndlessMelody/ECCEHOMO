---
type: story-bible
artifact: shared-1
owner: eh-story
consumers: [eh-continuity, eh-theology, eh-existential]
status: draft
content_version: "prototype-0"
graph_hash: "2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981"   # mock seed 42017; the mock has no story (§11)
updated: "2026-12-18"
---

# Story bible · PROTOTYPE example (Psyche working script)

**Nothing on this page is CANON.** No approved narrative canon exists in the repository (`docs/skills/shared/project-facts.md`, "Narrative canon status"). Every story row below is PROTOTYPE (taken from the uncommitted `src/content/psyche.ts`) or PROPOSAL (written by eh-story as an example). Use it to learn the form, not the plot.

## 1. Source of truth
| Kind of fact | Where it lives | Who may change it | Wins over |
|---|---|---|---|
| Story facts | nowhere yet: no committed canon doc | Core | n/a |
| Lines as shipped | `src/content/mock/graph.json` (generated, seed 42017, no story) | `scripts/mock.mjs` only | this bible, for what the player actually reads |
| Stats, items, memories | `src/content/psyche.ts` (WIP, PROTOTYPE) | the Glass UI session, then Core | this bible |
| Speaker display names | `src/ui/speakerName.ts:12-17` shows `SPK_n` as "Nhân vật n+1"; cast table pending Core (P-004 question 2) | Core | this bible |

## 2. Canon status register
| ID | Fact | Label | Approved in | Routes where true | Depends on |
|---|---|---|---|---|---|
| F-01 | The protagonist is called Eliora | PROTOTYPE | none (`psyche.ts:36`) | all | Core cast decision |
| F-02 | A brass key fits the chapel lock | PROTOTYPE | none (`psyche.ts:48`) | all | F-01 |
| F-03 | The key can be held, left on the altar, or spent in the lock | PROTOTYPE | none (`psyche.ts:47-51`, `q0`, `q1`) | held: q0.a; left: q0.b; spent: q0.a then q1.a | `psyche.ts`; verified by the R02 ledger (`.claude/skills/eh-continuity/assets/brass-key.ledger.json`) |
| F-04a | World: behind the chapel door are beeswax and an embroidered cloth (`psyche.ts:57`) | PROTOTYPE | none (`psyche.ts:55-58`) | all routes (what is behind the door does not depend on the route) | F-02 |
| F-04b | Knowledge: Eliora and the player learn F-04a | PROTOTYPE | none (`psyche.ts:67-70`) | q0.a then q1.a only; q0.b then q1.a hits the fallback and stays outside (`psyche.ts:71`) | F-03 |
| F-05 | Eliora has been inside the chapel before | UNKNOWN | none | n/a | Core; the hide-scene keeps this open on purpose |
| F-06 | Whose name is on the cloth, and whether "mẹ" is literal | UNKNOWN | none | n/a | Core |

## 3. Timeline
| ID | Story time | Event | Label | First shown at | Shown how |
|---|---|---|---|---|---|
| T-01 | before the game | Something happened in the chapel that Eliora does not talk about | PROPOSAL | hide-scene beat 2 | implied, never stated |
| T-02 | play, q0 | Eliora takes or leaves the key | PROTOTYPE | `q0` | chosen |
| T-03 | play, q1 | Eliora opens the door with the key, tries it locked, or kneels | PROTOTYPE | `q1` | chosen |
| T-04 | play, after q1.a | The memory "chapel" unlocks | PROTOTYPE | Psyche panel | **stated in UI text** (see §8 risk) |

## 4. Narrator reliability
| Voice | Speaker id | Access | Can it lie or be wrong? | Known distortions | Detection |
|---|---|---|---|---|---|
| Narration | `NAR` (non-empty, `isNarrator` matches it, `speakerName.ts:8`; an empty speaker fails `graph.ts:14`) | external only: what a camera and a nose could record | no lies; it may omit | never enters Eliora's head, so it cannot confirm or deny T-01 | n/a, by construction |
| Eliora | cast id pending | her own words | yes, she may lie, misremember or deflect | see §6 | gesture lines that contradict her words |
| UI notes (Psyche panel) | none | omniscient, authorial | no, but it can over-explain | `psyche.ts:57` names the mother outright | compare with §6 before shipping |

## 5. Character voice
### Eliora (PROPOSAL, built on PROTOTYPE name)
- Wants: to reach the chapel without being asked why.
- Avoids saying: "mẹ", "nhớ", any sentence that starts with "Hồi đó".
- Pronouns: "tôi" with strangers; a slip to "con" (child-to-elder) would be a tell and is reserved for a later payoff (P-02).
- Sentence habits: short declaratives; answers a question with a question or a physical fact.
- Returns to: cold metal, beeswax, thread, the weight of things in the hand.
- Deflection: names an object instead of a feeling.
- Never uses: abstract nouns for her own interior ("nỗi đau", "ký ức"). The UI may say "Ký ức"; she may not.
- Samples:
  1. Calm: "Ổ khóa này còn mới hơn cánh cửa."
  2. Cornered: "Anh hỏi cái cửa hay hỏi tôi?"
  3. After a cost: "Nó nặng hơn lúc nãy."

### Người canh cửa (placeholder interlocutor, PROPOSAL; no cast exists)
- Wants: to know whether she has a right to the key. Speaks in full sentences, uses "cô".

## 6. Knowledge and belief split
| Secret | World truth | Eliora believes | Eliora says | Eliora withholds | Player may know by | Ambiguous until |
|---|---|---|---|---|---|---|
| Was she in the chapel before? | UNKNOWN (F-05) | varies by variant (hide-scene V1–V3) | varies | varies | her hands, the beeswax line, not her words | Core approves T-01 |
| Whose name is on the cloth? | UNKNOWN (F-06) | not shown | nothing | everything | never in this chapter | Core |

## 7. Promises and payoffs
| ID | Promise | Planted at | Expected payoff | Routes that pay it | Routes that do not | Status |
|---|---|---|---|---|---|---|
| P-01 | The locked chapel door | before `q1` | what is inside | q0.a then q1.a | q0.b then q1.a (she tries the locked door: the promise is planted harder and still unpaid), q0.a then q1.b, q0.b then q1.b: the door stays a question; acceptable only if a later chapter returns to it | open |
| P-02 | Eliora never says "mẹ" | hide-scene | the first time she does, it costs her | none yet | all; a promise with no payoff route is a debt, list it for Core | open |
| P-03 | The beeswax smell | hide-scene beat 2 | the cloth smells of the same wax | q1.a | others: smell stays unexplained, keep it | open |

## 8. Spoiler gates
| Surface | Anchor | Must not reveal before | Current risk |
|---|---|---|---|
| Choice label | `graph.ts:25-29` | the chapel's contents | low: "Mở cửa nhà nguyện bằng chìa khóa" names an action only |
| Outcome label | `ReadingChoice.tsx:10`, `psyche.ts:68-71` | same | low |
| Backlog | `ReadingPanels.tsx:22-24` shows every narration line | n/a: everything already read | the log rereads the gesture lines; they must survive a second reading |
| Save excerpt | `SaveLoadDialog.tsx:146` | the chapel's contents | medium: an excerpt from the memory line would show in the slot list |
| Psyche panel note (memory) | `psyche.ts:57` "…một tấm khăn thêu tên mẹ." | F-06 | **high**: the panel states what the scene withholds. Ask Core (Q-02) |
| Psyche panel note (item, `held`) | `psyche.ts:48` "…Vừa với ổ khóa nhà nguyện." | the key-to-chapel link, before the threshold scene or `q1` shows it | medium: visible right after q0.a, so the player may already know the key fits; scenes before `q1` must not play that as a surprise |
| Any future `given` item note | none yet (PROPOSAL state, see R02 review of the threshold scene) | who holds the key | must be written together with the state, by eh-psyche |

## 9. Doctrine, belief and argument handoffs
| Line or scene | Claim type | Hand to | Status |
|---|---|---|---|
| q1.b "Quỳ xuống cầu nguyện" with fides +1 | character act read as faith; also a stat. "Faith is not a universal moral score" | eh-theology, eh-psyche | open |
| Hide-scene: is hiding a memory a lie or a choice of who to be? | character's freedom and responsibility | eh-existential, only if the scene argues it | not in scope yet |

## 10. Open questions for Core
| ID | Question | Blocks | Asked on |
|---|---|---|---|
| Q-01 | Is Eliora's name and the key/chapel premise accepted as canon, or only a demo script? | every CANON row | not asked |
| Q-02 | Should the Psyche memory note name the mother (a) as now, (b) say "một tấm khăn thêu một cái tên", or (c) stay locked text until the story reveals it? | §8 high risk | not asked |

## 11. Change log
| Date | Rows | Label change | By | Approved by |
|---|---|---|---|---|
| 2026-12-18 | all | created as PROTOTYPE example | eh-story (R01) | none |
