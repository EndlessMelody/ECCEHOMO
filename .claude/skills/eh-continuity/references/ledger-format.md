# Ledger format `eh-continuity-ledger/1`

Read by `scripts/check-ledger.mjs`. JSON, UTF-8. Unknown top-level keys (`label`, `graph`, notes) are ignored, so keep provenance there.

| Field | Type | Meaning |
|---|---|---|
| `schema` | `"eh-continuity-ledger/1"` | Required. Anything else → exit 2. |
| `initial` | `{ key: value }` | State before the first event. A key absent here reads as `undefined`, which never matches an assertion: initialise every key you assert. |
| `transitions` | `{ key: { fromValue: [toValue…] } }` | Optional. Any `set` that changes `key` to a value not listed under its current value is a FAIL (`transition`). Use for items (a spent key cannot return). |
| `events[]` | `{ id, set, requires?, at?, note?, witness? }` | `set` = postconditions. `requires` = prerequisites; a value or a list of allowed values. `at`, `note`, `witness` are documentation. |
| `routes[]` | `{ id, events: [eventId…] }` | One path class into a join, events in story order **up to that join**. |
| `sharedLines[]` | `{ id, join, incoming: [routeId…] (≥2), text, asserts, guard? }` | A line after a join. `asserts` = what the line takes as true. `guard` = the condition under which the line is shown; routes failing the guard are skipped. |

Values are JSON scalars compared with `Object.is` (so `"held"` ≠ `true`, `1` ≠ `"1"`). A list means "any of".

## Key conventions (the four knowledge layers)
| Prefix | Layer | Example |
|---|---|---|
| `world:` | world truth (what is the case in the fiction) | `world:chapel-door-locked` |
| `belief:<actor>:` | what a character believes, possibly false | `belief:Eliora:key-fits-chapel` |
| `knows:<actor>:` | what a character knows (true belief with grounds); speaker knowledge uses the speaker's actor | `knows:Eliora:key-on-altar` |
| `player:` | what the player has been shown (reveal timing) | `player:chapel-cloth` |
| `item:` | inventory state | `item:brass-key` = `absent/held/left/spent` |
| `memory:` | unlocked memory (Psyche PROTOTYPE) | `memory:chapel` |

The checker treats keys as opaque strings; the prefixes are for humans and reviewers. A shared line spoken by actor X should normally assert `knows:X:…` (or `belief:X:…`) rather than `world:…`, and rely only on `player:…` facts for anything it does not explain.

## What the checker does not do
- It does not read the game graph; you list routes by hand (or generate them). Mismatched route lists are the main residual risk (see rationale DR-03).
- It does not parse Vietnamese text; `asserts` is the author's declaration of what the line presupposes. A reviewer must check that `asserts` matches the text.
- It does not model loops or counts; use one route per loop iteration count you care about.
