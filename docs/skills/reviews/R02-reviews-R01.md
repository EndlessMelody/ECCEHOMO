---
type: review
tags: [eccehomo, skills, review, R02, R01]
---

# R02 (eh-continuity) reviews R01 (eh-story) · adversarial, round 2

Scope: `.claude/skills/eh-story/assets/scene-brief.prototype-example.md` (hardest example) and `assets/story-bible.prototype-example.md` §1, §2, §8. R01's folder was not edited. All story material is **PROTOTYPE** (`src/content/psyche.ts`, uncommitted). Read on 2026-12-19.

## Test I ran
I built two ledgers from the scene: lines L2, L6 and M1, the inner choice c (a "Tự mở cửa" / b "Đưa chìa khóa cho người canh"), and q1:a after the merge.
- `.claude/skills/eh-continuity/assets/chapel-threshold.counterexample.json`: the scene **as written**, placed after q0 in the shared block, with the item states `psyche.ts` supports today.
- `.claude/skills/eh-continuity/assets/chapel-threshold.ledger.json`: the improved version. Scene lines are guarded on `held`, `given` is a PROPOSAL state, and q1:a falls back when the key is not in hand.

Command (from repo root): `node .claude/skills/eh-continuity/scripts/check-ledger.mjs <file>`. Actual output:
```
== chapel-threshold.counterexample
FAIL [transition] event Cb moves item:brass-key "held" -> "given" on route Ab; allowed from "held": ["spent"]
FAIL [transition] event Cb moves item:brass-key "held" -> "given" on route Ab-q1a; allowed from "held": ["spent"]
FAIL [prerequisite] event Q1a requires item:brass-key="held" but route Ab-q1a has "given"
FAIL [prerequisite] event Q1a requires world:key-holder="Eliora" but route Ab-q1a has "keeper"
FAIL [transition] event Q1a moves item:brass-key "given" -> "spent" on route Ab-q1a; allowed from "given": []
FAIL [shared-line] line L2 at m1.0 asserts item:brass-key="held" but route B has "left"
FAIL [shared-line] line L6 at m1.0 asserts item:brass-key="held" but route B has "left"
FAIL [shared-line] line M1-alt-rejected at M1 asserts world:key-holder="Eliora" but route Ab has "keeper"
FAIL [shared-line] line PsychePanel-held-note at M1 asserts world:key-holder="Eliora" but route Ab has "keeper"
FAILED: 5 shared line(s), 5 route(s), 9 fail, 0 warn
exit=1
== chapel-threshold.ledger
OK: 4 shared line(s), 6 route(s), 0 fail, 0 warn
exit=0
```
M1 "Cánh cửa vẫn đóng." **passes** on both inner branches (Aa, Ab). R01's claim at brief:70 holds.

## Findings
| # | Severity | Where | Finding | Fix |
|---|---|---|---|---|
| 1 | **blocking** (before any content ships) | brief:31, :34, B-b1 | Option b ("hand the key over") puts the key in a state `psyche.ts` does not have. `derivePsyche` (`psyche.ts:51`) would still report `held` on route Ab. The Psyche panel would show "Lạnh trong lòng bàn tay" (`psyche.ts:48`), and q1 would offer "Mở cửa nhà nguyện bằng chìa khóa" (`resolve`, `psyche.ts:27-32`) for a key the keeper now holds. M1 is safe, but the very next choice is not. R01 flags the hand-off (brief:34), but "Why M1 is safe" (brief:70) stops at M1. | Before writing option b: eh-psyche defines the state (`given`, PROPOSAL) and its transitions. q1:a then needs a guard or a fallback on `given`. Add the q1 offer to brief §7 Handoffs. |
| 2 | should-fix | brief:15-16, L1–L7 | The brief places the scene "after q0, before q1, on the route where Eliora took the key". In the mock, that span is the shared block `m1.0…m1.19` (`scripts/mock.mjs:26-32`). Both routes pass through it, and it has no choice. L2 and L6 presuppose `held` and fail on route B (output above). The intent is right, but nothing in the brief enforces it. | Give a real node position. Then either guard the whole scene on `item:brass-key=held`, or place it inside branch q0.a (only 5 lines in the mock, with no room for an inner choice). |
| 3 | should-fix | brief B-a1 "Ổ khóa lạnh hơn cô nghĩ." | Narration reports what Eliora expected ("than she thought"). That breaks the access rule R01 sets for narration in bible §4: external only, what a camera and a nose could record. In my matrix this is a speaker-knowledge leak: NAR states one of Eliora's internal states. | Write it externally, e.g. a line about her hand drawing back from the metal (wording is R01's job). |
| 4 | should-fix | bible F-04 "Routes where true: q1.a only" | This mixes up world truth and knowledge. What is behind the door is true on every route. Only *learning* it depends on the route, and only q0.a then q1.a gets there: q0.b then q1.a hits the fallback (`psyche.ts:71`). My ledger shows that as route A1 only. | Split the row into world truth (all routes, PROTOTYPE) and "Eliora and player know" (q0.a→q1.a), or add the two columns from my knowledge matrix. |
| 5 | should-fix | bible §8 spoiler gates | The bible lists the memory note but not the item note "Vừa với ổ khóa nhà nguyện" (`psyche.ts:48`). The Psyche panel shows it right after q0.a, so it ties the key to the chapel before the scene or q1 does. The brief also says the scene "may assert the door is locked". That is fine (`psyche.ts:58`), but the player may already know the key fits. | Add a gate row for the `held` item note, with reveal timing after q0.a. Also add one for any future `given` note. |
| 6 | note | bible §1 source of truth vs my ledger | The order matches my ranking: code (`psyche.ts`) beats the bible. F-03 says "Depends on R02 ledger", but the ledger is a check *derived from* `psyche.ts`, not a source. "Lines as shipped … wins over everything the player sees" is circular wording. | F-03: depends on `psyche.ts`; verified by the R02 ledger. |
| 7 | note | bible P-01 | "Routes that do not" leaves out q0.b→q1.a (the fallback: she tries the locked door). That route plants the promise more strongly than q1.b does, and it still does not pay it off. | List it explicitly. |
| 8 | note | brief §3 V1–V3 | Passes the knowledge check. World truth for F-05 stays UNKNOWN in all three variants, and V2's "người ta dắt tôi" is marked as a character claim, which matches my `belief:` layer. Keeper lines assert only what the keeper saw in L2. | none |
| 9 | note | brief:70 | The rejected merge line "Cô siết chặt chìa khóa" fails on Ab, which confirms R01's prediction (my `M1-alt-rejected`). | none |

## Consistency verdict
- **Source of truth:** consistent with my ledger, apart from finding 6 (wording only).
- **Spoiler gates:** one gap (finding 5).
- **Canon status register:** F-04 conflicts with my knowledge matrix (finding 4).
- **Merge discipline:** M1 is correct. The open risk is what follows M1 (findings 1 and 2).

Nothing is promoted to canon. `given` is a PROPOSAL for eh-psyche/Core.
