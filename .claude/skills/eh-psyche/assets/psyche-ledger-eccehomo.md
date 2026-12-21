# Psyche ledger · mock q0–q1 brass key   (status: draft, PROTOTYPE)

Rules file: `src/content/psyche.ts` (uncommitted WIP on top of 7169d9c) · Graph: seed 42017, hash `2f612627…6d7981`
Canon status: **PROTOTYPE**. Character Eliora, stats, key and chapel are the working script, not canon.
Author intent source: UNKNOWN (no Core-approved story). Intent lines below are *proposed readings* of the
working-script labels, written to show the method; the author or Core must confirm or replace them.

## 1. Stat glossary
| Stat | Domain | Bound | Triggers | Meaning for Eliora, high / low (proposed) | Feedback | Reversal | Restore invariant | Not |
|---|---|---|---|---|---|---|---|---|
| fides (Đức tin) | int 0..10, base 5 | clamp per step (`psyche.ts:48`) | q0:b +1, q1:b +1 | High: she entrusts the outcome beyond herself and may leave doors closed. Low: she acts on her own reading and may lose what waiting kept | panel meter + cause line, rail bar; after the choice only | none in-run; load/restart | fold of saved `{nodeId, optionId}` | the player's virtue; doctrinal orthodoxy (eh-theology) |
| voluntas (Ý chí) | int 0..10, base 4 | same | q0:a +1, q1:a fallback +1 | High: she takes and pushes. Low: she yields to the place. Pushing can force a locked door that should stay shut | same | same | same | courage-as-goodness |
| memoria (Ký ức) | int 0..10, base 3 | same | q1:a (key held) +2 | High: past returns, with its weight. Low: she is lighter and less anchored | same | same | same | progress or "completion" score |

## 2. Memories
| Memory | States | Trigger | Feedback | Reversal | Restore invariant |
|---|---|---|---|---|---|
| chapel (Nhà nguyện khóa kín) | locked → unlocked | q1:a while key held | inventory tab note | none in-run | unlocked ⇔ saved list contains q0:a then q1:a |

## 3. Item transition table · brass-key
| From | Trigger | To | Other effects | Legal? |
|---|---|---|---|---|
| ∅ | q0:a take | held | +V1 | yes |
| ∅ | q0:b leave | left | +F1 | yes |
| held | q1:a open | spent | +M2, chapel | yes |
| held | q1:b pray | held | +F1 | yes |
| left | q1:a → fallback "Thử cánh cửa nhà nguyện đã khóa" | left | +V1 | yes |
| left | q1:b pray | left | +F1 | yes |
| spent | any | held | — | **no (resurrection)** |
| left | any | held / spent | — | **no** (undefined by author) |
| any | load | projection of the save | — | replacement |

## 4. Item ledger
| Case | Steps | Bag | F/V/M | Chapel | Evidence |
|---|---|---|---|---|---|
| Keep | q0:a, q1:b | held × 1 | 6/5/3 | locked | `psyche.test.ts:52-54` |
| Leave + try | q0:b, q1:a | left × 0 | 6/5/3 | locked | `psyche.test.ts:57-61` |
| Leave + pray | q0:b, q1:b | left × 0 | 7/4/3 | locked | audit enumeration |
| Spend | q0:a, q1:a | spent × 0 | 5/5/5 | unlocked | `psyche.test.ts:47-51` |
| R1 save → spend → load | q0:a, quick save at q1, q1:a, quick load | held × 1 | 5/5/3 | locked | `psyche.test.ts:84-105`, `glass-ui.spec.ts:148-182` |
| R2 save after spend → load | q0:a, q1:a, save, load | spent × 0, one row | 5/5/5 | unlocked | DR-02 chain |
| R3 autosave at q1 → spend → load auto | auto written on entering q1 (`persistence.ts:238-240`) | held × 1 | 5/5/3 | locked | DR-02 chain (not separately tested) |
| R4 load Leave save while holding | — | left × 0 | 6/4/3 at q1 | locked | `reduce.ts:34-44` replaces, never merges |
| R5 rules edited, old save | Spend save, rules where q1:a keeps key | held × 1 (silent) | changes | changes | DR-03: rules not in `contentVersion` (`createSession.ts:152`) |

## 5. Intent vs number register
| Option | Intent (proposed) | Numbers | Same numbers as another? | Moral-score risk |
|---|---|---|---|---|
| q0:a take | she claims what is in front of her | +V1, key held | — | low |
| q0:b leave | she declines what was offered | +F1, key left | — | **M2**: only Fides-raising pair with q1:b; "leave/pray = faith" |
| q1:a open (held) | she forces the past open | +M2, spent, chapel | — | **dominance**: +2 and a memory vs +1 → send to eh-game-theory |
| q1:a fallback | she tries a door that will not yield | +V1 | Keep and Leave+try both end 6/5/3 | low; numbers cannot tell these routes apart |
| q1:b pray | she kneels instead | +F1 | — | **M1/M2** with q0:b |

## 6. Export to eh-game-theory
| Option | Visible before choosing (`offers`) | Precondition | ΔF ΔV ΔM | Key pre → post | Memory | Σ |
|---|---|---|---|---|---|---|
| q0:a | "Cầm lấy chìa khóa đồng" | — | 0 +1 0 | ∅ → held | — | 1 |
| q0:b | "Để chìa khóa lại trên bàn thờ" | — | +1 0 0 | ∅ → left | — | 1 |
| q1:a | "Mở cửa nhà nguyện bằng chìa khóa" | key held | 0 0 +2 | held → spent | chapel | 2 |
| q1:a′ | "Thử cánh cửa nhà nguyện đã khóa" | key not held | 0 +1 0 | left → left | — | 1 |
| q1:b | "Quỳ xuống cầu nguyện" | — | +1 0 0 | unchanged | — | 1 |
Information note: the q1:a label itself reveals whether the key is held. Numbers are never shown before choosing.

## 7. Audit
`node .claude/skills/eh-psyche/scripts/audit-psyche.mjs` → `{"ok": true, "combos": 4, "prefixes": 8}` (2026-12-18).
Open for Core: (1) confirm or replace the proposed intent lines; (2) DR-03 rules versioning; (3) should numbers stay visible (DR-05).
