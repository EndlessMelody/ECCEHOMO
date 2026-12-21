# Performance report · <change or question>

Label of this report: OBSERVATION | TEMPLATE  ·  Author:  ·  Date:  ·  Decision record: DR-…

## 1. Conditions (one block for every run below)
| Field | Value |
|---|---|
| Device / OS | |
| GPU (`UNMASKED_RENDERER_WEBGL`) | |
| Browser, version, headed/headless, flags | |
| Viewport (CSS px) / devicePixelRatio / canvas buffer px | |
| Quality tier / adaptive (auto vs explicit, `?env=`) | |
| Reduced motion / reduced transparency / high contrast | |
| Seed / graph hash | 42017 / |
| Build (git SHA, `vite preview` or dev) | |
| Intro skipped (`eccehomo:cathedral-intro`) | |
| Power / thermal / other load on machine | |
| Capture method (rAF + render hook, DevTools, CDP) | |
| Repeats | |

## 2. Hypothesis and suspected cost class
CPU/main thread · React · shader compile · fill rate · draw calls · backdrop blur · memory (pick one; why).

## 3. Startup
| Measure | Cold (new profile, empty cache) | Warm (reload) | Method |
|---|---|---|---|
| Lazy 3D chunk size (gzip) | | | |
| Main-thread blocked until first cathedral frame | | | |
| Long tasks > 50 ms (count, largest) | | | |
| Shader compile stall (first frame, tier change) | | | |

## 4. Scenes (same page load)
| Scene | Series | samples | p50 ms | p95 ms | p99 ms | max ms | long | per s | listeners | tier start→end |
|---|---|---|---|---|---|---|---|---|---|---|
| idle | rAF / render | | | | | | | | | |
| interaction | rAF / render | | | | | | | | | |
| covered (Cài đặt) | rAF / render | | | | | | | | | |
| resumed | rAF / render | | | | | | | | | |

Draw calls per frame (autoReset off): interaction ___ · covered redraw ___ · Triangles ___.
GPU busy / main-thread task ms per s (if not vsync-limited): ___.

## 5. Input latency (lab)
| Interaction | input delay | processing | presentation | total | Source |
|---|---|---|---|---|---|
| Open Cài đặt | | | | | DevTools Interactions track |
| Escape / Xong | | | | | |
| Tiếp in reading | | | | | |

## 6. Cleanup evidence (N = __ cycles)
| Measure | after cycle 1 | after cycle N | PASS/FAIL |
|---|---|---|---|
| `info.memory.geometries` | | | |
| `info.memory.textures` | | | |
| `info.programs.length` | | | |
| window + document listeners | | | |
| live canvases under `[data-testid=cathedral]` | | | |
| intentional unmount fires app context-lost handler? | | | |
| real context loss → SVG, story continues | | | |

## 7. `frame-stats.mjs` output
Paste the check lines (PASS/FAIL) and the exit code.

## 8. Result and decision
Change kept / reverted · beyond baseline spread? · budgets touched (label proposed) · questions for Core.
