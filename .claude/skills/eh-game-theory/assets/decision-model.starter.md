---
type: decision-model
owner: eh-game-theory
consumers: [eh-psyche, eh-story, eh-continuity, eh-verification]
status: draft
label: PROPOSAL        # use PROTOTYPE when any Psyche working-script name appears
---

# Decision model · <choice id(s)> · <short title>

Fill every section in order. Leave nothing as "TBD": write UNKNOWN and say what would establish it.

## 0. Provenance
| Field | Value |
|---|---|
| Graph / content checked | `<path>` @ `<commit or "working tree">`, date |
| Psyche rules checked | `src/content/psyche.ts` lines `<a-b>` |
| Outcome method | `derivePsyche` run (command) / hand calculation (say why) |
| Canon status | CANON / PROTOTYPE / mock only |

## 1. Frame (write before any game-theory term)
| Element | Statement |
|---|---|
| Players (who chooses) | |
| Other agents and how their behaviour is set (authored / chance / adaptive) | |
| Observations available at each node | |
| Actions (options per node, ids) | |
| Beliefs (what the player can reasonably expect, first run vs replay) | |
| Ordinal preferences (see §4; ordinal only unless stated) | |
| Horizon (nodes covered; what happens after is out of scope) | |
| Uncertainty (none / unawareness / hidden effects / chance) | |
| Classification | single-agent decision problem / in-fiction model / genuine game (STOP, ask Core) |

## 2. Information sets
| Node | First-time player knows | Does not know / unaware of | Replaying player knows | Same node, different histories distinguishable? |
|---|---|---|---|---|
| | | | | |

## 3. Candidate alternatives and outcomes
| Plan | Path | Motive the option voices | Immediate effects | Delayed consequences | Opportunity cost (best plan given up) | Final outcome attributes |
|---|---|---|---|---|---|---|
| | | | | | | |

## 4. Preference profiles (ordinal)
| Profile | What it cares about, in priority order | Ranking of plans (best → worst; `~` = tie) | Optimal first move |
|---|---|---|---|
| Loyal player | | | |
| Truth seeker | | | |
| Replay optimizer | | | |

Assumptions behind each ordering (label each INTERPRETATION or PROPOSAL):
-

## 5. Dominance audit
| Test | Result | Pass/flag |
|---|---|---|
| Any plan optimal for every profile ("obviously better")? | | |
| Any plan optimal for no profile? | | |
| Cross-profile weak/strict dominance pairs | | |
| Any option whose only difference is hidden from the player at choice time? | | |
| Script output (`dominance-audit.mjs`) exit code and findings | | |

## 6. Replay exploits
| Facility (design § / code) | What it reveals or allows | Deterministic? | Can state be duplicated? | Consequence for the audit | Action |
|---|---|---|---|---|---|
| Quick Save / Quick Load | | | | | |
| Log rollback to checkpoint | | | | | |
| Replay (New Run, read set, Skip Read) | | | | | |
| Restore / import | | | | | |

## 7. Sensitivity test
| Changed assumption | Findings before | Findings after | Flips? | Who decides |
|---|---|---|---|---|
| | | | | |

## 8. Where equilibrium analysis does NOT apply
State why, with the code/design anchor. If an in-fiction model was used, mark it INTERPRETATION and keep it separate.

## 9. Decision records
Use the shared template (`docs/skills/shared/decision-record.md`), one per proposed fix.

## 10. Open questions for the author / Core
1.
