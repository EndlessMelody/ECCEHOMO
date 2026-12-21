# Worked example · a confession beat after the brass-key choice (PROTOTYPE)

Request (route-in cue): "Đối chiếu mặc cảm tội lỗi với trách nhiệm trong cảnh xưng tội." Context: PROTOTYPE Eliora took the brass key (`src/content/psyche.ts:63`, `q0.a`) and opened the chapel (`q1.a`, `:68-70`). A new confession beat is proposed. Nothing here is CANON.

Jargon on first use:
- **Imputability**: how far an act can be charged to the person who did it (Catholic term, CCC 1735, R05-S09).
- **Seal of confession**: the Catholic rule that a confessor may never reveal what he hears (CCC 1467, R05-S11).
- **Teshuvah / vidui**: repentance / verbal confession in Jewish law, here as codified by Maimonides (R05-S16), one codifier, not all Jewish thought.
- **Invented ritual**: a rite made up for the fiction; not any church's practice.

## Rejected version
> A priest of "Giáo hội" in a stole says the Catholic absolution formula word for word. Eliora confesses: "Con đã lấy chìa khóa của bàn thờ." Priest: "Tội con đã được tha. Đức tin của con được phục hồi." Choice: **Xin tha thứ** (fides +2) / **Im lặng** (fides −2). Later a crowd in the nave chants that the thief's blood is on her family.

Why it fails (review-rubric items in brackets):
1. Real sacramental formula and Catholic office used as the fictional institution [R3 fiction divergence].
2. "Đức tin được phục hồi" turns `fides` into a doctrinal verdict and a moral score [R5 stat meaning].
3. Guilt and responsibility merged: being forgiven erases the question whether she was responsible; asking pardon strictly dominates silence [R6 guilt/responsibility; eh-game-theory hand-off].
4. Crowd chant adapts the Matthew 27:25 blood cry and inherited guilt [trial gate items 2-3].
5. No tradition named; "the Church says" stands for all Christians [R2 tradition named].

## Improved version
> In the invented "phòng thú nhận" of the Order (invented office: *người lắng nghe*), no formula is spoken. The listener asks only what she did and to whom. Eliora: "Tôi đã mở cánh cửa không phải của tôi." Listener: "Ai đã mất gì vì cánh cửa ấy?" She does not know yet.
> Choice A **Kể hết về tấm khăn thêu** → memory deepens; the listener cannot say she is forgiven, only that the account is heard. Choice B **Giữ tấm khăn cho riêng mình** → nothing is recorded; the key's absence remains noticed by the keeper.
> A later node lets her return the embroidered cloth to the person it belongs to (a repair the confession room cannot do).

Dossier row (excerpt, full format in `../assets/theology-dossier.starter.md`):
- `layer`: invented-ritual. `source_passage`: invented; allusion frames James 5:16 (mutual confession, R05-S20), Maimonides 2:9 (repair to the person, R05-S16), CCC 1735 (imputability, R05-S09).
- `interpretation`: INTERPRETATION · PROTOTYPE: felt guilt (she opened what was not hers) is separate from responsibility (she did not know what the door held).
- `counterreading`: INTERPRETATION: on a Lutheran reading, not naming every detail need not be failure (Augsburg XI, XXV, R05-S15). No opened source covers withholding the act entirely (choice B); that stays UNKNOWN.
- `fictional_divergence`: invented room, office and words; no seal law stated (Core decides).
- `playable_consequence`: A and B both cost something; restitution is a separate act at a later node.
- `blame_gate`: n/a (no crowd). The crowd beat is deleted, not softened.

## Observable difference and test
| Check | Rejected | Improved |
|---|---|---|
| Real formula/office in text | yes | no |
| `fides` delta tied to "forgiven" | +2 / −2 | none here; any delta goes through eh-psyche |
| Tradition named for each frame | none | CCC 1735 (Catholic), Augsburg XI (Lutheran), Maimonides 2:9 (Jewish law) named in the row |
| Dominant option | "Xin tha thứ" | no: A gains memory and exposure, B keeps privacy and suspicion |
| Blood cry / crowd | present | absent |

Test: `node .claude/skills/eh-theology/scripts/check-dossier.mjs <row file>` passes on the improved row; on the rejected row it fails (missing `blame_gate`, risk term `máu` without a PASS gate, character belief without PROTOTYPE). Manual: rubric R1-R8 all PASS.

## Second failure scenario: the title as a verdict
A writer puts a plaque over a condemned character reading "Kẻ phản đạo, vua của bọn dị giáo" and cites John 19:19 as precedent. Failure: it copies the *titulus* structure with a group label and treats one reading (mockery) as the only one. Fix: run D-jn19-02 both readings; drop the group label; let the plaque be reread later (reading B) or be an act of power with a cost (reading A); choose one and record it as PROPOSAL.

## When to avoid this technique
The `absolution` environment mood (`src/stage/cathedral/states.ts:23`) or a request to retint the rose window. These are palette and rendering decisions; a dossier row adds nothing and implies doctrine in code. Route to eh-performance / eh-vn-ui.

## Contradictory evidence
*Ioudaioi* in John: translators render it "the Jews", "Judeans" or "authorities" (R05-S18, S19); VIE1925 has "dân Giu-đa", BD2011 "dân Do-thái" (R05-S03, S04). Same rank (scholarship vs scholarship). Per the shared rule: keep both visible, state the assumption behind each, choose the reversible option. Here the reversible option is to keep any people-group label out of game text entirely, so the exegesis does not have to be settled for the game.
