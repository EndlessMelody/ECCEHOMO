---
type: research-report
tags: [eccehomo, skills, research, performance]
---

# R14 · eh-performance · Three.js, WebGL and browser performance

Owner of shared artifact **#8** (performance report template and reproducible procedure). Researched 2026-12-18 on `feat/p-005-living-cathedral` @ `7169d9c` + uncommitted WIP. Read-only: no Playwright run, no dev-server use, no code edits outside the skill folder.

## Scope
Measuring and reducing rendering/runtime cost of the Living Cathedral (`src/stage/cathedral/**`) and Glass UI blur: draw calls, shader compilation, fill rate (DPR, bloom, reflector), `backdrop-filter`, demand frameloop pacing (idle/covered/resumed), quality tiers and auto-degrade, context loss, dispose/listener cleanup (T15), startup cold/warm, lab input latency; frame-time percentiles kept apart from Web Vitals.

## Non-goals
Reveal/Auto timing and dispatch (eh-runtime); general regression matrix and evidence manifest (eh-verification); glass look and layout (eh-vn-ui); reduced-transparency semantics (eh-a11y-i18n); chunk caching (eh-cache); meaning of the stained glass (eh-theology/eh-story). No new deps (`stats-gl`, `r3f-perf`, Spector) without an ACCEPTed proposal.

## Overlaps
- eh-verification (R15): consumes this skill's rule checks as rows; owns the test plan. Boundary: R14 says *what* to measure and how to read it; R15 says how it becomes a regression test.
- eh-vn-ui (R07): any blur/tint change needs its matched captures.
- eh-runtime (R09): hidden tab / overlay pause semantics share `occluded`.
- eh-cache (R13, peer): cold vs warm start depends on cache state; R13 defines "cold".
- Installed plugin skills: `engineering:code-review`, `engineering:debug`, `simplify`, `code-review` — generic, not WebGL-aware; `design-skills:*` do not measure.

## Checked files and symbols
- `src/stage/cathedral/CathedralCanvas.tsx`: `frameloop` (l.67), `onCreated` + `webglcontextlost` listener (l.79–87), `PerformanceMonitor` gate (l.91–94), `Effects` (l.104–113), `Pacer` (l.116–146), `bakeEnvironment` (l.149–165), `WARMUP_FRAMES/SAMPLE_SECONDS/MIN_FPS` (l.196–198), `compileAsync` (l.213–224), `world.dispose` (l.226), GSAP ticker (l.235–238), bench (l.297–306).
- `src/stage/cathedral/pacer.ts` (`IDLE_AFTER_MS`, `IDLE_RATE`, `createPacer`) and `pacer.test.ts` (WIP).
- `src/stage/cathedral/tiers.ts` (`tierSettings`), `quality.ts` (`detectQuality`, `benchmark`, `BENCH_LIMIT_MS`, `pinnedTier`, `isAdaptive`), `CathedralEnvironment.tsx` (`Boundary key={quality}`, `settle`, `lower`), `world.ts` (`keep`, `dispose` l.60–61, 594–597).
- `src/ui/GameShell.tsx:379` `occluded`; `src/contracts/view.ts:160-170` `EnvironmentView`; `src/ui/kit/glass.module.css`; `src/ui/theme/tokens.css:111,123,131,139,149` `--glass-blur`; `src/app/settings.ts` (store; graphics group decoded field by field).
- `tests/e2e/environment.spec.ts:128-145`; `playwright.visual.config.ts` (screens only, no perf).
- `docs/proposals/P-005.md:60-129`; `docs/system-design.md:694` (T15), `:698-700` (proposed budgets), `:727` (D-09); `docs/glass-ui-report.md:68-82`; `design-preview/cathedral/measure.mjs`, `measurements.txt` (uncommitted).
- Local library source: three 0.187.0 `WebGLInfo.js`, `WebGLRenderer.js` (`compileAsync` l.1519, `forceContextLoss` l.609); r3f 9.8.2 `disposeRenderer`/`unmountComponentAtNode`; playwright-core 1.66.0 `protocol.d.ts`.

