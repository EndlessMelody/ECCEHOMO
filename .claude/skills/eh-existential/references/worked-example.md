# Worked example · "Eliora tự do đến đâu khi viện cớ vâng phục?"

**PROTOTYPE.** Eliora, the brass key and `fides/voluntas/memoria` come from the uncommitted working script `src/content/psyche.ts` (lines 35-76), which calls itself the demo's working script until real content lands. Nothing below is CANON. Any invented line (e.g. who forbade the key) is an INTERPRETATION offered to the author, not a story fact.

Jargon used here: **bad faith** (Sartre, *B&N* Part One ch. 2): lying to oneself about one's freedom, typically by treating a role or rule as if it decided for you. **Serious man** (Beauvoir, *EoA* Part II): someone who treats a cause or institution as a ready-made value and serves it as an idol. **Knight of faith** (Silentio, *FT* Problemata): someone whose absolute relation to God cannot be explained in shared ethical terms. **Labels removed**: the scene text contains none of these words.

## 1. The choice as data (FACT, PROTOTYPE)
- `q0.a` "Cầm lấy chìa khóa đồng" → `voluntas +1`, key `held` (psyche.ts:63).
- `q0.b` "Để chìa khóa lại trên bàn thờ" → `fides +1`, key `left` (psyche.ts:64).
- Downstream: `q1.a` opens the chapel only if the key is held; it unlocks memory `chapel` ("Mùi sáp ong, một tấm khăn thêu tên mẹ", psyche.ts:57) and `memoria +2`. Without the key, the fallback is trying a locked door (psyche.ts:67-72).
- So the **cost** of leaving the key is concrete: the mother's embroidered cloth stays behind a locked door.

## 2. Rejected version

> Eliora đặt chìa khóa xuống. "Mẹ Bề trên đã cấm. Tôi chỉ vâng phục." Cô thoáng nghĩ: *mình đang ngụy tín — mình trốn tự do sau luật lệ.* Đức tin +1.

Why it fails (review findings):
1. **Label in the mouth.** The character names the concept ("ngụy tín"). The philosophy is asserted, not dramatized; with the label deleted, nothing distinguishes excuse from conviction.
2. **Verdict baked into the mechanic.** The narration says she is in bad faith, while the stat calls the same act faith. The scene contradicts itself without the author choosing to.
3. **Kierkegaard misused by implication.** If the author's note says "she is like Abraham, obeying beyond ethics", that inverts Silentio: an institution's rule is the *universal*, the very thing the knight of faith cannot shelter in (Problema I, III; R06-S01 §3.3.1).
4. **No alternative tested.** Nothing shows the rule was not forcing her, so the question "how free is she?" cannot be posed by the player.

## 3. Improved version (labels removed)

Setup beat (action that makes the excuse testable): the altar is unguarded; the chapel door is three steps away; nobody will know.

> Eliora nhìn cánh cửa nhà nguyện. Không ai canh. Cô nhấc chìa khóa lên, đủ lâu để kim loại ấm theo tay mình.
> Rồi cô đặt nó lại, đúng vào vết bụi cũ.
> "Người ta dặn không được chạm vào."
> Cô lau lòng bàn tay vào vạt áo, hai lần.

Choice labels unchanged (PROTOTYPE). After `q0.b`, the later locked-door beat makes the cost visible:

> Qua khe cửa, mùi sáp ong. Cô không biết vì sao mình biết đó là mùi của mẹ.

What carries the argument without labels:
- **Lifting the key first** shows she *could* (transcendence is real; R06-S03 §4.1).
- **"Người ta dặn"** ("they told me") is impersonal: the excuse places the decision in an anonymous authority (Sartre's exclusive facticity; Beauvoir's idol). This is the bad-faith reading.
- **Wiping the palm twice** is ambiguous: guilt, relief, or reverence. It keeps the counterreading alive.
- **Smell through the door** is the cost, paid in what she cannot reach, not in a narrator's verdict.

### Two readings the scene must support (INTERPRETATION)
| Reading | Evidence in the text | Philosophy (located) |
|---|---|---|
| A · Excuse | She tested the key, then cited an anonymous rule; she does not say she believes the rule. | Sartre B&N Part One ch. 2 (via S03 §4.2): she treats her role as deciding for her. Beauvoir EoA Part II (S06): the institution as idol. |
| B · Conviction | She returns it *exactly* to its place; the gesture is careful, not hurried; she might sincerely hold the rule as sacred. | Kierkegaard/Silentio is **not** the best fit (she can explain herself in the universal). Better: Judge William's ethical commitment, a self chosen through a binding role (S01 §3.2). If the rule is said to be God's, co-invoke eh-theology. |

