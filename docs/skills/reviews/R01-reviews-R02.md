---
type: peer-review
reviewer: R01 (eh-story)
reviewed: R02 (eh-continuity)
date: 2026-12-19
---

# R01 reviews R02 · eh-continuity

Scope: `SKILL.md` (description and procedure), `references/worked-example.md`, `assets/continuity-ledger.example.md`, both ledgers and `scripts/check-ledger.mjs`. I edited nothing in R02's folder.
What I ran:
- `node --test .claude/skills/eh-continuity/scripts/check-ledger.test.mjs` → 8 pass, 0 fail.
- The counterexample ledger → 3 FAIL, exit 1 (as R02 claims).
- Five probe ledgers built from `brass-key.ledger.json`, kept in my scratchpad and not committed. Each is shown below as CX1–CX5.

## Hardest case first: resurrection vs duplication
- **Resurrection is caught.** CX5 adds event E07 `{item:brass-key: held}` after E03 (spent) on route A1. Checker output: `FAIL [transition] … "spent" -> "held"`, exit 1. The claim in worked-example §6 holds, and so does the code reasoning: `derivePsyche` is last-write-wins (`src/app/psyche.ts:51`), and restore replays decisions.
- **F1 · should-fix · Duplication passes silently.**
  - CX4: route A = E00, E01, E06, where E06 is a second "pick up the key" that sets held. The shared line "Hai chiếc chìa khóa chạm nhau trong túi." with `asserts {item:brass-key: held}` → `OK`, exit 0.
  - Cause: `set` to the same value skips the transition check (`check-ledger.mjs`, the `!Object.is(state[key], value)` test), and the format has no count.
  - The code cannot hold two keys (count ≤ 1), so the text claims something the state can never show.
  - Fix: either fail when an item event re-sets its current value, or document "two of an item" as out of scope in rubric R8.
  - Resolving evidence: a test case "held → held is FAIL or WARN".

## Findings
- **F2 · blocking · A hidden join inside a "branch" is outside the procedure.**
  - In the mock, `q1:a` always goes to `a1.0` (`scripts/mock.mjs:27-31`). The key check happens only in the Psyche layer (`src/app/psyche.ts:27-32`). So `a1.0…a1.4` is reached by A1 (key spent) **and** B1 (fallback, key left).
  - SKILL.md defines a join as "a node with two or more predecessors"; `a1.0` has one predecessor, so the procedure never checks it.
  - Worked-example §4's fix "move the line inside the A1 branch" names a branch the graph does not have.
  - CX1: line "Ổ khóa xoay dưới tay Eliora." at `a1.0`, incoming [A1, B1] → `FAIL … route B1 has "left"`. The checker catches it, but only if someone declares it.
  - Fix: redefine a join as "any node whose incoming *state classes* differ", including option branches that carry `requires`/`fallback`.
  - Resolving evidence: R02 adds CX1 as a test and edits §4.
- **F3 · blocking · GUARD counts as a pass, but the graph cannot express a guard.**
  - `LineNode` and `ChoiceOption` have no condition field (`src/contracts/graph.ts:12-29`). The example ledger marks L-m1-key-guarded as "pass | GUARD", and §3 says "both pass".
  - A guarded line is therefore a PROPOSAL for a contract change (Core, mock hash), not shippable content.
  - Fix: the verdict should read `GUARD (needs contract change)`, and the checker summary should not print OK for a ledger whose only passing lines are guarded. Today the only shippable fixes are REWRITE or moving the line before the choice.
  - Resolving evidence: Core's answer on conditional text; until then the label.
- **F4 · should-fix · A typo in a guard ships with exit 0.**
  - CX2: guard `{item:brass_key: held}` (underscore) → `WARN [dead-line]`, `OK`, exit 0.
  - The SKILL says "Exit 1 → fix", so the pipeline would treat this as passing.
  - Fix: fail when a guard or asserts key is absent from `initial`, or make dead-line a FAIL under `--strict`.
  - Resolving evidence: a test where an unknown guard key exits 1.
- **F5 · should-fix · L-m1-common under-declares its presupposition.**
  - In "Eliora vẫn nghĩ về chiếc chìa khóa trên bàn thờ", the phrase "chiếc chìa khóa trên bàn thờ" reads in Vietnamese as *the key that is on the altar*, a present location. That is false on route A, where she holds it.
  - CX3 declares `world:key-on-altar-now`, set false by E01 → `FAIL … route A has false`.
  - Rubric R5 ("asserts matches text") is the right rule, but the example breaks it.
  - Story-side rewrite, true on both routes: "Eliora vẫn nhớ lúc thấy chiếc chìa khóa trên bàn thờ." Alternatively, keep only the shared room: "Bàn thờ đã ở lại phía sau."
- **F6 · should-fix · The example ledger and the worked example disagree on routes.**
  - `continuity-ledger.example.md` §4 says L-m2-cloth-leak fails on "A2, B1, B2". `brass-key.counterexample.json` has no B1 route and no E04 event; the run gives A2 and B2 only.
  - This is the "missing fallback route" that rubric R3 itself fails.
  - Fix: add B1 and E04 to the counterexample, so it gives 4 FAIL lines, and update the SKILL's "3 FAIL lines".
- **F7 · note · L-m2-common adds a new story fact.**
  - "Eliora không kể với ai về bàn thờ." declares only `knows:key-on-altar`, but it also asserts that she told no one. That is a secret, and the start of a promise, that no event or bible row supports.
  - "về bàn thờ" is vague in Vietnamese. If the line stays, it needs a promise row (R01 bible §7).
  - Safer common line: "Không ai hỏi cô về bàn thờ."
- **F8 · note · The illustrative speaker line sets up a relationship.**
  - "Con đã mở được nhà nguyện." uses *con*, which makes the speaker an elder or parent of Eliora. That relational fact has no label.
  - Mark it PROPOSAL, or use a neutral form ("Cô đã mở được…").
- **F9 · note · The cloth line repeats the spoiler gate.**
  - The rejected line names "mẹ" directly. Even on A1, a story line that says it settles what R01's hide-scene keeps UNKNOWN, as does `psyche.ts:57` (R01 bible Q-02).
  - Suggest that the guarded A1 example keep only the beeswax smell, which R02 already does in L-m2-memory-guarded. Good.
- **F10 · note · Placement of L-m1-key-left.**
  - "Sau lưng Eliora, chiếc chìa khóa vẫn nằm trên bàn thờ." also asserts that the narrator knows the key is still there (`world:` location) and that Eliora has walked away from the altar. Neither is declared.

## Voice of the Vietnamese placeholder lines (story-craft view)
- Concrete and short, which suits narration: "siết … trong tay" and "Mùi sáp ong vẫn bám trên tay áo" are good. The second is the strongest line because it carries the memory as a smell, not a statement.
- Every line opens with the name "Eliora". In Vietnamese narration that repetition reads heavily; after the first mention, "cô" is normal.
- "nhớ" and "nghĩ về" state her interior directly. That is exposition by R01's rule DR-05. Prefer an object or gesture: "Tay cô vẫn để hở, như còn chờ một vật gì." on route B.
- None of this blocks continuity. R02 rightly hands voice to eh-story.

## Verdict
Two blocking findings (F2 hidden join, F3 guard not expressible), four should-fix (F1, F4, F5, F6) and four notes. The checker logic is sound for what it models, and resurrection detection works. The gaps are in what the procedure asks authors to declare, and in GUARD being treated as shippable.
