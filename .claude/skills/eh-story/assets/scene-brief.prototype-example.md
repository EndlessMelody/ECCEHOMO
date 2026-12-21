---
type: scene-brief
owner: eh-story
scene_id: "proto-chapel-threshold"
status: draft
labels_used: [PROTOTYPE, PROPOSAL, UNKNOWN, INTERPRETATION]
bible: ".claude/skills/eh-story/assets/story-bible.prototype-example.md"
---

# Scene brief · Ngưỡng cửa nhà nguyện (PROTOTYPE example)

**Not canon.** Eliora, the brass key and the chapel come from the uncommitted working script `src/content/psyche.ts` (PROTOTYPE). The keeper is a placeholder written for this example (PROPOSAL). No line below states what happened in the chapel; that stays UNKNOWN (bible F-05, F-06).

## 1. Brief
- Place and moment: outside the locked chapel, after `q0` and before `q1`, **only on the route where Eliora took the key** (`psyche.ts:63`, q0.a → `brass-key: held`). PROTOTYPE.
- Placement constraint (revised after R02 review #2): L2 and L6 presuppose `held` and are false on q0.b. The graph has no conditional text (`src/contracts/graph.ts:12-29`), so the scene cannot sit in the shared block after the q0 merge (mock `m1.0…m1.19`). It must live **inside branch q0.a**, before that branch rejoins. The mock gives a branch only 5 lines and no inner choice (`scripts/mock.mjs:26-32`), so this scene needs a real chapter graph; its node ids below are PROPOSAL.
- Graph position (PROPOSAL): inside branch q0.a → scene lines → inner choice `c` (two options) → branch lines → inner merge M1 → still inside q0.a → q0 merge → q1. The inner merge may state only what is true on both inner branches; nothing in the scene may survive past the q0 merge unless it is true on q0.b too.
- POV and want: Eliora wants to reach the door without being asked why.
- Obstacle: a keeper stands at the door and asks whether she has been inside before.
- Value: guarded → exposed (she ends the scene having shown more than she said).
- Player decision: who opens the door. Labels name actions, not motives.
- Must stay ambiguous: whether Eliora has been inside before, and what she remembers. Gate: Core approves timeline row T-01.
- May assert: she holds a key (PROTOTYPE, route q0.a); the door is locked (PROTOTYPE); the air smells of beeswax (PROPOSAL, sets up bible P-03).
- Must not assert: her mother, a death, a past visit, the name on the cloth, that she is lying.

## 2. Beat sheet (spine shared by all three variants)
| # | Want | Obstacle | Decision | Cost | Observable change | Lines |
|---|---|---|---|---|---|---|
| 1 | Pass without talking | The keeper blocks the door | Show the key instead of explaining | Admits she holds it; the keeper now has a reason to ask | Narration: she opens her hand, the key on her palm | L1–L2 |
| 2 | Keep the past closed | The question "Cô từng vào đây chưa?" | Answer as variant V1, V2 or V3 (author picks one) | V1 a denial on record; V2 an admission of doubt; V3 a refusal the keeper notices | Her line plus one tell in narration | L3–L5 |
| 3 | Not be affected by the room | Beeswax smell through the gap under the door | Stay where she is | Her hand gives her away | Narration: her fingers close on the key | L6 |
| 4 | Keep control of the door | The keeper offers to open it | **Player choice:** go up to the lock herself, or step back and leave the door for now | Going up: she must touch the lock. Stepping back: the keeper sees her retreat; the question stays open | Branch lines B-a / B-b | L7, choice |
| 5 | (merge) | none | none | none: merge lines only restate common facts | "Cánh cửa vẫn đóng." true on both inner branches; the key stays `held` on both | M1 |

Neither option changes an item, stat or memory: the key is `held` on both inner branches, so `q1` still offers "Mở cửa nhà nguyện bằng chìa khóa" correctly (`psyche.ts:27-32`, `:67-71`). An earlier draft let her **hand the key to the keeper**. It was withdrawn (R02 review #1, blocking): `psyche.ts` has no such state, `derivePsyche` would still report `held` (`psyche.ts:51`), the Psyche panel would say the key is cold in her palm (`:48`), and `q1` would offer to open the door with a key she no longer has. Reintroducing it needs eh-psyche to define a `given` state with transitions and a `q1` fallback first (PROPOSAL for Core).

## 3. Says / believes / withholds (the hard test)
World truth for all three: **UNKNOWN**. No variant tells the player which is true; each only changes what the player can infer about Eliora.
| Variant | Says | Believes (never on screen) | Withholds | Tell | What the player can infer, and cannot |
|---|---|---|---|---|---|
| V1 Denial | "Chưa. Chưa bao giờ." | She has stood in this room before | That the smell is familiar | She answers before the keeper finishes the question | Can: she wanted the question to end. Cannot: whether the denial is false or simply tired |
| V2 Hedge | "Có thể. Hồi nhỏ người ta dắt tôi đi nhiều nhà nguyện lắm." | She is not sure the memory is hers and not a story she was told | The one detail she is sure of (a colour of thread) | Her thumb counts the key's teeth one by one | Can: she is weighing something. Cannot: whether "người ta" were family, or whether this chapel was one of them |
| V3 Turn | "Ai còn thắp nến ở đây?" | Saying it aloud would make it true | That she has an answer at all | A narration line where she does not reply | Can: she will not answer. Cannot: why |

V2's "người ta dắt tôi đi" is a **character claim**, not a fact; she may be wrong or lying (bible §4: Eliora can lie or misremember).

## 4. Draft lines (Vietnamese, graph form)
`NAR` is narration (`isNarrator`, `src/ui/speakerName.ts:8`). `ELI` and `KEEPER` are placeholder ids; the cast table is pending Core (P-004 question 2), so today they would show as numbered labels.

| Node | speaker | text |
|---|---|---|
| L1 | NAR | Người canh cửa không tránh sang bên. |
| L2 | NAR | Eliora xòe bàn tay. Chiếc chìa khóa đồng nằm giữa lòng tay, xỉn màu ở răng. |
| L3 | KEEPER | Cô từng vào đây chưa? |
| L4 | ELI | *(variant line, see below)* |
| L5 | NAR | *(variant tell, see below)* |
| L6 | NAR | Mùi sáp ong lọt qua khe cửa. Ngón tay cô khép lại quanh chìa khóa. |
| L7 | KEEPER | Để tôi mở cho cô. |
| choice | a: "Bước lên ổ khóa" · b: "Lùi lại, để cửa đóng" | |
| B-a1 | NAR | Cô bước lên bậc cuối, chạm vào ổ khóa rồi rụt tay lại. |
| B-b1 | NAR | Cô lùi xuống một bậc. Người canh cửa nhìn theo, không nói gì. |
| M1 | NAR | Cánh cửa vẫn đóng. |

Variant lines:
| Variant | L4 (ELI) | L5 (NAR) |
|---|---|---|
| V1 | Chưa. Chưa bao giờ. | Cô trả lời khi người kia chưa hỏi hết câu. |
| V2 | Có thể. Hồi nhỏ người ta dắt tôi đi nhiều nhà nguyện lắm. | Ngón cái cô miết lên răng chìa khóa, đếm từng cái một. |
| V3 | Ai còn thắp nến ở đây? | Cô không trả lời câu hỏi. Người canh cửa cũng không. |

Why M1 is safe: on branch a she has touched the lock and drawn back, on branch b she has stepped away; in both the door is still closed and she still holds the key. A merge line such as "Cô đứng ngay trước ổ khóa" would be false on branch b. Past M1, the next check is `q1`: both inner branches reach it with `held`, so its offers stay true (R02 ledger `chapel-threshold.ledger.json`, run by R02). eh-continuity owns this check.

## 5. Voice samples (PROPOSAL)
| Character | Calm | Cornered | After a cost |
|---|---|---|---|
| Eliora | "Ổ khóa này còn mới hơn cánh cửa." | "Anh hỏi cái cửa hay hỏi tôi?" | "Nó nặng hơn lúc nãy." |
| Keeper | "Giờ này không ai lên đây." | "Cô cầm chìa khóa của ai?" | "Tôi chỉ giữ cửa thôi." |
| Narration | "Nến đã tắt từ lâu, nhưng mùi thì chưa." | "Không ai nói gì." | "Bậc đá còn ấm chỗ cô vừa đứng." |

Voice rules shown: Eliora answers with objects or questions and never names a feeling; the keeper speaks in complete, plain sentences; narration records only what a camera and a nose could record.

## 6. Exposition-removed test
Rejected draft of beats 2–3 (kept here as the failure case):
| Node | speaker | text |
|---|---|---|
| X1 | NAR | Eliora nhớ lại ngày mẹ dẫn cô vào nhà nguyện này, trước khi bà mất. |
| X2 | ELI | Tôi chưa từng vào đây. |
| X3 | NAR | Cô nói dối, vì không muốn ai biết về mẹ mình. |

| Removed line | Why it was exposition | Replaced by |
|---|---|---|
| X1 | Narration enters her head (breaks bible §4) and asserts two UNKNOWN facts as true: a past visit, a dead mother | L6: the beeswax smell, and her hand closing. The past is present only as a sensation |
| X3 | Tells the player she is lying, which ends the ambiguity and gives a motive no canon supports | V1's L5: she answers too fast. The player may read it as a lie, or not |

Cold-reader check, run on the V1 lines L1–L7 with X1/X3 removed (procedure in `references/worked-example.md`):
- What does she want? To get through the door without the question. **must answer**
- What is she avoiding? The question about the past. **must answer**
- What did the choice cost? Either touching the lock, or being seen to retreat. **must answer**
- Has she been inside before? **must not be answerable.** Any confident answer means a line leaked a fact.

Result: OBSERVATION pending. This file was written without a human cold reader; record the reader, date and answers here before marking it pass.

Auto-mode note (FACT, formula from `src/app/readingTiming.ts:57-60` and `:125-129`): Auto waits max(tokens × 375 ms, reveal time, voice) + 350 ms. With no voice and the default 40 graphemes/s, a bare "…" line waits 725 ms; V3's L5 (11 tokens, 52 graphemes) waits 4,475 ms (computed with `node` from the formula, not measured in the browser). Write silence as a short concrete narration line, never as an ellipsis line, and never as a timed cue: a cue with a null asset resolves at once (CLAUDE.md, Null Object).

## 7. Handoffs
- eh-continuity: M1 inner merge, the q0 merge (nothing from the scene may cross it), and the `q1` offers after it.
- eh-psyche: none now. The withdrawn hand-over option needs a `given` item state and a `q1` fallback before it can return.
- eh-theology: none; no doctrinal line. The keeper's role is not a church office (do not name one).
- Core: bible Q-02 (the Psyche memory note names the mother, which this scene withholds).