## Sources
| ID | Source | Status |
|---|---|---|
| R14-S01 | R3F docs, Scaling performance | checked |
| R14-S02 | three.js docs, WebGLRenderer (cross-checked with local 0.187.0) | checked |
| R14-S03 | three.js manual, How to dispose of Objects | checked (two alternative URLs 404) |
| R14-S04 | web.dev, INP | checked |
| R14-S05 | web.dev, Web Vitals (counterposition: field vs lab) | checked |
| R14-S06 | Chrome DevTools, Performance features reference | checked |
| R14-S07 | MDN, backdrop-filter (limitation: no cost model) | checked |
| R14-S08 | Playwright, Trace viewer (limitation: no frame data) | checked |
| R14-S09 | Khronos, WEBGL_lose_context | checked |
| R14-S10 | Khronos, WebGL 1.0 spec, context lost event | checked |
| R14-S11 | MDN, loseContext() | checked |
| R14-S12 | playwright-core 1.66.0 bundled CDP types (local) | checked |
| R14-S13 | CDP Performance domain web page | **failed** (SPA redirect) |
| R14-S14 | r3f 9.8.2 dist source (local) | checked |
Details: `.claude/skills/eh-performance/references/sources.md`, `docs/skills/research/R14-sources.json`.

## Key findings
1. FACT · Covered scenes already hold: Pacer draws once and stops when `occluded` (`CathedralCanvas.tsx:123-124`); the monitor only runs while `pace === 'full'` and adaptive (`:91`). The route-in request "reduce draw calls when Settings opens" is largely satisfied; the remaining suspect is compositor/blur and Settings UI main-thread work. Prior OBSERVATION: 0 redraws/s, 70 task ms/s covered (`glass-ui-report.md:79`, dev server).
2. FACT · rAF-based fps is wrong evidence under `frameloop="demand"`: the uncommitted `measure.mjs` counts rAF ticks, which run at display rate whatever the canvas draws, and P-005's p95 16.7–16.8 ms is vsync-capped (P-005.md:108 says so).
3. FACT · `info.render.calls` resets per `render()`; with EffectComposer per-frame totals need `autoReset = false` + manual reset (R14-S02).
4. INTERPRETATION (hard edge case below) · a possible forced downgrade via the context-lost handler on intentional unmount.
5. Contradiction · §15 "step down below 30 fps sustained" (proposed) vs code 22 fps bench / 26–50 monitor bounds; both unmeasured.

## Second plausible design (rejected)
Switch `frameloop` among `always/demand/never` by pace mode and use drei `PerformanceMonitor` (or a rAF counter) as the metric. Rejected: r3f resets its clock on `frameloop` change (code comment `CathedralCanvas.tsx:65-66`), causing jumps on every cover/uncover; a monitor/rAF fps cannot see held or idle pacing; it mixes the control loop with the evidence. See rationale.md.

## One unsupported assumption
That `scene.onBeforeRender` timestamps equal displayed frames. They equal *render submissions*; a submitted frame can still be dropped or partially presented by the compositor (R14-S06 frame states). Only a DevTools Frames track confirms presentation.

## Hard edge case
`webglcontextlost` listener added in `onCreated` (`CathedralCanvas.tsx:86`) is never removed; r3f 9.8.2 calls `forceContextLoss()` on every unmount (R14-S14); the spec fires the lost event from a queued task (R14-S10); a tier change remounts via `key={quality}` and `onFail` stores `{choice, off}`. Hence an auto step-down High → Medium could end at `off`, and explicit Thấp → Vừa → Thấp could flicker through `off`. Not observed; confirmation procedure and proposed AbortController fix in worked-example.md §3. **This is the example for peer review.**

## What would change the recommendation
- A real-device run (D-09 targets) showing the covered scene still GPU-busy → blur becomes the primary target.
- Observation that the context-lost handler does not fire after intentional unmount (e.g. canvas detached before task runs) → close the edge case.
- Core adding a production measurement flag → move render counts from dev to production builds.
- r3f/three upgrade changing unmount or `info` semantics.

