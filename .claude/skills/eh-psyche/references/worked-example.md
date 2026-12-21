# eh-psyche · worked example: the brass key at q0 and q1 (PROTOTYPE)

Everything named here comes from the uncommitted working script `src/content/psyche.ts` and is
**PROTOTYPE, not canon**. The mock graph's options are labelled "Mock A / Mock B"; the meanings below are
the working script's, not the story's.

Jargon used once and explained:
- **Projection**: a value computed from a log, never stored itself (here, psyche from the decision list).
- **Fold**: walking a list from the start and updating an accumulator at each element (`derivePsyche`).
- **Clamp**: forcing a value back into `[0, max]` after each change.
- **Resurrection**: an item returning to a state it already left for good (spent → held).

## 1. The situation
Base Fides 5, Voluntas 4, Memoria 3, max 10 (`psyche.ts:36-42`). Every mock route visits q0 then q1, each
exactly once (checked with node over all 4,096 masks of the seed-42017 graph, 2026-12-18).

| Route | q0 | q1 | Bag | F / V / M | Chapel memory |
|---|---|---|---|---|---|
| Keep | a take (+V1) | b pray (+F1) | brass-key held × 1 | 6 / 5 / 3 | locked |
| Spend | a take (+V1) | a open (spend, +M2) | brass-key spent × 0 | 5 / 5 / 5 | unlocked |
| Leave + try | b leave (+F1) | a → fallback "try the locked door" (+V1) | brass-key left × 0 | 6 / 5 / 3 | locked |
| Leave + pray | b leave (+F1) | b pray (+F1) | brass-key left × 0 | 7 / 4 / 3 | locked |

Observation: Keep and Leave+try have **identical numbers** (6/5/3). Only the item state tells them apart.
This is the clearest evidence that numbers alone do not carry author intent.

## 2. Rejected version (glossary entry written number-first)
> **Fides (Đức tin)** 0–10. +1 when Eliora shows piety (leaves the key on the altar, prays). Higher Fides
> means a more faithful Eliora. Taking the key does not raise Fides.

Why rejected:
- It defines a virtue scale: the "pious" option raises the score, the other is by implication a failing.
  The panel then shows "+1 · Để chìa khóa lại trên bàn thờ" beside a 10-segment meter (`PsychePanel.tsx:54`),
  which reads as praise. Combined with q1 (open = +2 Memoria and a memory vs pray = +1 Fides), a
  score-maximising player sees a ranking, which Choice of Games rule 3 warns against (R03-S01).
- "More faithful" is a theological judgement the repository has no canon for; it belongs to eh-theology and Core.
- No reversal, no bound behaviour, no restore invariant.

## 3. Improved version
> **Fides (Đức tin) · PROTOTYPE** Integer 0–10, base 5, clamped after each effect.
> *Meaning for the character:* how far Eliora entrusts the outcome to something beyond her own grip at
> this moment. High: she waits and yields, and may leave doors unopened. Low: she acts on her own reading
> and may lose what patience would have kept. Neither end is the "right" one.
> *Triggers:* q0:b (+1, intent: she leaves the key where it was offered, declining to take), q1:b
> (+1, intent: she kneels instead of forcing the door).
> *Feedback:* panel meter and cause line written from Eliora's side; the choice screen shows outcome
> labels, never numbers.
> *Reversal:* none within a run (no negative delta authored); load or restart replaces the projection.
> *Restore invariant:* Fides = fold of the saved `{nodeId, optionId}` list under the same rules build.
> *Not:* a measure of the player's goodness, of doctrinal orthodoxy, or a gate for a "good" ending.

Observable difference: the rejected text lets a reviewer answer "which choice is better?" from the
glossary; the improved text makes both ends carry a cost and names whose perspective the number
expresses. In the UI the difference shows up as cause-line copy and absence of good/bad colour coding.

Test:
- Review test: give the glossary to a reader who has not seen the scene and ask "which option is
  morally better?". PASS if they cannot answer from the glossary alone.
- Playtest (proposed budget: 5 think-aloud sessions; calibrate by whether ≥2 players use words like
  "points", "good", "bad" for Fides): FAIL triggers DR-05 revisit.

