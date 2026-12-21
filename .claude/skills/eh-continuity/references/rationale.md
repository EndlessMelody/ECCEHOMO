# Rationale · eh-continuity

Format: [decision record](../../../../docs/skills/shared/decision-record.md). Source IDs refer to [sources.md](sources.md).

### DR-continuity-01 · Shared lines obey the must rule   (label: PROPOSAL)
- **What:** A line after a join may presuppose a fact only if that fact holds on every incoming route on which the line is shown. Otherwise guard it, rewrite it to the common fact, or move it before the join.
- **Why:** Players who made choice B must not read text written for choice A. Branch-and-bottleneck structures rely on state-tracking at the rejoin (R02-S04); the alternative is the "gauntlet" feel where choices seem forgotten.
- **Evidence and assumptions:**
  - FACT · Mock joins: `scripts/mock.mjs:26-32` (every choice rejoins after 5 lines).
  - FACT · Engine has no content-level guard; `parseGraph` checks only structure (`src/contracts/graph.ts:65-103`).
  - FACT (R02-S01) · ink provides gathers to rejoin flow and conditional text/choices to vary it by state; this is the authoring pattern the rule mirrors.
  - FACT (R02-S06) · In dataflow analysis, a join keeps a fact for "must" questions by intersection over predecessors. Adapted here by analogy (INTERPRETATION: lines are program points, facts are state).
- **How:** Ledger + `scripts/check-ledger.mjs`; guards later expressed in content (not available in the current `LineNode` schema, see Unresolved).
- **Alternative:** "may" rule (allow a line if the fact holds on *some* route and trust readers to infer). Rejected: produces exactly the brass-key contradiction.
- **Cost and failure case:** More guarded variants to write (cost scales with states at the join, R02-S03). Fails if the ledger's route list is incomplete.
- **Verification:** `node --test …/check-ledger.test.mjs` → 8 pass; counterexample exits 1.
- **Revisit when:** real content lands; the graph gains conditional text or loops.

### DR-continuity-02 · Derive state from decisions; keep the ledger as the authoring record   (label: PROPOSAL)
- **What:** Item/knowledge state for continuity is projected from accepted decisions (as `derivePsyche` already does), and the ledger documents those projections per route. Do not add stored inventory to `SaveV1`.
- **Why:** Derived state cannot drift from the path; a restore reproduces it exactly (worked-example §6).
- **Evidence:** FACT `src/app/psyche.ts:1-3` comment and `:34-54`; FACT `src/contracts/runtime.ts:16-21`; FACT `src/app/persistence.ts:144` `flags: {}`; DESIGN §10 forbids persisting internal snapshots (CLAUDE.md "Save format").
- **Alternative:** store items/knowledge as `flags` in the save. Rejected for now: two sources of truth; a stale or edited flag could assert a key the path never took.
- **Cost:** recomputation each view (cheap at 12 decisions); rule changes silently change old saves' derived state (see failure below).
- **Failure case:** `checkPsycheRules` drops rules whose node vanished and only `console.warn`s (`src/app/createSession.ts:51-53`); a content change can erase an effect and shift continuity without a test failure unless `psyche.test.ts:16-20` catches it.
- **Verification:** `psyche.test.ts:84-105` (vitest, Core runs `npm run verify`).
- **Revisit when:** the graph gets loops or repeated choices; save migration tables (§10) appear.

### DR-continuity-03 · Hand-listed routes, not a graph walker (second plausible design rejected)
- **What:** The checker reads routes the author lists, not `graph.json`.
- **Why:** There is no story in the graph and no fact annotations on nodes; a walker would enumerate 4,096 mock routes (`docs/system-design.md` §11) whose text asserts nothing.
- **Second plausible design:** extend the graph schema with `requires/sets/asserts` per node and run a must-analysis over the real graph in `npm run verify`. Stronger (no missed routes, scales by intersection instead of enumeration), but it changes `src/contracts/graph.ts`, needs an ACCEPTed proposal, and would be designed against a script that is still PROTOTYPE. Recommend revisiting when real content and a guard field exist.
- **Cost / failure:** an author can forget a route. Mitigation: reviewer rubric item R3 (route list derived from the choice table, one row per combination of effect-bearing options).
- **Revisit when:** `LineNode` gains a condition field, or more than ~16 routes per join appear (proposed budget, calibrate on the first real chapter by timing a manual review).

### DR-continuity-04 · Four knowledge layers, not one "flag"
- **What:** Track world truth, character belief/knowledge, speaker knowledge and player knowledge separately.
- **Why:** The same fact can be true in the world, unknown to Eliora and seen by the player (Psyche panel notes), and the line's speaker determines what it may state.
- **Evidence:** R02-S01 shows knowledge chains as ordered facts tested by conditions (ink lists); R02-S05 notes state-gated content needs heavy bookkeeping. INTERPRETATION: the four-layer split is a project choice, not a cited standard.
- **Alternative:** a single boolean per fact. Rejected: cannot express "player saw it, Eliora did not".
- **Revisit when:** a narrator-reliability field enters the story bible (R01 artifact #1).

## Trade-offs summary
Guards multiply text; rewrites to common facts can flatten voice (R02-S03 counterposition: Fabulich prefers stats over remembering specific choices because specific callbacks scale badly). The skill does not forbid specific callbacks; it requires that each one is guarded.
