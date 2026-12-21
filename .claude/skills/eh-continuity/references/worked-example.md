# Worked example · the brass key at two joins (PROTOTYPE)

Everything named here (Eliora, `brass-key`, the chapel, `fides/voluntas/memoria`) comes from `src/content/psyche.ts`, an uncommitted working script whose own header calls it the demo's script "until real content lands". It is **PROTOTYPE, not canon**. The graph is the mock (seed 42017), which has no story (`docs/system-design.md` §11).

Jargon:
- **Join** (merge point, bottleneck): a node reached from two or more routes. In the mock, choice `q0` sends option `a` to `a0.0…a0.4` and `b` to `b0.0…b0.4`; both end at `m1.0` (`scripts/mock.mjs:26-32`). `m1.0…m1.19` are shared lines. `q1` sits at the end of that block and joins again at `m2.0`.
- **Route** (path class): all playthroughs that made the same relevant choices.
- **Guard**: a condition on state that decides whether a line is shown (ink calls this conditional text, see R02-S01).
- **Must rule**: a fact may be assumed after a join only if it holds on every incoming route, the same way a compiler keeps a fact at a merge only if it holds on all predecessors (R02-S06).

## 1. Routes and events
| Route | q0 | q1 | `item:brass-key` at join | Memory `chapel` | Source |
|---|---|---|---|---|---|
| A | a · Cầm lấy chìa khóa đồng | (not yet) | held | no | psyche.ts:63 |
| B | b · Để chìa khóa lại trên bàn thờ | (not yet) | left | no | psyche.ts:64 |
| A1 | a | a · Mở cửa nhà nguyện bằng chìa khóa | spent | yes | psyche.ts:67-70 |
| A2 | a | b · Quỳ xuống cầu nguyện | held | no | psyche.ts:73 |
| B1 | b | a → **fallback** · Thử cánh cửa nhà nguyện đã khóa | left | no | psyche.ts:71, psyche.ts:27-32 |
| B2 | b | b | left | no | psyche.ts:73 |

Routes A, B meet at `m1.0`; A1, A2, B1, B2 meet at `m2.0`. Ledger: `../assets/brass-key.ledger.json`.

## 2. Rejected version
Shared line placed at `m1.3` (after the q0 join), no guard:

> Eliora siết chiếc chìa khóa trong tay.

It presupposes `item:brass-key = held`. On route B the key is `left` on the altar. The player who left it reads a line in which she holds it. Severity: **critical** (rubric: contradicts the immediately preceding choice; destroys trust that choices are remembered, R02-S04).

`node scripts/check-ledger.mjs ../assets/brass-key.counterexample.json`:
```
FAIL [shared-line] line L-m1-key-unguarded at m1.0 asserts item:brass-key="held" but route B has "left"
```

## 3. Improved version
Two options, both pass:

**Guard (one line per state):**
- `item:brass-key = held` → "Eliora siết chiếc chìa khóa trong tay."
- `item:brass-key = left` → "Sau lưng Eliora, chiếc chìa khóa vẫn nằm trên bàn thờ."

**Rewrite to the common fact** (true on A and B: she saw the key on the altar, event E00):
- "Eliora vẫn nghĩ về chiếc chìa khóa trên bàn thờ." — on route A this reads as remembering where it came from; on route B, as thinking of what she left. (Voice belongs to eh-story; this only shows the fact is common.)

Observable difference: on route B the player no longer sees possession of an object they declined. Test: `brass-key.ledger.json` exits 0; `check-ledger.test.mjs` cases 1–3.

## 4. Second failure scenario: knowledge leak at the second join
At `m2.0` the rejected line "Eliora nhớ tấm khăn thêu tên mẹ." relies on the `chapel` memory, which only route A1 unlocks (psyche.ts:70, note at :57). On A2, B1, B2 neither Eliora nor the player has seen the cloth. The checker reports two FAILs (A2, B2 in the counterexample). Fix: guard on `memory:chapel = true`, or move the line inside the A1 branch before the join.

A subtler variant: a hypothetical second speaker (not in any script; invented here only to illustrate) says "Con đã mở được nhà nguyện." Even on A1 this fails the **speaker** layer unless that speaker witnessed E03 or was told. The ledger records `witness` per event for this reason.

