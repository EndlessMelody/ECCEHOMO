# Rationale (eh-performance)

Format: [decision-record](../../../../docs/skills/shared/decision-record.md). Source IDs in [sources](sources.md).

### DR-eh-performance-01 · Measure before change, with one conditions block   (label: PROPOSAL)
- **What:** No performance change without a baseline and an after run sharing one conditions block (device, GPU, browser, viewport, DPR, tier, adaptive, reduced motion, seed, build). `frame-stats.mjs` rejects scene-level overrides.
- **Why:** The cathedral's cost depends on DPR × viewport × tier; comparing a 1366×768 Medium dev run with a 1920×1080 High preview run says nothing.
- **Evidence:** FACT tier settings vary DPR/bloom/reflector (`tiers.ts:14-18`). OBSERVATION glass report used the dev server (`docs/glass-ui-report.md:71`) while P-005 used production preview (`P-005.md:100`): the two tables are not comparable. R14-S06 CPU throttling is not device simulation.
- **How:** Template in `assets/perf-report-template.md`; run file checked by the script.
- **Alternative:** Ad-hoc "feels smoother" checks with screen recordings. Cheaper, but cannot separate vsync from headroom and is not reproducible.
- **Cost and failure case:** Slower iteration; a dev may skip the baseline. Mitigation: reviewer rubric item fails the PR.
- **Verification:** Script exit 0 on both runs; rubric C1–C3.
- **Revisit when:** a CI GPU runner exists (then automate).

### DR-eh-performance-02 · Count renders, not rAF ticks; separate frame metrics from Web Vitals   (label: PROPOSAL)
- **What:** Every scene reports two series: rAF intervals and render intervals. Interaction latency is reported as lab interaction latency; INP only from field data.
- **Why:** With `frameloop="demand"` (FACT `CathedralCanvas.tsx:67`) the page keeps a rAF loop at display rate while the canvas draws 24/s or 0/s. A rAF-based fps (as in `design-preview/cathedral/measure.mjs`) would report "60 fps" for a covered scene that draws nothing.
- **Evidence:** R14-S01 on-demand semantics; R14-S04/S05 INP definition and lab limitation; OBSERVATION P-005 p95 16.7–16.8 ms at 60 Hz (vsync-capped).
- **Alternative:** drei `PerformanceMonitor` fps as the metric. Rejected: it averages, samples only while mounted (`CathedralCanvas.tsx:91`), and is a control loop, not evidence.
- **Cost:** production builds have no render hook; render counts need a dev build or a Core-approved flag.
- **Verification:** covered scene: rAF ~display rate, renders ≤ proposed 2/s.
- **Revisit when:** r3f exposes a stable frame counter in production, or a measurement flag is accepted.

### DR-eh-performance-03 · Covered and idle are pacing states, not slowness   (label: PROPOSAL, describes existing FACT)
- **What:** Auto-degrade may only judge frames while `pace === 'full'`; covered/held time is excluded. Explicit tiers never degrade.
- **Why:** Opening Cài đặt must not cost the player a quality tier.
- **Evidence:** FACT `PerformanceMonitor` gated on `pace === 'full' && adaptive` (`CathedralCanvas.tsx:91`); bench skips gaps ≥ 0.5 s (`:301`); `isAdaptive` false for explicit choice (`quality.ts:86-88`).
- **Alternative:** Keep monitoring while covered at a lower bound. Rejected: no frames are drawn, so the average is meaningless.
- **Failure case:** a non-performance path (context-lost handler) lowers quality anyway — see worked example scenario 2.
- **Verification:** `no-forced-downgrade` check; e2e asserts `data-quality` unchanged after open/close.
- **Revisit when:** pacing modes change.

### DR-eh-performance-04 · Blur and fill-rate changes need measured, matched captures   (label: PROPOSAL)
- **What:** Changes to `--glass-blur`, DPR, bloom or reflector are proposed only with DevTools GPU-track evidence in the same scene, plus a matched screenshot pair for eh-vn-ui.
- **Why:** MDN gives no cost model for `backdrop-filter` (R14-S07); its cost depends on the area and what animates beneath.
- **Evidence:** FACT `--glass-blur: blur(14px) saturate(135%)` (`tokens.css:111`), disabled under reduced transparency / high contrast. OBSERVATION glass report: no element > 50% of viewport has backdrop-filter (`glass-ui-report.md:42`).
- **Alternative:** Pre-emptively remove blur on Low. Rejected without evidence: art-direction change (P-004), needs Core.
- **Verification:** before/after GPU busy time per frame in `covered`.
- **Revisit when:** target devices (D-09) are named.

## Second plausible design (rejected)
**Switch `frameloop` between `always`, `demand` and `never` per pace mode, and measure fps with drei `PerformanceMonitor` or a rAF counter.** It is simpler to read and matches many tutorials. Rejected because (1) the code comment records that r3f restarts its clock when `frameloop` changes (`CathedralCanvas.tsx:65-66`), causing animation jumps on every cover/uncover; (2) a rAF or monitor fps cannot see held/idle pacing; (3) it conflates the control loop with evidence. The chosen design keeps one `demand` loop, paces with `invalidate`, and measures renders separately.

## Threshold provenance
| Number | Where | Status |
|---|---|---|
| 22 fps startup bench | `CathedralCanvas.tsx:198` | FACT in code; evidence not recorded → treat as proposed budget |
| bounds 26–50 fps, threshold 0.8, flipflops 2 | `CathedralCanvas.tsx:92` | same |
| 12 ms bench limit | `quality.ts:78` | same |
| "reduce effects below 30 fps sustained", "p95 input→visual < 100 ms" | `system-design.md:700` | DESIGN, explicitly "proposed, not measured" |
| 12 s idle, 24 redraws/s | `pacer.ts:6-7` | FACT; product choice from Glass UI §7 |
| 50 ms long interval, 2/s covered max, N = 10 cycles | this skill | proposed budgets; calibrate per protocol §3, §5 |

The 22/26 vs 30 fps disagreement is a contradiction between code and design intent; see worked example §5.
