# Worked example: "Giảm draw call của Lobby khi mở Cài đặt"

Request (route-in case for R14): reduce the Lobby's GPU cost while Cài đặt is open. Psyche content is not involved; no PROTOTYPE material is used.

**Jargon.** *Draw call*: one command from the CPU telling the GPU to draw a batch of triangles; three.js reports them as `renderer.info.render.calls`. *Fill rate*: how many pixels per second the GPU can shade; it grows with viewport × DPR² and with expensive effects such as bloom, a reflective floor or a blur. *DPR*: device pixel ratio, canvas pixels per CSS pixel. *Vsync*: the display refresh that caps frame delivery (16.7 ms at 60 Hz). *p95*: the value 95% of samples are at or under (nearest rank here). *Frameloop demand*: r3f renders only when `invalidate()` is called or props change. *Context loss*: the browser takes the GPU context away; the page gets a `webglcontextlost` event.

## 1. Rejected version
> "Lobby with Settings open runs at 60 fps / 16.7 ms p95 on High (measured with a rAF loop). Draw calls are ~120. Proposal: set Low as the tier whenever Settings is open, and lower `--glass-blur` to 6px."

Why it is rejected:
- The rAF loop measures the browser's offer, not renders. With `frameloop="demand"` and `occluded` true, the Pacer draws once and stops (`CathedralCanvas.tsx:123-124`). "60 fps" is true of rAF and false of the canvas; the scene already costs ~0 draw calls per second while covered.
- "~120 draw calls" has no method: `info.render.calls` resets per `render()` call (R14-S02); with the composer the last pass is a full-screen quad, so a naive read reports a tiny number, and a dev guess reports anything.
- Switching tier on open remounts the canvas (`Boundary key={quality}`, `CathedralEnvironment.tsx:28`), recompiles shaders (P-005 measured 2.6 s before `compileAsync`), and on close the player sees a different scene: a forced quality downgrade caused by a menu.
- Blur change is an art-direction change with no measured cost (MDN has no cost model, R14-S07).

## 2. Improved version
1. Conditions block written first (template §1), `?env=high` pinned, production `vite preview`, intro key set, headed Chrome on the named GPU, machine otherwise idle.
2. Four scenes, one page load: idle (≥12 s), interaction, covered (Cài đặt open 10 s), resumed. Series per scene: rAF timestamps and `scene.onBeforeRender` timestamps (dev build for counts only, labelled), window listeners via `DOMDebugger.getEventListeners`, `data-quality` at start/end.
3. Draw calls per *frame* with `gl.info.autoReset = false` + reset at frame start, recorded in interaction and in the single covered redraw.
4. DevTools recording of the covered window with GPU track and Screenshots: is the GPU busy while covered? If the only remaining cost is the browser compositing `backdrop-filter` over a static canvas, that is a CSS/compositor cost, not a draw-call one.
5. `frame-stats.mjs run.json` → table + checks.

**Expected outcome from code (FACT, to be confirmed by OBSERVATION):** covered renders ≈ 1 then 0/s; prior report observed 0 redraws/s and 70 task ms/s with Cài đặt open vs 136 before pacing (`docs/glass-ui-report.md:79`, dev server, Medium, 1366×768 — not re-measured here). So the request's premise ("draw calls while Settings is open") is already addressed; the remaining cost to investigate is compositor work for the blurred dialog and main-thread work of the Settings UI itself.

**Observable difference:** rejected report claims a 60 fps scene and proposes a tier switch; improved report shows render rate ≈ 0 while covered, rAF still ≈ 60, no tier change, and isolates what is left (compositor/main thread).

**Test:** `tests/e2e/environment.spec.ts:128-145` already asserts `data-pace` held/full/idle. Add (PROPOSAL, for eh-verification) an assertion that `data-quality` is unchanged after open/close under a pinned tier, and a run file whose `covered-held`, `not-frozen`, `listeners`, `no-forced-downgrade` checks pass.

## 3. Second failure scenario (hardest case): a tier change that may end in "Tắt"
**Hypothesis (INTERPRETATION, not yet OBSERVED):**
- FACT `CathedralCanvas.tsx:86` adds `webglcontextlost → onFail()` in `onCreated`, with `{ once: true }` and no removal on unmount.
- FACT r3f 9.8.2 unmount calls `gl.dispose()` then `gl.forceContextLoss()` (R14-S14).
- FACT/spec: `forceContextLoss` uses `WEBGL_lose_context.loseContext()` (R14-S02), which runs the context-lost steps, firing `webglcontextlost` from a queued task (R14-S09, S10).
- FACT `CathedralEnvironment.tsx:28-32`: a tier change remounts the canvas; `onFail` is `settle('off')`, which stores `{ choice, quality: 'off' }`.

If those hold together, an *intentional* unmount fires the old canvas's handler after it is gone:
- Auto mode, `onDegrade` High → Medium: Medium mounts, then the High canvas's queued `webglcontextlost` calls `settle('off')` with the same `choice` → the cathedral goes to the SVG instead of Medium. That is a forced downgrade the player never caused, and it would look like "slow device".
- Explicit Thấp → Vừa → Thấp: the first switch stores `{ low, off }`; returning to Thấp briefly resolves to `off` until the Vừa canvas's own event overwrites it with `{ medium, off }`. Expect an extra unmount/remount and shader compile; the existing e2e (`environment.spec.ts:54-95`) passes because its order happens to overwrite the stale record.

**How to confirm (no code change):** dev build, pinned tier, DevTools console: log in a temporary breakpoint at `CathedralCanvas.tsx:86` handler; switch Thấp → Vừa; record whether it fires, and `data-quality` and canvas count over 2 s. Record as OBSERVATION with conditions. **Improved version (PROPOSAL for Core):** register the listener with an `AbortController` whose `abort()` runs in a `useEffect` cleanup of `CathedralCanvas`, so React removes it before r3f's teardown calls `forceContextLoss`; or ignore events once an `unmounted` ref is set. **Test:** e2e on a WebGL-capable project: Thấp → Vừa → Thấp, assert `data-quality` sequence low → medium → low with no intermediate count 0; vitest is not possible (no WebGL in jsdom).

## 4. When to avoid the technique
Do not run frame-time profiling on headless WebKit, SwiftShader or any automated browser that `quality.ts:100` routes to `off`: P-005 records headless WebKit at ~5 fps in software (`P-005.md:127`). There, only state checks (`data-pace`, listener counts, canvas count) are meaningful. Also avoid profiling while another session runs Playwright on the same machine (this research run was in that situation, so no numbers were taken).

## 5. Contradictory evidence
- Design intent: "reduce effects if below 30 fps sustained" (`system-design.md:700`, proposed). Code: startup bench falls back below 22 fps (`CathedralCanvas.tsx:198`), monitor bounds 26–50 (`:92`).
- Rank (shared rule): committed code > design intent, but both are unmeasured budgets. Keep both visible; the code's lower bound prefers keeping the 3D scene, the design's prefers smoothness. The reversible choice is to leave code as is and record the gap. Ask Core one question: "Target devices (D-09) and the minimum sustained frame rate before stepping down: 30 (design) or 22–26 (code)?" Stop that branch until answered.
- P-005 (production, High–Low, rAF p95 ≈16.8 ms) and the glass report (dev server, Medium, renders/s and task ms) do not contradict each other; they measure different things under different conditions and must not be merged into one table.
