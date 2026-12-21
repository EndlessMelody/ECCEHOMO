# eh-story · worked example (PROTOTYPE)

Subject: "Viết cảnh Eliora che giấu một ký ức" (write a scene where Eliora hides a memory). Eliora, the brass key and the chapel come from the uncommitted `src/content/psyche.ts`, so they are **PROTOTYPE, not canon**. The full artifacts are `../assets/scene-brief.prototype-example.md` and `../assets/story-bible.prototype-example.md`. This page explains the decisions and the tests.

Jargon: *subtext* = meaning carried by what is not said; *exposition* = a line that explains a feeling, motive or past; *tell* = an observable sign that contradicts or complicates what a character says; *merge* = the node where two branches rejoin; *cold reader* = someone who has not seen the brief.

## 1. Rejected version
```
NAR  Eliora nhớ lại ngày mẹ dẫn cô vào nhà nguyện này, trước khi bà mất.
ELI  Tôi chưa từng vào đây.
NAR  Cô nói dối, vì không muốn ai biết về mẹ mình.
```
Why it fails:
- It **asserts facts nobody approved**: a past visit, a mother, a death. They are UNKNOWN (bible F-05, F-06). The draft quietly promotes a PROTOTYPE hint (`psyche.ts:57`, "khăn thêu tên mẹ") to world truth.
- Narration enters her head, which changes the narrator from external to omniscient (bible §4). After that, every later narration line is trusted as fact.
- "Cô nói dối" settles the ambiguity. The player has nothing to infer.
- Only one interior is possible, so there is nothing to vary.

## 2. Improved version
Spine: five beats, each with want, obstacle, decision, cost, observable change (brief §2). Beat 2 has three author variants that vary **says / believes / withholds** while world truth stays UNKNOWN:

| | Says | Believes | Withholds | Tell |
|---|---|---|---|---|
| V1 | "Chưa. Chưa bao giờ." | she has stood here before | the smell is familiar | answers before the question ends |
| V2 | "Có thể. Hồi nhỏ người ta dắt tôi đi nhiều nhà nguyện lắm." | not sure whether the memory is hers | the one detail she is sure of | thumb counts the key's teeth |
| V3 | "Ai còn thắp nến ở đây?" | saying it would make it true | that she has an answer at all | she does not reply |

The *believes* column is never written on screen. It guides the author's choice of tell so the line and gesture are consistent with one interior, while the player can hold at least two readings. Example: V1's fast answer fits "a lie" and "she is tired of being asked".

The variants are **author alternatives**, not three player options. A player choice picks what she *does* (beat 4: go up to the lock or step back). Turning beliefs into player options would make the player author her interior; that is a different design (PROPOSAL for Core, not assumed).

## 3. Observable difference and the test
| Check | Rejected | Improved |
|---|---|---|
| Facts asserted beyond the bible | 3 (visit, mother, death) | 0 |
| Narration lines with interior access | 2 | 0 |
| Readings a cold reader can defend for "has she been here?" | 1 | ≥ 2 per variant |
| `check-scene-brief.mjs` W1 exposition warnings on NAR draft lines | 2 if written as draft lines (nhớ lại, nói dối / vì) | 0 |

Exposition-removed test, step by step:
1. Copy the scene's draft lines. Mark lines that explain a feeling, motive or past (here X1, X3).
2. Delete them. Do not replace yet.
3. Read the remainder to a cold reader, in order, Auto off (Auto makes a short narration line flash past; `readingTiming.ts:125-129`).
4. Ask: What does she want? What does she avoid? What did the choice cost? → all three must be answered from behaviour.
5. Ask: Has she been inside before? → the reader must say "I can't tell" or offer two readings. A confident answer means a leak; find the line.
6. Only then add replacements (gesture, object, silence line). Re-run 4–5.
7. Record reader, date and answers in brief §6. Until then the result is "OBSERVATION pending" (as it is in the example: no human reader has run it yet).

Mechanical part: `node .claude/skills/eh-story/scripts/check-scene-brief.mjs .claude/skills/eh-story/assets/scene-brief.prototype-example.md` → `OK … beats=5 variants=3 draftRows=11`, exit 0.

## 4. Second failure scenario: the merge line that knows too much
An earlier draft gave beat 4 the option "Đưa chìa khóa cho người canh" (hand the key over), with the merge line "Cô siết chặt chìa khóa". The merge line is false on that branch, but the deeper failure came after the merge: `psyche.ts` has no "given" state, so `derivePsyche` still reports `held` and `q1` offers to open the door with a key the keeper holds (R02 review, blocking; R02 ledger `chapel-threshold.counterexample.json`, 9 FAIL). Fixes: (1) a merge line describes only the shared room ("Cánh cửa vẫn đóng."); (2) **a scene choice may not change an item, stat or memory unless eh-psyche has defined that state and every later choice that reads it**. The option was replaced by "Lùi lại, để cửa đóng", which changes nothing in the Psyche layer.

Same review, placement: the scene presupposes `held`, so it must sit inside branch q0.a, not in the shared block after the q0 merge; the graph has no conditional text to guard it.

## 5. When not to use this technique
- **System and UI text** (Psyche panel notes, save-slot labels, confirmation dialogs). Players need plain information there; ambiguity is a usability bug. Route to eh-vn-ui. The exception is a note that spoils a story gate (bible §8), which is a story issue.
- **A moment Core has marked as a reveal.** Withholding again after the reveal reads as the game cheating. Write it plainly.
- **Accessibility captions** for sound: a caption describes the sound, not its hidden meaning (eh-a11y-i18n).
- **Fixing a line break or typo** in an existing confession: that is editing, not scene writing.

## 6. Contradictory evidence
Case: R01-S01 rule 2 (give the player information) vs. the project goal of deliberate ambiguity.
1. Rank: both are external guidance below the repository; neither is canon. Same rank.
2. Keep both visible and name the assumption selecting each: rule 2 applies to the **consequence of the player's action**; ambiguity applies to the **character's interior**. DR-eh-story-02.
3. Prefer the reversible option: action labels can later gain stakes text; attitude labels that asserted a lie cannot be un-said once in saves and logs.
4. If Core wants interior-revealing choice labels, that changes the outcome and cannot be tested by reading alone: ask Core one question and stop that branch.

Case: the PROTOTYPE memory note (`psyche.ts:57`) names the mother; the scene withholds it. Code wins over the bible for what players see, so do not edit the scene to match and do not edit `psyche.ts` either. File bible Q-02 for Core.
