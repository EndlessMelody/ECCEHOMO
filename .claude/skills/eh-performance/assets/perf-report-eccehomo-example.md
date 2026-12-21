# Performance report · Lobby with Cài đặt open (covered) — ECCEHOMO example

> **TEMPLATE — filled example, not a measurement.** No number in this file was measured by its author. Cells marked *prior OBSERVATION* are quoted, with locator, from reports written by other sessions and were not re-measured; cells marked `—` must be filled by a real run. The research session that wrote this file was not permitted to run Playwright or drive the dev server.

Label: TEMPLATE · Decision record: DR-eh-performance-03 (existing behaviour) · Request: "Giảm draw call của Lobby khi mở Cài đặt"

## 1. Conditions
| Field | Value |
|---|---|
| Device / OS | Windows 11 dev machine (*prior OBSERVATION*, `docs/proposals/P-005.md:100`) |
| GPU | AMD Radeon RX 6600M via ANGLE/D3D11 (*prior OBSERVATION*, same) |
| Browser | Chromium (Playwright 1.66) — headed for this run; prior runs were headless with GPU flags (`design-preview/cathedral/measure.mjs:5`) |
| Viewport / DPR / buffer | 1366×768 / 1 / — |
| Tier / adaptive | Medium pinned with `?env=medium` / false |
| Reduced motion / transparency / contrast | no-preference / no-preference / off |
| Seed / graph hash | 42017 / `2f612627…6d7981` |
| Build | `vite preview` at — (git SHA); dev build only for render counts, labelled |
| Intro skipped | yes (`sessionStorage eccehomo:cathedral-intro = 1`) |
| Load on machine | none; no other Playwright job |
| Method | rAF + `scene.onBeforeRender` timestamps; CDP `DOMDebugger.getEventListeners(window)`; DevTools GPU track |
| Repeats | 3 |

## 2. Hypothesis
Suspected class: draw calls while covered. Code says the canvas is already held behind overlays (`CathedralCanvas.tsx:123-124`), so the real suspect is compositor cost of the blurred dialog (`--glass-blur`, `tokens.css:111`) over a static canvas.

## 3. Startup
| Measure | Cold | Warm | Method |
|---|---|---|---|
| Lazy 3D chunk gzip | 325 KB gzip -9 (*prior OBSERVATION*, P-005.md:104) | same file | gzip of build output |
| Main-thread blocked to first frame | ≈0.65 s (*prior OBSERVATION*, P-005.md:112) | — | DevTools Main |
| Long tasks > 50 ms | — | — | DevTools |
| Compile stall | 2.6 s before `compileAsync` fix, then removed (*prior OBSERVATION*, P-005.md:113-114) | — | |

## 4. Scenes
| Scene | Series | p50 | p95 | p99 | max | long | per s | listeners | tier |
|---|---|---|---|---|---|---|---|---|---|
| idle | render | — | — | — | — | — | 24.0 (*prior OBSERVATION*, glass-ui-report.md:77, dev server) | — | medium→medium |
| interaction | render | — | — | — | — | — | 60.1 (*prior*, :76) | — | medium→medium |
| covered | render | — | — | — | — | — | 0 (*prior*, :79) | — | medium→medium |
| covered | rAF | — | — | — | — | — | — (expected ≈ display rate) | — | |
| resumed | render | — | — | — | — | — | 60.1 after wake (*prior*, :78) | — | medium→medium |

Main-thread task ms per s (*prior OBSERVATION*, dev server, CDP TaskDuration): active 125, idle 78, covered 70 (`glass-ui-report.md:76-79`). Draw calls per frame: — (needs autoReset-off method; no prior figure exists).

## 5. Input latency (lab): all `—`.

## 6. Cleanup evidence (N = 10)
| Measure | cycle 1 | cycle N | Result |
|---|---|---|---|
| geometries / textures / programs | — | — | — |
| window + document listeners | — | — | — |
| live canvases | — | — | expected ≤1 |
| intentional unmount fires `webglcontextlost` handler (`CathedralCanvas.tsx:86`)? | — | — | **open hypothesis**, worked example §3 |
| real context loss → SVG | — | — | — |

## 7. `frame-stats.mjs`
Not run on real data. The synthetic fixture `assets/frame-run.example.json` passes all checks (exit 0, label SYNTHETIC).

## 8. Result
- Premise "draw calls while Settings is open" is not supported by prior observation: the canvas draws 0/s while covered. Do not add a tier switch on open (it would remount and recompile).
- Next measurement: DevTools GPU track during covered to size the compositor/blur cost; only then consider a blur change, via eh-vn-ui and Core.
- Question for Core: target devices (D-09) and the step-down frame-rate budget (30 in §15 vs 22/26 in code).
