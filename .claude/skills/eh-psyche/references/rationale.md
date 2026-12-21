# eh-psyche · rationale (decision records)

Format: [shared decision record](../../../../docs/skills/shared/decision-record.md). Source IDs: [sources.md](sources.md).
Repository lines verified on `feat/p-005-living-cathedral` @ 7169d9c plus the uncommitted Glass UI working
tree, 2026-12-18. Psyche content is PROTOTYPE.

### DR-eh-psyche-01 · Project psyche from accepted decisions; never store it   (label: FACT for current code, PROPOSAL as a rule)
- **What:** stats, items and memories are a pure fold over the run's accepted decisions under one rules
  table. Nothing psyche-specific is persisted.
- **Why:** one source of truth means a load cannot disagree with the route, and an item cannot be
  counted twice by two writers.
- **Evidence and assumptions:**
  - FACT `src/app/psyche.ts:34-77` `derivePsyche(rules, decisions, at?)` builds fresh `Map`/`Set` each call.
  - FACT `src/app/persistence.ts:135-148` saves `flags: {}` and `decisions` as `{nodeId, optionId}` only.
  - FACT `src/contracts/view.ts` (WIP) documents `PsycheView` as "never saved".
  - R03-S02 (ink) treats knot read counts as tracked automatically from play history, i.e. derived state;
    R03-S03 (Short) describes qualities as numeric variables that gate storylets. Both are authoring
    tools, not proofs; they show derived counters and explicit qualities are both established patterns.
- **How:** new effects go into `src/content/psyche.ts`; the fold stays in `derivePsyche`; the UI reads
  `session.getPsyche()` only.
- **Alternative (second plausible design, rejected):** an incremental psyche store updated by effects and
  written into `SavedRun.flags` (e.g. `brass_key: "held"`, `fides: 6`). Same criteria: it would make a
  save self-describing and survive rules edits, but it creates a second writer whose value can disagree
  with the decision list, needs reset logic on RESTORE, consumes the 256-flag budget (`save.ts:6`) and
  changes what `SaveV1` means without an ACCEPTed proposal. Rejected while the graph is mock and rules
  are cheap to fold (12 decisions per route, `restore.test.ts:39`).
- **Cost and failure case:** rules edits silently change the projection of existing saves (DR-03).
  Folding cost grows with decision count; `MAX_DECISIONS = 512` bounds it (`save.ts:5`).
- **Verification:** `audit-psyche.mjs` I4/I5; `psyche.test.ts:69-74`, `:84-105`.
- **Revisit when:** real content arrives with loops, repeated choices, timed events, or effects that do
  not come from a choice (e.g. reading a line). Then decide between folding over a richer event log and
  a versioned snapshot (eh-persistence + Core).

### DR-eh-psyche-02 · Restore cannot duplicate or resurrect the spent key (proof by reading)   (label: FACT)
- **What:** the claim "save before spending → spend → load gives exactly one held key" holds by
  construction under current code, not just by test.
- **Evidence chain:**
  1. Saving copies only `{nodeId, optionId}` per decision; item state is not written (`persistence.ts:143-145`).
  2. Loading passes `{runId, nodeId, seq, decisions}` from the slot to `d.restore` (`persistence.ts:257-258`),
     which dispatches `RESTORE`.
  3. `reduce` `RESTORE` (`reduce.ts:34-44`) builds a **new** state whose `decisions` are `check.decisions`
     from `verifyRun` (`replay.ts:11-33`). `verifyRun` reads only the saved run and the graph, so the
     pre-load decision list (which contained `q1:a`) is discarded, not merged.
  4. `getPsyche` (`createSession.ts:106-117`) recomputes whenever the state object changes identity; the
     RESTORE step returns a new object, so the cached "spent" view cannot be served.
  5. `derivePsyche` starts from `new Map()` (`psyche.ts:37`), stores one entry per item id
     (`items.set`, `:51`), and reports `count = state === held ? 1 : 0` (`:69`). There is no accumulator,
     so a count above 1 or two rows for one item is unrepresentable.
- **Therefore:** duplication would require one of: (a) a counter effect (`count += n`), (b) a second,
  persisted or session-level store not cleared on RESTORE, (c) merging old and loaded decisions, or (d) a
  rules entry that sets `held` after `spent` (resurrection, not duplication; nothing forbids it today).
