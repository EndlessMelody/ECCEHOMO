---
type: reference
tags: [eccehomo, skills, shared]
---

# Decision record and evidence labels (canonical)

Every `eh-*` skill uses this format for any high-impact rule or recommendation. Keep it short: rationale, not private reasoning.

## Evidence labels
| Label | Means | Example |
|---|---|---|
| FACT | Verified in code, tests, a spec or a primary source, with a locator | `src/contracts/save.ts:43` sets `schemaVersion: 1` |
| CANON | Story fact approved by Core in a committed document | none exist yet (see [project-facts](project-facts.md)) |
| OBSERVATION | Something measured or seen, with conditions (viewport, device, seed, build, timecode) | p95 frame time 14.2 ms, Chrome 1xx, 1280×720, seed 42017 |
| INTERPRETATION | A reading of a text, scene or data that others could dispute | "The title in John 19:19 functions as mockery" |
| PROPOSAL | A recommendation that needs Core (or the author) to accept | "Add `outbox` store in DB v2" |
| UNKNOWN | Not established; say what would establish it | WebKit glyph coverage on a real iPhone |

A PROTOTYPE tag may be added to any of these when the subject is the uncommitted Psyche working script (`Eliora`, `brass-key`, `fides/voluntas/memoria`).

## Decision record template
```markdown
### DR-<skill>-<nn> · <short title>   (label: PROPOSAL)
- **What** changes:
- **Why** (player or developer problem it addresses):
- **Evidence and assumptions:** (each line labeled; source IDs from docs/skills/sources.json)
- **How** to implement or author it:
- **Alternative** evaluated under the same criteria:
- **Cost and failure case:**
- **Verification** (command or review check, expected result):
- **Revisit when:**
```

## Contradictory evidence
1. Rank by authority for the domain: committed code and tests > Core-approved docs > design intent (§ of system-design) > primary external source > scholarship > guides > opinion.
2. If two sources at the same rank disagree, keep both visible, state which assumption selects each, and prefer the reversible option.
3. Never resolve by majority vote or by the most recent message. Never promote a plausible interpretation to CANON.
4. If the disagreement changes the outcome materially and cannot be tested, ask Core one targeted question and stop that branch.
