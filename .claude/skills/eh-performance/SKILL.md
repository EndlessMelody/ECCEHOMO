---
name: eh-performance
description: >-
  Profile and fix ECCEHOMO rendering cost in the Living Cathedral (three.js, react-three-fiber, postprocessing) and Glass UI. Use to measure or reduce draw calls, frame time, shader compile stalls, fill rate, backdrop-filter blur, bloom or reflector cost, demand frameloop pacing, idle, covered (Settings open) or resumed scenes, quality tiers and auto downgrade, WebGL context loss, dispose and listener leaks, or to fill a performance report. Produces a profile protocol, p50/p95/p99 frame-time samples and cleanup evidence before any code change. Not for Auto or reveal timing (eh-runtime), general test matrices (eh-verification), glass styling (eh-vn-ui) or HTTP caching (eh-cache). Tiếng Việt - đo hiệu năng cảnh WebGL, giảm draw call khi mở Cài đặt, rò rỉ listener; khong dau - giam draw call, canvas bi dong bang.
---

# eh-performance

Measure first, then change one thing, then measure again under identical conditions. This skill is advisory: it grants no write permission and never overrides `.claude/settings.json` or the branch guard.

## When to use
- Lobby/Title or reading scene feels slow, stutters, or heats the device; "giảm draw call của Lobby khi mở Cài đặt".
- A change touches `src/stage/cathedral/**`, the `frameloop`/`invalidate` pacing, `tiers.ts`, postprocessing, `MeshReflectorMaterial`, or `--glass-blur` / `backdrop-filter`.
- Someone proposes a frame-rate, draw-call or memory budget, or asks "is it faster now?".
- Checking T15 (no accumulation of listeners, timers, textures) or the covered/resumed behaviour of the canvas.
- Filling shared artifact #8 (performance report).

## Do not use
- Line reveal speed, Auto/Skip timing, `dispatch` ordering → **eh-runtime**.
- Building the general regression/evidence matrix → **eh-verification** (this skill supplies its performance rows).
- Glass colours, radii, layout, focus rings → **eh-vn-ui**; contrast/reduced-transparency semantics → **eh-a11y-i18n**.
- Bundle caching, chunk hashing, service workers → **eh-cache**.
- What the stained-glass or cathedral imagery means → **eh-theology** / **eh-story**.

