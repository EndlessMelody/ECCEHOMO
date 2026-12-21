# Fake-clock test patterns (eh-runtime)

These are skeletons for a reviewer or implementer. They are **not** in `src/`; adding them is a normal code change on a `feat/*`/`fix/*` branch. Numbers below were derived from the code (`readingTiming.ts`, `settings.ts`) and from the existing assertions in `src/app/readingController.test.ts`; re-run before trusting them.

## Why an injected scheduler, not `vi.useFakeTimers`
- The controller never touches globals; it receives `clock`, `scheduleFrame`, `scheduleDelay`, `getPreferences`, `subscribePreferences` (`ReadingEnvironment`, `readingController.ts:16-27`). The test owns all time.
- `createFakeClock` (`src/app/testing/fakeClock.ts:4-16`) only moves time; it "never schedules real work". The test env in `readingController.test.ts:18-62` adds a timer list with `due`, `canceled`, `fired` flags so a test can call a *cancelled* callback on purpose and prove the token/stamp guard.
- Vitest 5.1.2 `vi.useFakeTimers` documents faking `setTimeout`/`setInterval`/`Date` etc. and `advanceTimersToNextFrame` for rAF, but its guide does not state the default `toFake` list for `performance` (R09-S05, R09-S06). Injection avoids that ambiguity and also lets you simulate "cancelled but already queued" callbacks, which a real fake-timer queue would simply drop.
- Use `vi.useFakeTimers` only for code that calls globals directly (e.g. `browserClock.ts`) — and then assert cancel behavior, not timing semantics.
- For a dependency-free `.mjs` script under a skill's `scripts/`, Node's `context.mock.timers.enable({ apis: ['setTimeout'] })` + `tick(ms)` is the equivalent (R09-S07, docs page is Node v26.15.1; repo runs Node 24 LTS — check the API exists in your Node before relying on it).

## Shared fixture
Reuse `testEnvironment()` from `readingController.test.ts:18-62` (copy it, or propose extracting it to `src/app/testing/` — that is a code change, not a skill action). Key functions:
- `elapse(ms)` — advance wall clock and fire due, uncancelled timers in insertion order.
- `tick(ms)` — advance and run the most recent frame.
- `setPreferences({hidden})` — simulate `visibilitychange`.
- `timers.at(-1)` — the most recently scheduled timer; keep a reference to prove it is stale later.

Reference line `timedLine` (`readingController.test.ts:161-164`): 16 whitespace tokens, 80 graphemes. Default settings: speed 33 → `revealRate` 40 graphemes/s (`settings.ts:55`), so reveal ≈ 2000 ms; reading time 16 × 60000/160 = 6000 ms (`readingTiming.ts:57-61`); autoDelay 50 → factor 1 (`settings.ts:57`). Auto deadline = max(6000, 2000) + 350 = **6350** active ms (matches the assertion at test :174).

## Skeleton A · Auto survives Settings, then stops at a choice (ECCEHOMO test 1)
```ts
import { describe, expect, it } from 'vitest'
import type { Stamp } from '../contracts/runtime'
import { createReadingController } from './readingController'
// + testEnvironment(), line, timedLine from readingController.test.ts

describe('eh-runtime · Auto, overlay, choice', () => {
  it('resumes remaining active time after Settings and never advances from a choice', () => {
    const { env, elapse, timers } = testEnvironment()
    const advances: Stamp[] = []
    const reading = createReadingController(env, (at) => advances.push(at))
    reading.connect()
    reading.show(timedLine)                                   // seq 0, R
    reading.toggleAuto()
    expect(timers.at(-1)?.due).toBe(6350)

    elapse(2000)                                              // active 2000
    const beforePause = timers.at(-1)!
    reading.setOverlay('settings', true)                      // row 18
    elapse(60_000)                                            // wall only
    beforePause.callback()                                    // cancelled-but-queued
    expect(advances).toEqual([])
    reading.setOverlay('settings', false)                     // row 19: 4350 left
    elapse(4349); expect(advances).toEqual([])
    elapse(1);    expect(advances.map((a) => a.seq)).toEqual([0])

    const stale = timers.at(-1)!
    reading.show({ screen: 'choice', key: 'q', at: { ...line.at, seq: 1 }, options: [] }, 'advance')
    stale.callback()                                          // row 17
    elapse(15_000)
    expect(reading.getControlsSnapshot().auto).toBe(false)   // row 21, default autoAfterChoice=false
    expect(advances).toHaveLength(1)
    expect(timers.filter((t) => !t.canceled && !t.fired)).toHaveLength(0)
  })
})
```
Variant: before showing the choice call `reading.updateSettings('gameplay', { autoAfterChoice: true })`; assert `auto` stays `true` **and** still no pending timer and no advance.