## 4. Keeping, leaving, spending and reloading the key

Transition table (`∅` = not yet in the bag):

| From | Trigger | To | Other effects | Legal? |
|---|---|---|---|---|
| ∅ | q0:a take | held | +V1 | yes |
| ∅ | q0:b leave | left | +F1 | yes |
| held | q1:a open | spent | +M2, memory `chapel` | yes |
| held | q1:b pray | held | +F1 | yes (self-loop) |
| left | q1:a (fallback, key not held) | left | +V1 | yes (self-loop) |
| left | q1:b pray | left | +F1 | yes |
| spent | any rule | held | — | **no (resurrection)** |
| left | any rule | held / spent | — | **no** until the author defines "return to the altar" |
| any | load a save | projection of that save | — | always (not a transition; a replacement) |

Reload cases:

| Case | Steps | Expected after load | Why (code) |
|---|---|---|---|
| R1 save-then-spend | q0:a → quick save at q1 → q1:a → quick load | held × 1, M3, chapel locked, at q1 | DR-02 chain; `psyche.test.ts:84-105` |
| R2 save-after-spend | q0:a → q1:a → save → load | spent × 0, one row, M5 | same fold, same list |
| R3 autosave at choice | entering q1 autosaves (`persistence.ts:238-240`) → spend → load that auto slot | held × 1 | auto slot holds the pre-spend list |
| R4 load other route | holding the key, load a Leave save | left × 0 | RESTORE replaces, never merges (`reduce.ts:34-44`) |
| R5 rules edited between save and load | save on Spend route, ship rules where q1:a keeps the key, load | bag changes silently to held × 1 | rules not versioned (DR-03) |

**Can restore duplicate the spent key?** No, under current code, because the projection is derived from
the decision list alone: the save carries only `{nodeId, optionId}` (`persistence.ts:143-145`), RESTORE
replaces the decision list with the verified saved one (`reduce.ts:41`), `getPsyche` recomputes on the new
state object (`createSession.ts:110`), and `derivePsyche` keeps one `Map` entry per item and derives
`count` from state (`psyche.ts:37, 51, 69`). Full chain: [rationale DR-02](rationale.md).

Failing-test idea kept for the day that changes (do not add now; it passes today):
```ts
// If inventory ever becomes counted or persisted in flags, this must still hold.
it('R1 then R2 never shows more than one brass-key row or count > 1', async () => {
  // drive session: q0:a, QUICK_SAVE at q1, CHOOSE a, QUICK_LOAD, CHOOSE a, QUICK_LOAD
  // expect every getPsyche() along the way: rows('brass-key') === 1 && count <= 1
})
```
Failing **today** (proposal DR-03): same save, rules A vs rules B → expect different `contentVersion`.

## 5. Second failure scenario: dishonest delta at the bound
Suppose a later scene starts Voluntas at 9 and q0:a gives +2. `derivePsyche` clamps to 10 but stores
`lastDelta = 2` (`psyche.ts:48-50`); the panel says "+2" and the meter moves one segment. The audit
reports `honest-delta: voluntas shows +2 but moved 9 → 10` (fixture test in `scripts/audit-psyche.test.mjs`).
Fix proposal: store the applied change (DR-06). Not reachable with today's numbers.

## 6. When not to use this technique
A pure flavour choice that should leave no mark (e.g. which candle to look at first in a mock line) must
not get a stat delta "so the choice matters". Choice of Games allows such choices when the player does not
feel cheated (R03-S01 rule 5). Adding +1 Memoria would make the number noise and push the scale toward
the bound. Record it as "no psyche effect, intent: atmosphere" in the ledger instead.

## 7. Contradictory evidence
Choice of Games says do not hide consequences (R03-S01); the moral-score concern says do not show a number
as a verdict. Same authority rank (practitioner guidance vs our own PROPOSAL). Per the shared method,
keep both visible and prefer the reversible option: show consequences as labels (`offers`) before the
choice and numbers after, attributed to the character. If Core wants numbers before the choice, that is
a design decision; ask one question and stop that branch.
