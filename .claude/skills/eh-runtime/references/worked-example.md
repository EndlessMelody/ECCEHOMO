# Worked example (eh-runtime): "Auto keeps running after the panel closes and jumps the choice"

Route-in request (topics-kit R09): *Auto tiếp tục chạy khi đóng mở panel và làm nhảy choice.* Jargon: **Auto** = the reading mode that advances lines on a timer; **reveal** = the typewriter showing graphemes over time; **stamp** = the `{runId, epoch, seq, nodeId}` of the view an input came from; **active clock** = time that stops during pauses.

## Rejected version (a plausible but wrong patch)
A contributor wants Auto in the line component:
```tsx
// ReadingLine.tsx (rejected sketch, never committed)
useEffect(() => {
  if (!auto) return
  const id = setTimeout(() => dispatch({ type: 'ADVANCE', at: vm.at }), delayMs(vm.text))
  return () => clearTimeout(id)
}, [auto, vm.key])
```
What goes wrong, each against a FACT:
1. **Overlay does not pause.** Opening Settings does not change `auto` or `vm.key`, so the timeout fires behind the panel. The repo requires pause by reason (`readingController.ts:161-173`, §8 `system-design.md:397`).
2. **Close restarts or loses time.** If the author adds `settingsOpen` to deps, cleanup clears the timer and the effect restarts the *full* delay on close; without it, wall time keeps running. Either violates "count the remaining time".
3. **Reveal bypass.** Raw `ADVANCE` skips the reveal gate (`createSession.ts:171` vs `:196`), so a half-shown line can be left.
4. **"Jumps the choice".** If the next node is a choice, the effect unmounts with the line, but a pending timeout from a *previous* render (StrictMode setup→cleanup→setup in dev, R09-S01) or a late callback can still dispatch an `ADVANCE` with the old stamp. The reducer rejects it (`reduce.ts:53-60`), but a variant that re-reads the *current* view stamp at fire time (`at: session.getView().at`) would advance the new line or hit a guard at the choice — this is how "jump" bugs appear.
5. **Hidden tab.** Chrome may batch the timeout to a once-per-minute check after 5 hidden minutes (R09-S10); on return the line advances immediately — catch-up, which §8 step 6 forbids.

## Improved version (what the repo already does)
- Auto is owned by `createReadingController`; the timer captures the stamp and a generation token at scheduling time and rechecks both plus `isPaused()` at fire time (`:136-151`).
- Opening Settings calls `setOverlay('settings', true)` → active clock frozen, timer cancelled, token bumped; closing schedules `deadline − activeNow` (`readingTiming.ts:12-30`).
- The timer asks the session (`requestAutoAdvance` → `READ_ADVANCE`), which passes the reveal gate before the reducer.
- Entering a choice leaves no `line`, so no timer can be armed; Auto is turned off unless `autoAfterChoice` (`:222`).

## Observable difference
With `timedLine` and defaults (deadline 6350 active ms), open Settings at 2000 and keep it open 60 s:
- Rejected: advance happens behind the panel at ~6350 wall ms (or 6350 ms *after* closing if deps restart it).
- Improved: no advance while open; exactly one advance 4350 ms after closing; at the choice, `controls.auto === false` and 15 s later still no advance.

## Test
`src/app/readingController.test.ts:167-192` (remaining time across overlapping pauses) and `:194-212` (Auto stops at choice), both passing in the repo; the combined path is Skeleton A in [fake-clock-tests](fake-clock-tests.md). Filled trace: [assets/command-trace-eccehomo.md](../assets/command-trace-eccehomo.md).

## Second failure scenario: held Skip across a hidden tab
Player holds Ctrl (skip) and switches tabs; `keyup` never arrives. Without `GameShell.tsx:111` (`releaseSkip` on `document.hidden`) the controller would keep `skipHeld = true` and resume skipping on return. Expected: on hide, `setSkipHeld(false)` and pause `'hidden'`; on show, manual mode, no catch-up. Also Skip stops before an unread line (`readingController.ts:121-124`). Test: Skeleton D plus an e2e in `tests/e2e/reading-controls.spec.ts` (dispatch `visibilitychange` via `page.evaluate`) — e2e not run by this researcher.

## When not to use this technique
- The Living Cathedral background (`src/stage/cathedral/*`, WIP `pacer.ts`) animates on its own frame loop; it should *observe* pause (via `subscribePause`) but must not be stamped or routed through `dispatch` — that is `eh-performance` / `eh-media` territory.
- Wall-clock data such as `savedAt` in saves (`createSession.ts:153` `now`) must stay ISO wall time, not the active clock.
- Purely cosmetic UI toggles (HUD hidden, panel tab selection, the PROTOTYPE Psyche panel tabs) need no stamp; adding stamps there adds false "stale" drops.

## Contradictory evidence
Rank: committed code/tests > Core-approved docs > design intent (§) > external sources. `docs/system-design.md` is design intent (v2.0); it is not marked Core-approved for these lines.

| Topic | Design says | Code does | Handling |
|---|---|---|---|
| Skip rate | ≤ 10 lines/s (`system-design.md:414`) | `SKIP_INTERVAL_MS = 60` ≈ 16.7 lines/s (`readingController.ts:30`) | Report both; ask Core whether to change the constant or the doc. Do not edit either silently. |
| Choice stops Auto/Skip | always (`:367`, `:412` "Choice luôn dừng") | settings `autoAfterChoice` (default false) and `stopSkipAtChoices` (default true) (`contracts/settings.ts:109`); options are never auto-picked either way | Defaults match intent; the opt-in is a product decision → Core. |
| Who manages modes/overlays | XState (`:203`) | plain closure in `readingController.ts`; XState only holds `{run,last}` | See rationale "second plausible design". |
| Read-history key | `contentVersion/locale/nodeId/textHash` (`:413`) | nodeId only (`readHistory.ts:2`) | Risk: changed text at the same nodeId counts as read and is skippable. PROPOSAL for Core, involves `eh-persistence`. |
| Typewriter default | 40 g/s (`:410`) | speed 33 → `revealRate` 40 g/s (`settings.ts:55,103`) | Consistent. |

If a divergence changes player-visible behavior and cannot be settled by a test, ask Core one question and stop that branch.
