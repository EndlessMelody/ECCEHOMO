# Review rubric · eh-continuity

Apply to every ledger and every shared line under review. A single FAIL blocks the verdict "continuity OK".

| # | Check | Pass | Fail |
|---|---|---|---|
| R1 | Join identified | Join node id named; incoming routes ≥ 2 | "after the choice" without a node id |
| R2 | Canon labels | Every fact labeled CANON (none exist yet), PROTOTYPE or UNKNOWN | A PROTOTYPE fact presented as canon |
| R3 | Route completeness | One route per combination of effect-bearing options before the join, derived from the choice/effect table | Routes missing a `fallback` outcome (e.g. q1:a without key) |
| R4 | Event rows complete | Each event has prerequisites, postconditions, witness, reveal timing | `set` only, no witness for a fact a speaker later states |
| R5 | `asserts` matches text | Every presupposition in the Vietnamese line appears in `asserts` | Line mentions the key, `asserts` is `{}` |
| R6 | Must rule | Checker exit 0; every FAIL fixed by guard, rewrite or move | Exit 1 left, or a FAIL "accepted" without author sign-off |
| R7 | Dead lines | No WARN dead-line, or each explained | Guard that never holds |
| R8 | Item transitions | `transitions` present for every item; no resurrection (spent → held) | Item without transitions |
| R9 | Knowledge layers | Speaker states only `knows:<speaker>` facts; player-reliant lines guarded by `player:` facts | Narration reveals the cloth to a player who never saw it |
| R10 | Counterexample kept | Rejected version stored as a ledger that exits 1 | Only the passing ledger exists |
| R11 | Restore | Any item/memory fact is derived from decisions (anchors in SKILL.md); otherwise routed to eh-psyche/eh-persistence | New stored inventory proposed without Core |
| R12 | Deliberate ambiguity | Unreliable passages recorded as `belief:`, not "fixed" | Author's intended ambiguity removed |

Severity for a FAIL: **critical** (contradicts the immediately preceding choice or makes a consumed item reappear), **major** (contradicts an earlier choice on the same run), **minor** (speaker knows more than plausible but no route contradiction), **style** (common-fact rewrite reads flat; send to eh-story).