## 5. Knowledge matrix (at `m2.0`, PROTOTYPE)
| Fact | World truth | Eliora believes / knows | Speaker (hypothetical other) | Player has seen | Safe shared wording |
|---|---|---|---|---|---|
| A brass key lay on the altar | true (E00, all routes) | knows, all routes | only if present at the altar: UNKNOWN | all routes | may assert unguarded |
| Eliora holds the key | A2 only | knows (A2) | UNKNOWN | A2 (Psyche panel note "Lạnh trong lòng bàn tay", psyche.ts:48) | guard `held` |
| Chapel door is locked | true before A1 opens it (psyche.ts:58 "Một cánh cửa còn khóa") | knows on A1, B1 (tried it); A2, B2 **UNKNOWN** | UNKNOWN | B1 (fallback label), A1 (used key) | do not assert on A2/B2; guard |
| Key fits the chapel lock | stated by item note (psyche.ts:48) | belief on A/A2 at most; proven on A1 | UNKNOWN | only players who opened the Psyche panel while holding it | treat as `player:` fact with reveal timing; guard |
| Cloth with mother's name inside | PROTOTYPE note (psyche.ts:57) | knows on A1 only | no | A1 only | guard `memory:chapel` |

## 6. Dry run (master prompt §G)
1. **Compare two routes.** A vs B at `m1.0`: the only differing asserted fact is `item:brass-key` (held vs left). Stats also differ (voluntas 5 vs fides 6, psyche.test.ts:38-45) but no line asserts them. *Executed* (ledger + checker).
2. **Catch an impossible shared line.** `L-m1-key-unguarded` → FAIL on B, exit 1. *Executed.*
3. **A consumed key cannot be duplicated by restore.** *Reasoned from code, code not changed, vitest not run by this researcher.*
   - The save carries the run's decisions, not inventory: `RestoreRun` has `runId, nodeId, seq, decisions` only (`src/contracts/runtime.ts:16-21`); persistence writes `flags: {}` (`src/app/persistence.ts:144`).
   - RESTORE is accepted only if `verifyRun` replays those decisions as a real path from entry (`src/engine/reduce.ts:34-44`, `src/engine/replay.ts:11-33`). A save cannot add a decision the path did not take.
   - Inventory is recomputed by `derivePsyche` from decisions (`src/app/psyche.ts:34-54`). Items live in a `Map` keyed by item id; each effect `set`s the state (line 51), so there is at most one entry for `brass-key`, and `count` is `1` only when the state equals `held` (line 69). There is no additive counter to double.
   - The restored state is exactly the state at the saved node: save at `q1` with key held → spend (spent, count 0) → load → decisions are `[q0:a]` again → held, count 1, chapel locked. That is the *same* single key, not a copy; `psyche.test.ts:84-105` asserts this.
   - Mock graph is acyclic per route (`scripts/mock.mjs:41`), so `q0:a` cannot be chosen twice in one run, which is the only way to set `held` again.
4. **Propose an alternate line.** The guarded pair and the common-fact rewrite in §3. *Executed* (`brass-key.ledger.json` exit 0).

**Hard edge (not a bug today):** because item state is last-write-wins (psyche.ts:51) with no transition check, a future graph with a loop back to the altar, or a second option whose effect is `{ item: 'brass-key', state: 'held' }`, would **resurrect** a spent key in `derivePsyche` without any error (count stays ≤ 1, so it is not duplication, but it contradicts "Ổ khóa giữ nó lại", psyche.ts:50). The ledger's `transitions` block catches this at authoring time (`check-ledger.test.mjs` "spent -> held"). A code-level guard is a PROPOSAL for eh-psyche / Core.

## 7. When not to use this technique
- On mock text (`SPK_n`, word salad): there are no facts to assert; a ledger would be noise.
- Inside a deliberately unreliable passage (a dream, a lie, a false memory) where the contradiction is the point. Record it as `belief:` rather than `world:` and do **not** "fix" it; check instead that the player later gets the cue that it was a belief (eh-story owns the cue).
- For a purely linear block with no join before the next choice: there is only one incoming route.

## 8. Contradictory evidence
Does Eliora know the door is locked on route A2 (kept the key, prayed)? The item note says the key "fits the chapel lock" (psyche.ts:48), which suggests a lock; the memory's locked text says the door is still locked (psyche.ts:58). Neither says she tried it. By the shared ranking (code > Core docs > design intent > guides) both are working-script data of equal rank and neither is canon. Action: mark UNKNOWN, keep shared lines on A2 from asserting it, prefer the reversible option (guard rather than rewrite canon), and ask the author one question: "On the prayer route, has Eliora tried the chapel door?"