## Prerequisite checks
1. Read `CLAUDE.md` and the P-005 sections you will touch (`docs/proposals/P-005.md`, accepted). New dependency (e.g. `stats-gl`, `r3f-perf`, `spector.js`) → STOP, it needs an ACCEPTed proposal.
2. Confirm versions in `package.json`: three 0.187.0, @react-three/fiber 9.8.2, drei 10.7.9, postprocessing 6.39.6. If they differ, re-check API claims in [sources](references/sources.md).
3. Is the machine shared (another session's Playwright or the 5173 dev server)? Then do not measure; frame numbers from a loaded machine are invalid. Write the protocol and hand it off.
4. Is there a baseline report for the same conditions? If not, the first deliverable is a baseline, not a fix.

## Inputs and outputs
- **In:** the symptom or goal, the scene(s), target device class, quality tier, and the code paths involved.
- **Out:** (a) a filled [report template](assets/perf-report-template.md) with a conditions block; (b) a run file in the [run format](assets/frame-run.example.json) checked by `scripts/frame-stats.mjs`; (c) for code changes, a decision record (shared format) with before/after under identical conditions; (d) cleanup evidence (renderer.info, listeners, context loss).

## Procedure
1. **Classify the cost** before touching code. Open [measurement-protocol](references/measurement-protocol.md) §1. Decide which of CPU/main thread, React re-render, shader compilation, GPU fill rate (pixels × shader cost: DPR, bloom, reflector, blur), draw calls, or memory pressure is suspected. If you cannot name one, profile (step 3) without a hypothesis and say so.
2. **Fix the conditions** and write them first: device, GPU string, browser + version + headed/headless + flags, viewport, DPR, quality tier and `adaptive`, reduced motion, seed 42017 and graph hash, build (git SHA; production `vite preview`, not dev), intro skipped or not. Pin the tier (`?env=low|medium|high`) or an explicit Cài đặt choice so auto-degrade cannot move it.
   - Headless or software GL (SwiftShader, llvmpipe, headless WebKit) → STOP for frame numbers; only state checks (`data-pace`, listener counts) are valid there.
3. **Record the four scenes** under those conditions: `idle` (>12 s no input), `interaction` (pointer moving / key presses), `covered` (Cài đặt open), `resumed` (after Escape). Per scene capture rAF timestamps, *render* timestamps (count real renders, not rAF), window listener count, tier at start and end. Method details and snippets: [measurement-protocol](references/measurement-protocol.md) §2–§4.
4. **Summarise**: `node .claude/skills/eh-performance/scripts/frame-stats.mjs run.json`. Report p50/p95/p99/max and long intervals per scene; keep these separate from Web Vitals (INP is input→next paint at the 75th percentile of field visits, not a frame rate).
   - Exit 1 → a rule failed (frozen, covered still drawing, listener growth, forced downgrade, GPU memory growth). Treat as a bug report, not as a tuning target.
   - All p95 values pinned at the display interval (e.g. ~16.7 ms at 60 Hz) → vsync hides headroom. Do not claim savings from it; use the DevTools GPU track or main-thread task time instead.
5. **Cleanup evidence** (T15): run N open/close cycles of Cài đặt and one tier change (`Thấp → Vừa → Thấp`), then compare `renderer.info.memory.geometries/textures`, `info.programs.length`, window listeners, live WebGL canvases. See [measurement-protocol](references/measurement-protocol.md) §5. A non-zero count after dispose is not a leak by itself; growth across cycles is.
6. **Change one variable** (e.g. DPR cap, bloom off, reflector resolution, blur radius, instancing). Write a decision record before coding. Re-run steps 3–5 with the same conditions file. If conditions changed, the comparison is void → re-baseline.
7. **Decide**: keep the change only if the targeted metric improves beyond run-to-run spread (repeat ≥3 runs, report the range) and no rule check regresses. Otherwise revert.
8. **Budgets**: any threshold (fps, ms, draw calls, MB) without evidence is a *proposed budget*: name it so, and say how to calibrate it on the D-09 target devices (`docs/system-design.md` §15).

STOP and ask Core when: the fix needs a new dependency, changes art direction (removing bloom/reflections on High), changes tier semantics or the SVG fallback rule, or contradicts §15 budgets.

## Repository anchors
- `src/stage/cathedral/CathedralCanvas.tsx` — `frameloop` `'never'|'demand'` (l.67), `Pacer` (l.116–146), `PerformanceMonitor` gate (l.91–94), `Effects` (l.104–113), `bakeEnvironment` PMREM (l.149–165), `compileAsync` (l.213–224), startup bench `MIN_FPS = 22` (l.196–198), `webglcontextlost` listener (l.86), dev handle `window.__cathedral` (l.82, DEV only).
- `src/stage/cathedral/pacer.ts` — `IDLE_AFTER_MS = 12_000`, `IDLE_RATE = 24`, `PaceMode`; tests `pacer.test.ts`.
- `src/stage/cathedral/tiers.ts` — per-tier `dpr`, `dust`, `petals`, `reflector`, `post`, `bloom`, `mist`.
- `src/stage/cathedral/quality.ts` — `detectQuality`, `benchmark`, `BENCH_LIMIT_MS = 12`, `pinnedTier` (`?env=`), `navigator.webdriver` → off.
- `src/stage/cathedral/CathedralEnvironment.tsx` — `Boundary key={quality}` remount, `settle`, `onDegrade → lower()`.
- `src/stage/cathedral/world.ts` — `keep()` trash list and `dispose()` (l.60–61, 594–597).
- `src/ui/GameShell.tsx:379` — `occluded: overlay || menuOpen`; `src/contracts/view.ts:169`.
- `src/ui/kit/glass.module.css`, `src/ui/theme/tokens.css:111` `--glass-blur: blur(14px) saturate(135%)`, and its `none` overrides.
- `tests/e2e/environment.spec.ts:128–145` pacing states; `playwright.visual.config.ts` (screens only).
- Prior observations: `docs/proposals/P-005.md:99–122`, `docs/glass-ui-report.md:68–82`, `design-preview/cathedral/measure.mjs` (uncommitted).

## Verification
- `node --test .claude/skills/eh-performance/scripts/frame-stats.test.mjs` → 17 pass.
- `node .claude/skills/eh-performance/scripts/frame-stats.mjs <run.json>` → exit 0 and label `OBSERVATION` before any number is quoted as measured.
- Code changes: `npm run verify` then `npm run e2e` (Core's machine schedule permitting); `environment.spec.ts` pacing test stays green.
- Review with [review-rubric](references/review-rubric.md).

## Rollback
Performance changes are revertable per commit on `feat/*`. Each must keep: SVG fallback on any failure, `VITE_ENVIRONMENT_3D=false` kill switch, explicit tier never auto-lowered, no change to `SaveV1`, mock hash or dependencies. If a change regresses any rule check, revert it rather than raising the budget.

## Related skills
eh-runtime (timing, dispatch), eh-verification (evidence manifest), eh-vn-ui (glass surfaces), eh-a11y-i18n (reduced motion/transparency), eh-cache (chunk loading), eh-media (null-media cues).

## References
- [measurement-protocol](references/measurement-protocol.md) — open for any measurement: scenes, snippets, cleanup, context loss.
- [worked-example](references/worked-example.md) — covered/resumed Lobby; context-loss hypothesis; when not to profile.
- [rationale](references/rationale.md) — decision records and the rejected design.
- [sources](references/sources.md) — what each source can and cannot establish.
- [review-rubric](references/review-rubric.md) — pass/fail checklist.
- Shared: [decision-record](../../../docs/skills/shared/decision-record.md), [project-facts](../../../docs/skills/shared/project-facts.md).
- Assets: [report template](assets/perf-report-template.md), [ECCEHOMO example](assets/perf-report-eccehomo-example.md), [run format](assets/frame-run.example.json).
