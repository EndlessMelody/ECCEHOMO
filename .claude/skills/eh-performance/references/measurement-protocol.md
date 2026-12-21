# Measurement protocol (eh-performance)

Reproducible procedure behind shared artifact #8. Labels follow [decision-record](../../../../docs/skills/shared/decision-record.md). Source IDs `R14-Sxx` are in [sources](sources.md).

## 0. The rule: measure before change
No performance change is proposed, reviewed or merged without (a) a baseline run and (b) an after run with an identical conditions block. If either is missing, the claim is labelled UNKNOWN, not "faster". A run taken on a machine that is also running another Playwright job, the 5173 dev server, or a screen recorder is discarded.

## 1. Classify the cost (one primary suspect per change)
| Suspect | Typical signal | Where to look |
|---|---|---|
| Main thread / script | Long tasks (red triangle, >50 ms), Interactions track whiskers | DevTools Performance Main track (R14-S06) |
| React re-render | Commits during `useFrame`-only animation; props changing every frame | React Profiler; `CathedralCanvas` must not set state per frame |
| Shader compilation | One long stall at first frame or tier/target change | `compileAsync` (R14-S02); P-005 reports 2.6 s → 0.65 s after compiling for the composer target |
| Fill rate (GPU) | Cost scales with viewport × DPR; GPU track busy while CPU idle | `tiers.ts` `dpr`, bloom, `MeshReflectorMaterial` blur/resolution |
| Draw calls | `renderer.info.render.calls` high; CPU-side submit cost | instancing, shared geometry/material (R14-S01) |
| Backdrop blur | Cost rises with blurred area and with anything animating *under* the glass | `--glass-blur`; MDN: filter reads everything behind the element (R14-S07) |
| Memory pressure | `info.memory` counts or live canvases grow over cycles | §5 below |

Vsync cap: on a 60 Hz display rAF intervals cluster at ~16.7 ms whether a frame costs 2 ms or 15 ms. P-005 notes exactly this (`docs/proposals/P-005.md:108`). Interval percentiles then prove "no drops", not headroom. For headroom use GPU/main-thread busy time per frame (DevTools) or task ms per second (CDP), never invented "fps saved".

## 2. Conditions block (write it before the first sample)
`device · GPU (UNMASKED_RENDERER_WEBGL) · OS · browser+version · headed/headless · launch flags · viewport · devicePixelRatio · canvas buffer size · quality tier · adaptive (auto vs explicit) · prefers-reduced-motion · prefers-reduced-transparency/high contrast · seed 42017 · graph hash · build (git SHA, production preview) · intro skipped (sessionStorage key eccehomo:cathedral-intro) · power source · other load on machine`.
One block per run file. `frame-stats.mjs` fails `same-conditions` if a scene overrides it.

## 3. The four scenes (same page load, same conditions)
| Scene | How to reach | Expected state (FACT from code) |
|---|---|---|
| `idle` | no input for > 12 s on the Title | `data-pace="idle"`, ~24 redraws/s (`pacer.ts:6-7`) |
| `interaction` | pointer moving or key presses for the sample window | `data-pace="full"`, one redraw per display frame |
| `covered` | open Cài đặt (`occluded` true, `GameShell.tsx:379`) | `data-pace="held"`; one redraw on cover, then only on change; Pacer's window listeners removed (`CathedralCanvas.tsx:124`) |
| `resumed` | Escape / Xong, then input | back to `full`; redraws resume; no burst (`pacer.test.ts` last case) |

Sample window (record `windowStartMs`/`windowEndMs` per scene; render gaps at both edges count, so a canvas that stops drawing mid-window fails `not-frozen`): settle 2 s, then 6 s (proposed; calibrate by checking that p95 is stable across 3 repeats). Repeat each run ≥3 times and report the range.

## 4. Capturing samples
**rAF timestamps** (what the browser offered): a `requestAnimationFrame` loop pushing `performance.now()`; this ticks at display rate even when the canvas renders nothing, so it is never evidence of rendering.