## Unresolved decisions for Core
1. Target devices (D-09) and the step-down rate: 30 fps (§15) vs 22/26 fps (code).
2. Accept a production-safe measurement hook (e.g. `?perf=1` exposing render counts) — PROPOSAL.
3. Accept fixing the context-lost listener lifetime (after confirmation).
4. Whether a GPU-capable CI or scheduled local perf run is wanted (no CI edits made).

## Confidence
| Claim cluster | Confidence |
|---|---|
| Pacing/held/monitor gating as read from code | high |
| API semantics of info/compileAsync/dispose/forceContextLoss for r187 / r3f 9.8.2 | high (docs + local source) |
| rAF-vs-render measurement critique | high |
| INP/Web Vitals separation | high |
| Context-lost forced-downgrade hypothesis | medium-low (unobserved) |
| Blur being the remaining covered cost | low (no measurement) |
| Proposed budgets (50 ms long interval, ≤2/s covered, N=10) | low; calibration paths stated |

## Negative triggers (must NOT route here)
1. "Interpret the stained-glass motif" (route-out case) → eh-theology/eh-story.
2. "Auto vẫn chạy sau khi đóng Cài đặt" → eh-runtime.
3. "Đổi màu viền kính và bo góc nút" / "change glass rim colour" → eh-vn-ui.
4. "Set Cache-Control for the 3D chunk" → eh-cache.
5. "Viết test hồi quy load game" → eh-verification.
6. "chu bi tach dau khi chay chu" → eh-a11y-i18n.
7. "Save bị ghi đè khi mở hai tab" → eh-persistence.

## Positive triggers (must route here)
1. "Giảm draw call của Lobby khi mở Cài đặt" (route-in case).
2. "Why does the cathedral stutter on the first frame after choosing Cao?"
3. "giam draw call thanh duong, canvas bi dong bang sau khi dong menu"
4. "Check we don't leak listeners or textures after 30 Settings open/close cycles (T15)."
5. "Đo p95 thời gian khung hình ở mức Vừa, 1366×768, trước và sau khi tắt bloom."
6. "Does backdrop blur on the glass dialog cost GPU time over the WebGL scene?"
7. "Opening Settings dropped my graphics to Thấp — why?"

## Files written
- `.claude/skills/eh-performance/SKILL.md`
- `.claude/skills/eh-performance/references/{measurement-protocol,rationale,sources,worked-example,review-rubric}.md`
- `.claude/skills/eh-performance/assets/{perf-report-template.md, perf-report-eccehomo-example.md, frame-run.example.json}`
- `.claude/skills/eh-performance/scripts/{frame-stats.mjs, frame-stats.test.mjs}`
- `docs/skills/research/R14-eh-performance.md`, `docs/skills/research/R14-sources.json`

Script test: see Revisions (17 tests, 17 pass).

## Revisions (2026-12-20, after R13 review `docs/skills/reviews/R13-reviews-R14.md`)
- F1 (blocking) fixed: each scene has a sample window (`windowStartMs`/`windowEndMs`, default first..last rAF). Render gaps include both window edges; `not-frozen` now checks `interaction` and `resumed` for any gap > `--frozen-max` (proposed 250 ms). R13's `freeze.json` case (renders [0,16.7], window to 6000) now FAILs with a 5983.3 ms gap.
- F2 fixed: redraws per second = renders ÷ window length (R13's covered2 case: 0.3/s, not 59.9/s).
- F3 fixed: an OBSERVATION run without all four scenes, with < 2 renders outside `covered`, or without `windowListeners` is invalid (exit 2).
- F4 fixed: duplicate scene names are invalid (one run file per repeat).
- From F8: NaN timestamps and non-finite options are rejected; `same-conditions` ignores key order; check ids split into `listeners-scene` / `listeners-cleanup`.
- Not yet addressed: F5 (cold/warm HTTP-cache state field), F6 (headless vs software GL wording), F7 wording of planned conditions in the example. Listed for the next pass.
- Test: `node --test .claude/skills/eh-performance/scripts/frame-stats.test.mjs` → 17 tests, 17 pass, 0 fail.