Kierkegaard vs Sartre on her commitment (not equivalent):
- Shared: both refuse to let "everyone/they" choose for the self (S10 §5).
- Differ 1: Silentio's faith relates to an absolute **above** the ethical; Sartre admits **no** external justification at all ("no excuses behind us", S10).
- Differ 2: for Silentio genuine faith is **inexplicable** and may look like madness; for Sartre the issue is **self-deception**, a structure of consciousness, not an unreadable inwardness.
- Differ 3: Silentio writes as an outsider who *cannot* understand faith (pseudonym caution, S01 §1); Sartre writes ontology in his own name.

### Observable difference and test
| Check | Rejected | Improved |
|---|---|---|
| `grep -niE "ngụy tín|bad faith|phi lý|absurd|hiệp sĩ đức tin|serious"` on the scene block | 1 hit | 0 hits |
| A reader can state what she *could* have done | No | Yes (she lifted the key; door unguarded) |
| Cost visible on-screen later | No | Yes (locked door + beeswax smell) |
| Two defensible readings | No (narrator decides) | Yes (table above) |
| Stat label consistency | Narration contradicts `fides +1` | Narration neutral; label tension raised as PROPOSAL (below) |

Review test: give the improved text, labels removed, to a reviewer who has not read this file; ask "Was she forced? Could she have done otherwise? What did it cost?" Pass = they answer "not forced / yes / the chapel memory" and can give either reading A or B.

### PROPOSAL for eh-psyche and Core
`q0.b` adds `fides +1` (psyche.ts:64). Under reading A, leaving the key is deference, not faith; the stat would assert a verdict the scene leaves open. Options (Core decides; this skill edits nothing): keep the number but rename the on-screen effect label to something descriptive (e.g. "vâng lời"), or keep `fides` and let a later beat test whether the faith is hers. Revisit when real canon defines what Đức tin measures.

## 4. Second failure scenario · the false Abraham
Author note: "When she leaves the key she becomes a knight of faith, suspending the ethical." Failure: the rule *is* the ethical universal in Silentio's sense, and she can explain herself ("they told me"). Problema III's point is that Abraham **cannot** speak himself into the universal. Fix: either drop the comparison, or write a scene where her reason is unsayable to anyone, costs something ethically weighty, and is tied to a command she believes is from God; then co-invoke eh-theology (passage, tradition, translation) before writing a single line.

## 5. When to avoid this technique
A **secular monologue critiquing Camus** (e.g. a non-religious character arguing that Sisyphus's happiness is a trick of style): use this skill alone with Camus "An Absurd Reasoning" (S08) and the SEP objection about the move from description to norm (S09 §3.5). Do **not** co-invoke eh-theology: the speaker rejects the transcendent frame, and importing Christian categories would misrepresent the argument. Also avoid this skill entirely when the request is a UI fix (missing choice shortcut) or a number tweak with no argument about freedom.

## 6. Where theology must be co-invoked
Confession scene: Eliora says "Con đã phạm tội khi cầm chìa khóa." Christian guilt (a fault before God, within a named tradition's teaching on freedom and responsibility) and Sartrean bad faith (self-deception about freedom) are different categories. eh-theology must name the tradition and source (owner R05, dossier #4); this skill then adds the philosophy columns only. Never resolve "is her guilt bad faith?" without both.

## 7. Contradictory evidence
- SEP Sartre (S03 §5) reports scholars split on whether *B&N* already contains situated freedom or whether the later work breaks with it. Keep both visible; choose the situated reading for scenes about institutions (it is the more cautious, reversible option) and say so.
- Merleau-Ponty (S11) objects that freedom is neither total nor null. If a scene's argument needs Eliora to be *totally* free to refuse, flag the objection in the map; do not suppress it.
- Camus calls Kierkegaard's leap philosophical suicide (S08); SEP (S09) says Camus generalizes sweepingly. Present Camus's charge as Camus's, not as a verdict on Kierkegaard.
- Rule: rank by the shared decision-record (primary > scholarship > encyclopedia); if same rank disagrees and the outcome matters, ask Core one question.
