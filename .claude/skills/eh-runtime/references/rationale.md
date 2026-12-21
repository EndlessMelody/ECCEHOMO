# Rationale and decision records (eh-runtime)

Format: [shared decision record](../../../../docs/skills/shared/decision-record.md). Source IDs refer to [sources.md](sources.md) and `docs/skills/research/R09-sources.json`. Repository claims cite file:line as of 2026-12-18.

### DR-eh-runtime-01 · One owner for navigation, two-layer gating   (label: FACT, kept as rule)
- **What:** Only `createSession.dispatch` turns input into reducer commands; the reading controller decides *presentation* (reveal, pause, timers) and may veto an advance, but never calls `reduce`.
- **Why:** Double navigation, skipped lines and "jump over the choice" bugs come from two places deciding at once. §6 statechart row says "Mỗi thời điểm chỉ một nơi quyết định input được nhận" (`docs/system-design.md:203`).
- **Evidence:** FACT `readingController.ts:50` ("The session alone translates input into reducer commands"); FACT `createSession.ts:180-218` single-consumer queue; FACT `reduce.ts:1` ("single owner of navigation, guards, epoch and seq"). External: actors process one message at a time (R09-S04, `#actor-model`); ink's runtime likewise alternates "continue while possible" and "choose an index" (R09-S09) — comparison only.
- **How:** New input paths dispatch an `Intent`; new timing paths call `requestAutoAdvance(stamp)`.
- **Alternative:** let components call `session.reading.advance` and then `dispatch(ADVANCE)` themselves. Rejected: it splits the gate and reintroduces ordering races.
- **Cost / failure:** the queue drains synchronously; a long `handleIntent` blocks input. Not observed.
- **Verification:** `rg "reduce\(" src --glob '!**/*.test.ts'` returns only `engine/` and `createSession.ts`.
- **Revisit when:** a second session-like owner appears (e.g. a server-driven run).

### DR-eh-runtime-02 · Every deferred callback checks a generation token *and* the stamp   (label: FACT, kept as rule)
- **What:** Timer and frame callbacks verify `token === generation`, not disposed, not paused, and `sameStamp` (`readingController.ts:104-106,126-128,140-143`).
- **Why:** A cancelled timeout can already be queued (comment at `:142`); the stamp alone is insufficient after a same-node restore where only epoch differs.
- **Evidence:** React's `ignore`-flag pattern for out-of-order async results (R09-S01, "Fetching data with Effects"); §8 step 5 "Callback cũ phải kiểm tra epoch kể cả khi adapter không hỗ trợ abort" (`system-design.md:405`). Test: `readingController.test.ts:80-106,194-212`.
- **How:** bump the generation in `invalidate*`, capture it before scheduling, compare inside.
- **Alternative:** rely on `clearTimeout`/`cancelAnimationFrame` only. Rejected: cancellation in adapters may be best-effort, and test schedulers deliberately fire cancelled callbacks.
- **Verification:** tests call `stale.callback()` after cancel and expect no advance.
- **Revisit when:** scheduling moves into XState `after` delays or an AbortSignal-based scheduler.

### DR-eh-runtime-03 · Raw `ADVANCE` intent bypasses reveal and pause gates   (label: PROPOSAL)
- **What:** Either remove `ADVANCE` from the UI-facing `Intent` union or route it through `reading.advance` like `READ_ADVANCE`.
- **Why:** `toCommand` maps `ADVANCE` straight to the reducer (`createSession.ts:171`) while only `READ_ADVANCE` is gated (`:196`). A future UI path using `ADVANCE` would skip half-revealed text and advance behind an open overlay. §8 step 3 requires "ADVANCE lúc revealing chỉ hiện đủ chữ" (`system-design.md:403`).
- **Evidence:** FACT current UI uses `READ_ADVANCE` only (`GameShell.tsx:153,424`); FACT `session.test.ts:30-31` uses raw `ADVANCE` to test staleness. Also a test gap: no unit test for CHOOSE dropped while paused (`createSession.ts:197`).
- **How:** keep `ADVANCE` for tests via a test-only helper, or gate it; add a session test for CHOOSE-while-paused.
- **Alternative:** document "UI must use READ_ADVANCE" and lint for it. Cheaper, weaker.
- **Cost / failure:** changing `Intent` touches `contracts/view.ts` (WIP file) and tests; needs Core. Media consequence (OBSERVATION by R10, `docs/skills/reviews/R10-reviews-R09.md` finding 1): a raw `ADVANCE` behind Settings moved the run, `retire` aborted the current voice at once, and the next line's voice started only on resume. The player hears a voice for a line they never saw finish.
- **Verification:** new test: dispatch `ADVANCE` during reveal and while paused → state and media owners unchanged.
- **Revisit when:** any new input surface (gamepad, touch gestures) is added.

