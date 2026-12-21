# Review rubric (eh-performance)

A reviewer marks each line PASS / FAIL / N/A. Any FAIL in C or R blocks the change.

## C · Conditions and method
- **C1** A conditions block exists and is identical for baseline and after runs (script `same-conditions` PASS). FAIL if viewport, DPR, tier, adaptive, build type or browser differ.
- **C2** Production `vite preview` for any millisecond figure; dev-build numbers used only for counts/states and labelled as such.
- **C3** Not headless/software GL for frame figures (`navigator.webdriver` builds go `off` unless pinned).
- **C4** ≥3 repeats, range reported; machine not shared with other jobs.
- **C5** Run label is `OBSERVATION` for every quoted number; `TEMPLATE`/`SYNTHETIC` numbers are never quoted as results.

## M · Metrics
- **M1** rAF and render series reported separately for each of idle / interaction / covered / resumed.
- **M2** p50, p95, p99, max, long intervals (threshold stated as proposed budget).
- **M3** Vsync-capped results not presented as headroom or savings.
- **M4** Draw calls read with `info.autoReset = false` and per-frame reset when the composer is on.
- **M5** Interaction latency called "lab interaction latency"; INP quoted only from field data at p75.

## R · Rules (ECCEHOMO test)
- **R1** No frozen frame: resumed redraws (unless reduced motion), Pacer returns to `full`.
- **R2** Covered: render rate ≤ proposed 2/s, `data-pace="held"`.
- **R3** No listener accumulation across ≥10 cover/uncover and tier cycles.
- **R4** No forced downgrade: explicit tier unchanged; auto tier unchanged by covered time; no `off` after an intentional unmount.
- **R5** Cleanup: `info.memory` geometries/textures and `info.programs.length` stable after the first warm cycle; ≤1 canvas; GSAP ticker restored.
- **R6** Context loss still falls back to SVG and the story continues.

## D · Decision
- **D1** One variable changed per decision record; record uses shared format.
- **D2** Improvement exceeds baseline spread; otherwise reverted.
- **D3** Every threshold without evidence is labelled proposed budget with a calibration path.
- **D4** No new dependency, art-direction change or tier-semantics change without Core.
- **D5** `npm run verify` and `npm run e2e` pass (or are explicitly marked not run, with reason).