## Skeleton B · ADVANCE while revealing completes text first (ECCEHOMO test 2)
Session-level, because the gate lives in `handleIntent`:
```ts
const { env } = testEnvironment()
const session = createSession({ graph, newRunId: () => 'run', reading: env })
session.dispatch({ type: 'START' })
const first = session.getView(); if (first.screen !== 'dialogue') throw new Error('dialogue expected')
session.dispatch({ type: 'READ_ADVANCE', at: first.at })
expect(session.getView()).toBe(first)                              // no navigation
expect(session.reading.getSnapshot()).toEqual({ text: first.text, complete: true })
session.dispatch({ type: 'READ_ADVANCE', at: first.at })
expect(session.getState()).toMatchObject({ seq: 1 })
session.dispose()
```
Already covered by `readingController.test.ts:136-158`; extend it, do not duplicate.

## Skeleton C · Stale stamps rejected at both layers (ECCEHOMO test 3)
```ts
// Reducer layer: REJECTED{stale} effect is observable.
const s0 = reduce(initialState, { type: 'START', runId: 'r' }, graph)
const at = { runId: 'r', epoch: 1, seq: 0, nodeId: graph.entry }
const s1 = reduce(s0.next, { type: 'ADVANCE', ...at }, graph)
const again = reduce(s1.next, { type: 'ADVANCE', ...at }, graph)
expect(again.next).toBe(s1.next)
expect(again.effects).toEqual([{ type: 'REJECTED', reason: 'stale' }])
// Controller layer: silently ignored, reveal untouched (row 3).
reading.show({ ...line, at: { ...line.at, epoch: 2 } })
expect(reading.advance(line.at)).toBe(false)
expect(reading.getSnapshot().complete).toBe(false)
```
Existing coverage: `reduce.test.ts:56,78,108`, `session.test.ts:25,35`, `readingController.test.ts:65`.

## Skeleton D · Hidden tab: no catch-up
```ts
reading.show(timedLine); reading.toggleAuto()
elapse(1000)
setPreferences({ hidden: true })
elapse(10 * 60_000)                 // 10 min hidden; real browsers may also throttle timers (R09-S02, S10)
setPreferences({ hidden: false })
elapse(5349); expect(advances).toEqual([])
elapse(1);    expect(advances).toHaveLength(1)   // exactly one line, never several
```

## Skeleton E · Rapid input
- Two READ_ADVANCE with the same stamp during R → first completes reveal, second navigates; a third with that stamp is stale (controller drops it; if sent as raw ADVANCE the reducer returns `REJECTED stale`).
- CHOOSE while `setOverlay('psyche', true)` (WIP overlay) → state unchanged (`createSession.ts:197`).
- UI-level double click that lands on a new button after a choice is consumed by `followsChoice` (`readingInput.ts:23-28`, 400 ms / 8 px — values are code constants without cited evidence; treat as a **proposed budget**, calibrate with pointer logs on desktop + iPhone 13 e2e).

## Assertion checklist per test
1. Number and stamps of `requestAutoAdvance` calls.
2. `getControlsSnapshot().auto/skip` after each `show`.
3. Pending timers (`!canceled && !fired`) — must be 0 at choice/end/paused.
4. Stale callbacks invoked explicitly after cancellation.
5. `dispose()` at the end, then one more `elapse` proving nothing fires.
