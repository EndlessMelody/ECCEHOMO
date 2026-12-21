# Transition matrix (eh-runtime)

Checked against `feat/p-005-living-cathedral` @ `7169d9c` + working tree, 2026-12-18. Rows marked WIP depend on uncommitted files (`createSession.ts`, `readingController.ts`, `contracts/view.ts` were modified; the change adds the `'psyche'` overlay and `getPsyche`, not timing logic). Code wins over this table; re-verify line numbers before quoting.

Vocabulary (first use):
- **Stamp** — `{runId, epoch, seq, nodeId}` copied from the view the input was issued from (`contracts/runtime.ts:4`). *Fresh* = equal to the current one; *stale* = any field differs.
- **Epoch** — counter bumped by START, RESTORE and RETURN_TITLE (`reduce.ts:31,41,49`); makes all older stamps stale.
- **Active clock** — monotonic time that stops while any pause reason is held (`readingTiming.ts:12-30`).
- **Pause reasons** — overlays `save-dialog | confirmation | settings | backlog | system-menu | extras | info | psyche(WIP)`, plus `hidden` and `disconnected` (`readingController.ts:32,37`).
- **Display state** — R revealing (dialogue, text incomplete) · W waiting (dialogue, complete) · C choosing (choice screen; controller holds no `line`) · E end · T title. **P** = any of these with ≥1 pause reason.
- **Mode** — manual (auto=false, skip=false), Auto, Skip toggled (`skip`), Skip held (`skipHeld`).

## Layer 1 · Engine `reduce(state, command, graph)` (FACT, `src/engine/reduce.ts`)

Order of checks: START → RESTORE → RETURN_TITLE → title guard → stale stamp → node-kind guard.

| Phase / node | Command | Verdict | Next state | Effects |
|---|---|---|---|---|
| title | START | accepted | playing, epoch+1, seq 0, entry | `NODE_ENTERED` (+`RUN_ENDED` if entry is end) |
| title | ADVANCE / CHOOSE | ignored | unchanged | `REJECTED guard` (:52) |
| title | RETURN_TITLE | ignored | unchanged | `REJECTED guard` (:47) |
| any | RESTORE valid path | accepted | playing/finished, **epoch+1**, saved runId/seq/nodeId, rebuilt decisions | `RESTORED` only — no `NODE_ENTERED` replay (:42) |
| any | RESTORE invalid | ignored | unchanged | `REJECTED invalid` (:38) |
| playing/finished | START | ignored | unchanged | `REJECTED guard` (:30) |
| playing/finished | RETURN_TITLE epoch≠ | ignored | unchanged | `REJECTED stale` (:48) |
| playing/finished | RETURN_TITLE epoch= | accepted | title, epoch+1 | none |
| playing/finished | ADVANCE/CHOOSE stale stamp | ignored | unchanged | `REJECTED stale` (:53-60) |
| playing · line | ADVANCE fresh | accepted | seq+1, `node.next` | `NODE_ENTERED` (+`RUN_ENDED`) |
| playing · line | CHOOSE fresh | ignored | unchanged | `REJECTED guard` (:70) |
| playing · choice | ADVANCE fresh | ignored | unchanged | `REJECTED guard` (:66) |
| playing · choice | CHOOSE unknown option | ignored | unchanged | `REJECTED guard` (:72) |
| playing · choice | CHOOSE valid | accepted | seq+1, decision `{seq, nodeId, optionId}` appended | `NODE_ENTERED` |
| finished · end | ADVANCE/CHOOSE fresh | ignored | unchanged | `REJECTED guard` |

Idempotency: a second identical ADVANCE/CHOOSE carries the old seq → stale (`reduce.test.ts:56`). RESTORE of the same run twice yields the same run with a higher epoch each time.

## Layer 2 · Session gate (`createSession.ts:195-218`) — FACT/WIP

| Intent | Gate before reducer | Then |
|---|---|---|
| READ_ADVANCE `{at}` | `reading.advance(at)` must return true (:196) | reducer ADVANCE |
| CHOOSE | dropped if `reading.isPaused()` (:197) | reducer CHOOSE; `reading.noteChoice` |
| ADVANCE `{at}` | **none** (:171) — hazard, UI must not use it | reducer ADVANCE |
| START / RETURN_TITLE | none | reducer |
| CONTINUE / LOAD / QUICK_LOAD | none (persistence) | RESTORE via `send` (:158-161) |
| SAVE / QUICK_SAVE | none | persistence only, no reducer |

Intents raised synchronously while another is handled are queued and drained in order (:180-193). After any accepted step: media retired/entered, `reading.show(view, transition)` with `reset` for START/RESTORE, `advance` for ADVANCE, `undefined` for CHOOSE (:140-143).