- **Verification:** `psyche.test.ts:84-105`, `glass-ui.spec.ts:148-182`, audit I1/I2/I5.
- **Revisit when:** any of (a)–(d) is introduced, or `RESTORE` stops replacing decisions.

### DR-eh-psyche-03 · Rules are not versioned in the save   (label: PROPOSAL, Core)
- **What:** include a digest of the psyche rules in what a save is checked against (e.g. fold it into
  `contentVersion`), or record rules changes as content-version bumps.
- **Why:** `contentVersion` is `mock-<seed>` (`createSession.ts:152`) and `graphHash` covers the graph
  text only (`createSession.ts:49`). Editing `q1:a` to keep the key would change the bag of every existing
  save on load with no warning. This breaks "same save → same psyche" across builds even though it
  holds within a build.
- **Alternative:** accept drift during prototyping and state it in release notes. Cheaper; acceptable
  only while no player saves matter.
- **Cost:** a content-version bump may mark saves stale (eh-persistence decides the UX).
- **Verification idea (failing today):** vitest: `createSession` with rules A and rules B (one delta
  changed) must report different `contentVersion` in the saved body.
- **Revisit when:** first external build with real saves.

### DR-eh-psyche-04 · Items are state machines with a declared transition table   (label: PROPOSAL)
- **What:** each item lists its states and allowed transitions; `spent → held` and `left → spent` are
  illegal unless the author adds them. Audit I2 enforces the table; a later code proposal may move the
  check into `checkPsycheRules`.
- **Evidence:** R03-S02 (ink lists): a property should hold one value at a time, changed by removing the
  old value before adding the new one; Failbetter (R03-S04) warns that reusing one quality for different
  purposes in different places caused inconsistencies and exploits. `derivePsyche` already models one
  value per item (`Map`), but nothing checks transition legality.
- **Alternative:** counted inventory (`count: number`). Rejected for unique story objects: it makes
  duplication representable and needs separate "spent" bookkeeping.
- **Failure case:** an author needs "find the key again" → add an explicit new state (`recovered`) with
  its own intent line rather than reusing `held`.
- **Verification:** audit test "later rule hands back a spent key" fails as expected.

### DR-eh-psyche-05 · A stat is a character disposition, not a moral score   (label: PROPOSAL)
- **What:** every delta carries an intent line naming whose perspective it expresses; glossary entries
  describe what high and low *mean for the character*, both with a cost; no stat gates a "good" ending.
- **Why:** in the PROTOTYPE, `fides` rises only for leaving the key on the altar and for kneeling to pray
  (`psyche.ts:64, 73`). Shown in the panel as "+1 · <option label>" (`PsychePanel.tsx:54`) on a 10-segment
  meter, this invites reading obedience as virtue and the alternative as a lapse.
- **Evidence:** R03-S01 rule 3: no option should be obviously better or worse, and hiding consequences
  is not the fix. R03-S05 (MDA abstract) frames games as systems analysed from mechanics up to player
  experience; it supports looking at how a number is *experienced*, not prescribing values.
- **Contradiction handled:** R03-S01 argues against hiding consequences; this DR argues against
  numbers reading as verdicts. Resolution: keep consequences visible as *labels and item/memory states*
  before the choice (`offers`), show numbers after, and attribute them to the character.
- **Alternative:** remove numbers entirely (qualitative bands only). Viable; deferred to Core and a
  playtest because it changes the Glass UI §5 brief.
- **Verification:** rubric items M1–M4; playtest question in worked example.
- **Revisit when:** a playtest (think-aloud, ≥5 players, proposed budget) shows players describe a stat as
  "good/bad points", or Core approves canon for what faith means in the story (eh-theology).

### DR-eh-psyche-06 · Delta feedback must report the change actually applied   (label: PROPOSAL)
- **What:** `lastDelta` should equal the clamped change; today it records `effect.delta` (`psyche.ts:48-50`).
- **Why:** at a bound, the panel would show "+1" while the meter does not move. Not reachable with the
  current numbers (max Fides 7), reachable as soon as a stat starts near 10.
- **Verification:** audit I3 (fixture test "clamped stat still shows +1" fails as designed).
