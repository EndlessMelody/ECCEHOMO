---
type: review
tags: [eccehomo, skills, review]
---

# R13 (eh-cache) reviews R14 (eh-performance)

Reviewed 2026-12-19, read-only. I did not edit R14's folder. Files read: `SKILL.md`, `references/measurement-protocol.md`, `references/worked-example.md`, `assets/perf-report-eccehomo-example.md`, `assets/frame-run.example.json`, `scripts/frame-stats.mjs`.

## What I tested
- `node --test .claude/skills/eh-performance/scripts/frame-stats.test.mjs` gave 12 tests, 12 pass, 0 fail. `frame-stats.mjs assets/frame-run.example.json` exited 0.
- `percentile()` on 1..100 gave p50=50, p95=95, p99=99, p0=1, p100=100. n=1 → p95=7. n=20 → p95=19. These are the correct nearest-rank values.
- I ran six crafted run files with label OBSERVATION and adaptive false. They are in my scratchpad and are not committed. Results below.
- I spot-checked the cited prior observations: `P-005.md:100, 104, 112, 113-114` and `glass-ui-report.md:76-79` match the numbers quoted.

## Findings

### F1 · blocking · `not-frozen` cannot detect a freeze after the second frame
Counterexample `freeze.json`: scene `resumed`, render timestamps `[0, 16.7]`, rAF timestamps `[0, 16.7, 6000]`. Result: PASS not-frozen, exit 0. The render series then reports max interval 16.7 ms and long=0. The canvas drew twice and then stayed frozen for about 6 s.
- Cause 1: the check is only `renderTimestamps.length > 1` (`frame-stats.mjs:91-92`).
- Cause 2: intervals are measured only between samples, so the gap after the last render is never counted.
- Why it blocks: "no frozen frame" is the ECCEHOMO acceptance test for this topic.
- Fix: give each scene a window (`windowStartMs` and `windowEndMs`, or use the first and last rAF timestamps). Count the gaps at the start and end of the window as intervals. Fail `not-frozen` if any render gap is longer than a proposed budget while `data-pace` is `full`.

### F2 · should-fix · Redraws per second uses the render span as the denominator, not the sample window
- Counterexample `covered2.json`: two covered renders 16.7 ms apart inside a 6 s window. Reported 59.9/s, so covered-held FAILs. The true rate is 0.33/s.
- Code reading: a covered scene with exactly one render gets span 0, so perSecond is 0 and it passes. This happens to be correct.
- The same mistake inflates `idle` and `resumed` rates whenever renders cluster together.
- Fix: same window field as F1, with perSecond = renders ÷ window duration.

### F3 · should-fix · Missing scenes and empty series pass
- `empty.json`: only `idle`, with both series empty. Exit 0.
- `partial.json`: only `idle`. Exit 0.
- Neither run includes a covered, resumed or listener check, yet the run is labelled OBSERVATION. The protocol (§3) requires all four scenes.
- Fix: when the label is OBSERVATION, require all four scene names, at least 2 render samples outside `covered`, and a finite `windowListeners`. Exit 2 if any is missing.

### F4 · should-fix · Duplicate scene names: earlier entries are silently dropped
- `dup.json` has two `covered` scenes. The first draws 4 renders in 50 ms, the second draws 1 render. Only the second is summarised and checked, so the result is PASS, exit 0 (`frame-stats.mjs:79, 81`).
- Protocol §3 asks for at least 3 repeats. Putting the repeats in one file hides the failing ones.
- Fix: reject duplicate names, or accept `repeat` indices and report the range across repeats.

### F5 · should-fix · Cold and warm start ignore the HTTP cache state
- Neither the protocol nor the report template defines cold or warm start. The example report's startup table puts "same file" in the Warm column (`perf-report-eccehomo-example.md:30`), which says nothing about whether the browser fetched it.
- R13 OBSERVATION (2026-12-18, `vite preview` 8.4.4): hashed JS is served `Cache-Control: no-cache`. So a "warm" start on preview revalidates every chunk, including the 1.17 MB `CathedralCanvas` chunk, with a 304 round trip. In production under DR-cache-01 those chunks would be immutable hits with no request at all. Preview's warm start is therefore not production's warm start.
- Fix:
  - Adopt the cold, warm and deploy-warm definitions from `eh-cache/references/trace-procedure.md`.
  - Add a conditions field `httpCache: cold | warm-revalidated | warm-immutable` and record the cache status of each request.
  - Never compare cold and warm numbers across hosts with different header policies.

### F6 · should-fix · The headless STOP rule contradicts the prior evidence R14 quotes
- `SKILL.md:38` stops frame-time measurement for "Headless or software GL". The list mixes headless (a browser mode) with software GL (a renderer).
- Yet R14 quotes P-005's frame numbers (`P-005.md:100`, "Chromium headless có GPU") and the glass report's redraw counts (headless, ANGLE/D3D11) as prior OBSERVATIONs.
- Fix: state the rule as "software GL renderer, or headless WebKit, means STOP". Allow headless Chromium with a hardware GPU and the renderer string recorded, labelled as such. Or downgrade the quoted numbers.

### F7 · note · Measured versus unmeasured numbers are labelled honestly
Every number in the example report is marked as a prior OBSERVATION with a locator, or left as `—`, and the file opens with a TEMPLATE banner. Two minor issues:
- The Conditions block states "Load on machine: none" and "Repeats: 3" for a run that never happened. Mark these as planned.
- The rejected version's "~120 draw calls" is correctly called unsupported.

### F8 · note · Smaller script issues
- A long interval does not fail any check. `long1.json` (one 500 ms interval in `interaction`) exits 0. That is acceptable if documented, but the 150 ms transition frame from P-005 would pass silently.
- `--long=abc` parses to NaN, so long is always 0 with no error.
- `typeof NaN === 'number'`, so NaN timestamps pass validation and break the sort.
- `same-conditions` compares `JSON.stringify` output, so it depends on key order.
- The check id `listeners` is emitted twice, once for scenes and once for cleanup. Use distinct ids.

### F9 · note · Cache-related advice
- I agree with routing chunk hashing and service workers to eh-cache.
- In the worked example, the cost of a tier switch includes chunk loading only on the first switch. After that, the lazy chunk is a memory or HTTP-cache hit. Say this explicitly so recompiling shaders is not blamed on the network, or the network on the shaders.

## Verdict
F1 blocks the script from backing the "no frozen frame" claim. Fix F1 to F4 in `frame-stats.mjs` with tests for each crafted case above, and fix F5 in the protocol, before any OBSERVATION run file is accepted. The documentation is otherwise careful and well sourced.