## Layer 3 · Reading controller (`readingController.ts`) — mode × display × input

| # | Input | Display | Mode | Verdict | Effects / state change | Anchor / test |
|---|---|---|---|---|---|---|
| 1 | READ_ADVANCE fresh | R | any | accepted as *complete reveal*; returns false → **no reducer call** | `finishReveal`; `reschedule` rebases Auto deadline to ≥ now+350 | :314-320; test :214 |
| 2 | READ_ADVANCE fresh | W | any | accepted → reducer ADVANCE | next `show(…,'advance')` marks departed line read, appends backlog | :315-317, :215-218 |
| 3 | READ_ADVANCE stale | R/W | any | ignored silently (no `REJECTED`) | none | :315; test :65 |
| 4 | READ_ADVANCE | C/E/T | any | ignored (`line` null) | none | :315 |
| 5 | READ_ADVANCE | P | any | ignored; reveal **not** completed | none | :315; test :80 |
| 6 | CHOOSE fresh valid | C | any | accepted (Layer 2) | `show(dialogue, undefined)`: Auto kept, Skip kept (`keepAuto` true for dialogue) | :222 |
| 7 | CHOOSE | C+P | any | ignored at session gate | none | createSession :197 |
| 8 | toggleAuto | R/W | manual/skip | Auto on; Skip off; if already past deadline `autoNotBefore = now+350` | timer scheduled | :278-287; test :194 |
| 9 | toggleAuto | R/W | Auto | Auto off | timer invalidated | :285 |
| 10 | toggleAuto / toggleSkip / setHudHidden | C/E/P | any | ignored | none (HUD button is a no-op here) | :279, :289, :310 |
| 11 | toggleSkip | R/W | any | Skip flips; Auto off when Skip on | skip timer if line read | :288-294 |
| 12 | setSkipHeld | any | any | flag updated | schedules only with a line and no pause | :295-300 |
| 13 | Skip timer fires | R/W, read line, token+stamp valid | Skip | accepted | `finishReveal` then `requestAutoAdvance(stamp)` → READ_ADVANCE → row 2 | :127-132 |
| 14 | Skip scheduling | R/W, **unread** line | Skip toggled / held | toggled Skip turns off; held Skip waits | none | :121-124 |
| 15 | Auto timer fires, `activeNow < deadline` | R/W | Auto | re-arm | new timer | :145-147 |
| 16 | Auto timer fires, due, token+stamp valid, unpaused | W | Auto | accepted | `requestAutoAdvance(stamp)` → READ_ADVANCE → row 2 | :149 |
| 17 | any timer/frame callback with old token, old stamp, paused or disposed | any | any | ignored | none | :106, :128, :143 |
| 18 | `setOverlay(x,true)` / hidden=true | any | any | pause | active clock frozen; frame+Auto timers cancelled and token bumped; nothing rescheduled | :161-173 |
| 19 | last pause reason released | any | any | resume | `reschedule` with *remaining* active time; no catch-up | :172; test :167 |
| 20 | detach (`connect()` cleanup, StrictMode) | any | any | pause `disconnected`; all overlay reasons cleared | listeners removed | :201-207; test :108 |
| 21 | `show(choice,'advance')` | → C | Auto | Auto := `gameplay.autoAfterChoice` (default **false**) | no timer (no `line`) | :222; settings.ts:109; test :194 |
| 22 | `show(choice,'advance')` | → C | Skip toggled | Skip off if `stopSkipAtChoices` (default **true**) | none | :223 |
| 23 | `show(end)` | → E | any | Auto off, Skip off | none | :222-223 |
| 24 | `show(view,'reset')` (START/RESTORE) | any | any | Auto off, Skip off, HUD visible, backlog `[]` | read history kept | :217-232; test :293 |
| 25 | settings change (speed, reduced motion) | R | any | reveal slope changed, progress kept | reschedule | :188-194, readingTiming :107-112 |
| 26 | dispose | any | any | all later calls no-op | timers/frames cancelled | :322-332 |

## Choice-arrival invariants to assert
- Display C has no `line`, so `scheduleAuto`/`scheduleSkip` return early: **neither Auto nor Skip can ever pick an option**, whatever the toggles say (:119, :138).
- With defaults, entering C turns Auto and Skip off (rows 21-22). With `autoAfterChoice: true`, `controls.auto` remains true during C and Auto resumes on the next dialogue (row 6) — a deliberate setting, diverging from §8 "Dừng auto và skip" (see worked-example, contradictory evidence).