### DR-eh-runtime-04 · Pause by reason set on an active clock; no catch-up   (label: FACT, kept as rule)
- **What:** Overlays, `hidden` and `disconnected` are independent reasons; time runs only when the set is empty (`readingTiming.ts:12-30`, `readingController.ts:161-173`). Resume schedules the remaining active time.
- **Why:** §8 "Overlay giữ trạng thái trước khi mở… đếm lại phần thời gian còn lại" and step 6 "không chạy bù" (`system-design.md:397,406`). Browsers stop rAF and throttle timers in hidden tabs (R09-S02, R09-S03, R09-S10), so wall-time catch-up would also be unreliable.
- **How:** new overlays must call `setOverlay(name, open)` symmetrically and be listed in `overlays` so detach clears them (`:37`, WIP adds `'psyche'`). React effect cleanup must mirror setup; StrictMode runs an extra setup+cleanup in development (R09-S01).
- **Alternative:** a single boolean `paused`. Rejected: overlapping Settings + hidden would resume early when one closes (test `:167-192` covers the overlap).
- **Failure case:** an overlay opened imperatively (`GameShell.tsx:85`) survives in UI while a `connect()` re-run clears its pause reason; reachable only if `session` identity changes with a panel open — INTERPRETATION, UNKNOWN whether reachable.
- **Verification:** Skeleton D in [fake-clock-tests](fake-clock-tests.md).
- **Revisit when:** a background-audio mode wants Auto to keep running while hidden (would contradict §8 step 6; Core decision).

### DR-eh-runtime-05 · Test timing with injected scheduler + fake clock   (label: FACT practice, PROPOSAL to extract fixture)
- **What:** Use `createFakeClock` and the `testEnvironment()` scheduler pattern; avoid global fake timers for controller logic.
- **Why:** deterministic, and it can replay cancelled callbacks to prove guards. Vitest 5.1.2 docs do not state whether `performance.now` is faked by default (R09-S05, R09-S06).
- **How / alternative:** see [fake-clock-tests](fake-clock-tests.md). Alternative `vi.useFakeTimers({ toFake: [...] })` is acceptable for adapter code (`browserClock.ts`).
- **PROPOSAL:** extract `testEnvironment()` into `src/app/testing/` so new timing tests do not copy it.
- **Revisit when:** vitest major upgrade or a change to `ReadingEnvironment`.

## Second plausible design (rejected for now): reading modes inside the XState statechart
§6 says "XState quản lý mode và overlay" (`system-design.md:203`) and §8 sketches a statechart with an Overlay state (`:377-397`). The code instead keeps XState as a thin holder of `{run, last}` (`createSession.ts:65-81`) and puts modes, overlays and timers in a plain closure (`readingController.ts`).
- **For the statechart:** visualizable, `after` delays are cancelled automatically when a state is exited, invoked actors stop with their state (R09-S04 `#invoking-and-spawning-actors`).
- **Against (why current code wins today):** parallel regions (display × mode × N overlay reasons × hidden) would multiply states; the active-clock "remaining time" rule does not map directly onto `after` delays measured in wall time; the existing closure has 15 focused tests. Also §10 forbids persisting XState internal snapshots, so nothing is gained for saves.
- **Revisit when:** overlays become nested with their own timing, or a second consumer (e.g. media) needs to subscribe to mode transitions rather than pause listeners.

## Unsupported assumption
`createSession.send` reads `actor.getSnapshot()` immediately after `actor.send` (`createSession.ts:127-128`), assuming XState v5 processes the event synchronously for a started root actor. The Stately actors page does not state this (R09-S04). OBSERVATION: `session.test.ts` and `readingController.test.ts:136` pass, which would fail otherwise. Re-check on any xstate upgrade.