**Render timestamps** (what the scene actually drew): count renders, not rAF. Options, in order of preference:
1. Dev build only (labelled so): `window.__cathedral` (`CathedralCanvas.tsx:82`) exposes the r3f state; record `performance.now()` in `scene.onBeforeRender`, which the glass report used (`docs/glass-ui-report.md:71`). Dev-mode React adds overhead: use dev runs for *counts and states*, not for ms.
2. Production build: no handle exists. A measurement hook for `vite preview` is a PROPOSAL (gate on a query flag, strip nothing else) and needs Core.
3. DevTools Performance recording with Screenshots + GPU track: read Frames states (idle/on time/partially presented/dropped) (R14-S06).

**renderer.info**: `info.render.calls`/`triangles` reset on every `render()` call by default (R14-S02). The composer renders several passes per frame, so a read after the frame shows only the last pass. For per-frame totals set `gl.info.autoReset = false`, call `gl.info.reset()` at frame start (a `useFrame` with priority before the composer), read at end. `info.render.frame` counts render calls, not displayed frames.

**Listeners**: CDP `Runtime.evaluate('window')` → `DOMDebugger.getEventListeners({objectId})` (present in the protocol types bundled with Playwright 1.66, R14-S12). Count by type. Expected window types while active: `pointermove`, `pointerdown`, `keydown`, `wheel`, `touchstart` (Pacer) + `pointermove` (Director) + one-shot intro skips; `visibilitychange` on `document`. Do not rely on unnamed CDP `Performance.getMetrics` fields; the protocol types do not enumerate them.

**Main-thread cost**: CDP `Performance.getMetrics` TaskDuration/ScriptDuration deltas per second (method used in `docs/glass-ui-report.md:72`) or the DevTools Main track.

**Input latency**: Interactions track in DevTools (input delay, processing, presentation delay) for lab; INP itself is a field metric at p75 and cannot be measured in a lab without real input (R14-S04, R14-S05). Report "lab interaction latency", never "INP", for scripted clicks.

## 5. Cleanup evidence checklist (T15)
Run before/after **N cycles** (proposed N = 10; raise until counts stop moving) of: open Cài đặt → close; Title → Bắt đầu → back to Title; one explicit tier change `Thấp → Vừa → Thấp`.
- [ ] `info.memory.geometries`, `info.memory.textures`, `info.programs.length` equal after cycle 1 and cycle N (baseline after one warm cycle: three keeps internal resources that traversal cannot reach, R14-S03 FAQ).
- [ ] `world.dispose()` runs on unmount (`CathedralCanvas.tsx:226`, `world.ts:594`); PMREM target disposed (`:52`); compile target disposed (`:220`).
- [ ] Number of `<canvas>` under `[data-testid=cathedral]` is ≤ 1 at all times.
- [ ] Window/document listener counts equal after cycle 1 and cycle N.
- [ ] GSAP ticker restored on unmount (`CathedralCanvas.tsx:236-237`): `gsap.ticker` still drives the rest of the UI after the canvas goes `off`.
- [ ] Context loss: r3f 9.8.2 calls `gl.dispose()` then `gl.forceContextLoss()` on unmount (local `node_modules/@react-three/fiber/dist/events-*.cjs.dev.js` `disposeRenderer`). `forceContextLoss` triggers the context-lost steps, which queue a `webglcontextlost` event task (R14-S09, R14-S10). Record whether any app handler (`CathedralCanvas.tsx:86`) runs after an **intentional** unmount and what it changes. See worked example, scenario 2.
- [ ] Real context loss (DevTools/`WEBGL_lose_context` on a live canvas) → SVG backdrop shows, story continues, no error loop.

## 6. Deciding
Keep a change only if the targeted metric moves beyond the spread of ≥3 baseline runs and every `frame-stats.mjs` check still passes. Otherwise revert. Write the outcome in the report even when negative.
