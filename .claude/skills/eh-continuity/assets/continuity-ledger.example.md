# Continuity ledger · brass key, joins m1.0 and m2.0 (PROTOTYPE)

Shared artifact #2 · owner eh-continuity · consumers: eh-story, eh-psyche, eh-verification.
Canon status: **PROTOTYPE** throughout. Source: uncommitted `src/content/psyche.ts` (Eliora, brass-key, chapel). No CANON exists.
Graph: mock seed 42017 (`scripts/mock.mjs`), joins `m1.0` (after q0) and `m2.0` (after q1).
Machine copy: `brass-key.ledger.json` (exit 0) · counterexample `brass-key.counterexample.json` (exit 1).

## 1. Event ledger
| Event | Node:option | Route(s) | Prerequisites | Eliora's knowledge before → after | Inventory delta | Witness | Reveal timing (player) | Merge condition | Severity if ignored | Label |
|---|---|---|---|---|---|---|---|---|---|---|
| E00 | before q0 (implied by both labels) | all | — | — → key lies on altar | — | Eliora, player | at q0 option labels | survives both joins (common fact) | minor | PROTOTYPE, implied |
| E01 | q0:a "Cầm lấy chìa khóa đồng" | A, A1, A2 | key absent | — → holds key | absent → **held** (count 1) | Eliora, player | immediately; Psyche note "Lạnh trong lòng bàn tay" | m1.0: only on A; m2.0: held on A2, spent on A1 | critical | PROTOTYPE (psyche.ts:63) |
| E02 | q0:b "Để chìa khóa lại trên bàn thờ" | B, B1, B2 | key absent | — → left it | absent → **left** (count 0) | Eliora, player | immediately; note "Vẫn nằm trên bàn thờ" | m1.0: only on B; m2.0: left on B1, B2 | critical | PROTOTYPE (psyche.ts:64) |
| E03 | q1:a with key | A1 | key **held** | door locked? → door opened, remembers cloth | held → **spent** (count 0) | Eliora, player | immediately; memory note "Mùi sáp ong…" | m2.0: only A1 | critical (resurrection) / major (memory) | PROTOTYPE (psyche.ts:67-70) |
| E04 | q1:a fallback "Thử cánh cửa nhà nguyện đã khóa" | B1 | key not held | — → door is locked | none | Eliora, player | immediately | m2.0: only B1 | major | PROTOTYPE (psyche.ts:71) |
| E05 | q1:b "Quỳ xuống cầu nguyện" | A2, B2 | — | unchanged | none | Eliora, player | — | m2.0 | — | PROTOTYPE (psyche.ts:73) |

Allowed `brass-key` transitions: absent → held | left; held → spent; left → (none); spent → (none).

## 2. Routes into each join
| Join | Route | Choices | Key facts at the join |
|---|---|---|---|
| m1.0 | A | q0:a | key held; knows key-on-altar |
| m1.0 | B | q0:b | key left; knows key-on-altar |
| m2.0 | A1 | q0:a, q1:a | key spent; memory chapel; knows door was locked |
| m2.0 | A2 | q0:a, q1:b | key held; door-locked UNKNOWN |
| m2.0 | B1 | q0:b, q1:a→fallback | key left; knows door locked |
| m2.0 | B2 | q0:b, q1:b | key left; door-locked UNKNOWN |

## 3. Knowledge matrix (at m2.0)
See `../references/worked-example.md` §5 for the full table and the A2 door-lock UNKNOWN.

| Fact | World truth | Eliora | Speaker | Player | Safe shared wording |
|---|---|---|---|---|---|
| Key lay on altar | true | knows (all) | UNKNOWN for anyone else | all | assert |
| Eliora holds key | A2 | knows (A2) | UNKNOWN | A2 | guard `held` |
| Cloth with mother's name | PROTOTYPE note | A1 only | — | A1 only | guard `memory:chapel` |

## 4. Shared lines
| Line id | Join | Text | Asserts | Guard | Checker | Verdict |
|---|---|---|---|---|---|---|
| L-m1-key-unguarded | m1.0 | Eliora siết chiếc chìa khóa trong tay. | key held | — | FAIL on B | **rejected** |
| L-m1-key-guarded | m1.0 | Eliora siết chiếc chìa khóa trong tay. | key held | key = held | pass | GUARD |
| L-m1-key-left | m1.0 | Sau lưng Eliora, chiếc chìa khóa vẫn nằm trên bàn thờ. | key left | key = left | pass | GUARD |
| L-m1-common | m1.0 | Eliora vẫn nghĩ về chiếc chìa khóa trên bàn thờ. | knows key-on-altar | — | pass | REWRITE (common fact) |
| L-m2-cloth-leak | m2.0 | Eliora nhớ tấm khăn thêu tên mẹ. | memory chapel | — | FAIL on A2, B1, B2 | **rejected** |
| L-m2-memory-guarded | m2.0 | Mùi sáp ong vẫn bám trên tay áo Eliora. | memory chapel, key spent | memory = true | pass | GUARD |
| L-m2-common | m2.0 | Eliora không kể với ai về bàn thờ. | knows key-on-altar | — | pass | PASS |

Vietnamese wording above is a continuity placeholder for the check; voice and rhythm belong to eh-story.

## 5. Counterexample kept
`brass-key.counterexample.json`: L-m1-key-unguarded fails on B (key left); L-m2-cloth-leak fails on routes without the memory. Expected output: 3 FAIL lines, exit 1.

## 6. Open questions for the author / Core
- On the prayer routes (A2, B2), has Eliora tried the chapel door? (Decides whether "the locked door" may be shared at m2.0.)
- Is the item note "Vừa với ổ khóa nhà nguyện" something Eliora knows, or only a hint to the player?
