---
type: research
tags: [eccehomo, skills, research, eh-media]
---

# R10 · eh-media · Stage, voice and cinematic synchronization

- **ID:** R10 · **Skill:** `eh-media` (`.claude/skills/eh-media/`) · **Peer (round 2):** R09 eh-runtime
- **Checked on:** `feat/p-005-living-cathedral` @ `7169d9c` plus working tree, 2026-12-18. Read-only; no app code changed.

## Scope
Cue sheets for line-node media slots, one clock owner per cue, epoch/owner-guarded adapter callbacks, cancellation and cleanup on Load/Title/replacement, null and unresolved assets, autoplay rejection, captions (WebVTT for video, DOM for voice), and the durable-vs-one-shot split on restore. Deliverables: cue sheet (starter + filled), cue lifetime diagram (mermaid), media request ledger (starter + filled), checker script.

## Non-goals
Engine transitions, stamps, Auto/Skip, reading clock (R09 eh-runtime). Frame cost, textures, cathedral tiers (eh-performance). `SaveV1` (eh-persistence). Caption wording, contrast, reduced motion (eh-a11y-i18n). HTTP caching of media (eh-cache). Approving howler/PixiJS (Core, via proposal).

## Existing overlaps
- eh-runtime owns `readingController` `activeNow/isPaused/subscribePause`; eh-media consumes them. Boundary: "when may the story advance" → runtime; "what plays and when it must stop" → media.
- eh-verification owns the multimodal e2e evidence pack; eh-media supplies the ledger rules.
- eh-performance owns decode/texture memory (§12 RGBA estimate).
- Installed plugin skills with no real overlap: `engineering:debug`, `engineering:testing-strategy`, `design:accessibility-review` (generic, not epoch-aware).

## Checked files and symbols
- `src/ports/media.ts:5-32` · `MediaCue`, `AudioChannel`, `MediaChannel`, `MediaSource`, `MediaContext{signal,isCurrent}`, `StagePort/AudioPort/VideoPort`.
- `src/app/mediaEffects.ts` · `isDurable` :25, `resolveWork` :51-78 (null skip :56, `unresolved` :74), `retire` :91-111, `ownerFor` :113-125, `dispatch` :127-145, `wake` :147-174, `enter` :176-208 (restored branch :181-200), `dispose` :213-220.
- `src/app/createSession.ts:57-62` (timing wiring), `:76` (retire inside actor assign), `:131-143` (release then `enter`).
- `src/engine/reduce.ts:31,41,49` epoch bump on START/RESTORE/RETURN_TITLE. `src/contracts/runtime.ts:4,15-21,34-38`.
- `src/contracts/graph.ts:4-23` `AssetRef` (1..128 or null), `Cue{id,atMs,assetId}`, `LineNode` slots.
- `src/adapters/nullMedia.ts`, `src/stage/nullStage.ts` (resolve at once); `src/main.tsx:23-26` (null ports, no `resolve` → any non-null id would be `unresolved`).
- `src/content/media.json` empty manifest v1. Mock graph: 360 line nodes, 0 with any non-null slot (node one-liner on the gitignored mock).
- Tests: `src/app/mediaEffects.test.ts:47,69,105,169,183,215`; `src/app/mediaSession.test.ts:18,85,121`; `tests/e2e/multimodal.spec.ts` (element/request/AudioContext observer, 30-cycle baseline).
- `docs/system-design.md` §12 (cue sheet fields, clocks, resources), §15 T09/T10. `assets-empty/` is absent in this worktree (rule still applies).

## Sources
| ID | Source | Status |
|---|---|---|
| R10-S01 | W3C *Media Timed Events*, M&E IG Note 25 Jun 2020 (requirements, non-normative) | checked |
| R10-S02 | MDN Web Audio best practices | checked |
| R10-S03 | MDN Autoplay guide (counterposition: policies vary by browser) | checked |
| R10-S04 | WHATWG HTML §4.8.11 media elements (play promise, AbortError, timeupdate 15–250 ms) | checked (partial page read) |
| R10-S05 | MDN requestVideoFrameCallback (Baseline 2024, best-effort) | checked |
| R10-S06 | W3C WebVTT, CR Draft 20 May 2026 | checked |
| R10-S07 | react.dev useEffect (cleanup, Strict Mode, ignore flag) | checked |
| R10-S08 | MDN AbortSignal | checked |
Details: `.claude/skills/eh-media/references/sources.md`, `docs/skills/research/R10-sources.json`. No failed sources; one partial read (HTML events table not reached).

## Key findings
1. FACT · The dispatcher already implements the two required ECCEHOMO properties: null assets settle with zero allocation, and a Load invalidates all old owners before publication then aborts them after; restore rebuilds durable slots only. Tests pin both.
2. FACT · The guard is cooperative: `MediaContext.isCurrent()` only protects the scene if the adapter checks it in every callback. Today's null adapters never call back, so the risk materialises with the first real adapter. This is the skill's main rule (DR-eh-media-01).
3. FACT · Guarding by owner, not by epoch number, is required: a durable background replaced on a same-epoch Advance must also reject its late decode (`ownerFor`).
4. GAP · Design §12 cue fields (`nodeId, channel, durationMs, blocking, skip policy`) are not in `Cue`; no caption channel, no autoplay-rejected outcome, no blocking timeout exist in code. Kept as PROPOSAL in the cue sheet.
5. FACT · Port promises are fire-and-forget (`mediaEffects.ts:141`); nothing in production records "settled". The ledger is therefore a test/diagnostic artifact (PROPOSAL), not a runtime structure.

## Second plausible design (rejected)
Media owned by React `useEffect` components keyed by node id. Rejected: violates the UI boundary, a same-node same-seq Quick Load yields an equal key so the effect does not re-run and old voice continues, restore-vs-enter is invisible to the view, and timing would follow render rather than the paused active clock. Details in `references/rationale.md`.

## One unsupported assumption
That a real voice adapter will sync captions on `AudioContext.currentTime` with acceptable drift on iPhone 13 WebKit. UNKNOWN; needs an OBSERVATION with a real asset (none may exist until Core accepts one).

## One hard edge case
Quick Save then immediate Quick Load to the same node and seq: only the epoch differs. Any identity keyed on `nodeId`/`seq` (React key, cache key, dedupe key without epoch) lets the old voice survive. `mediaSession.test.ts:18` covers the dispatcher; adapters and any future caption cache must key on the owner/epoch too.

## What would change the recommendation
- Core accepts howler or PixiJS: re-derive cleanup rules for their lifecycle (howler `unload`, Pixi `destroy`).
- Core wants BGM position resume after Load: then BGM state enters the save (eh-persistence) and DR-02 changes.
- `Cue` contract gains §12 fields: the checker's S5/S6 become contract tests.
- WHATWG adds frame-accurate cue events (R10-S01 goals land): prefer them over rVFC.

## Unresolved decisions for Core
1. Extend `Cue` with `channel/blocking/timeoutMs/onSkip/clockOwner` (or keep them authoring-only)?
2. Blocking video timeout: the 15 000 ms in the example is a **proposed budget**; calibrate as max(video duration, p95 load-to-playing on iPhone 13) and confirm.
3. Should a ledger wrapper (`ledgerPorts`) be added as test-only code in `src/app/testing/`?
4. Autoplay UX: one global "Bật âm thanh" control vs per-cue; owned with eh-vn-ui.

## Confidence
- Dispatcher behaviour and test coverage: **high** (read code + tests).
- Browser rules (play promise, AbortError, autoplay, rVFC, WebVTT): **high** for the normative text, **med** for cross-browser behaviour.
- Future adapter skeleton (worked example): **med** (not executed against a real element).
- Sync budgets: **low** (no measurement possible with empty assets).

## Negative triggers (must NOT route to eh-media)
1. Optimize SQLite indexes for the completions table.
2. Auto tiếp tục chạy khi đóng mở panel và làm nhảy choice (→ eh-runtime).
3. Reduce draw calls in the cathedral when Settings is open (→ eh-performance).
4. Migrate save cu sang schema moi (→ eh-persistence).
5. Đổi màu nút Bật âm thanh cho nổi hơn (→ eh-vn-ui).
6. Viết lại lời thoại cho cảnh xưng tội (→ eh-story).
7. Cache-Control cho file video sau khi deploy (→ eh-cache).

## Positive triggers (must route to eh-media)
1. Load lúc video chưa kết thúc làm voice cũ phát lại.
2. After Quick Load the old SFX fires again on the restored line.
3. Design the first real AudioPort adapter with AbortController cleanup.
4. tai save xong nhac nen BGM khong duoc dung lai.
5. Phụ đề WebVTT của video bị lệch sau khi tạm dừng.
6. A media promise never settles and the run cannot reach End with audio blocked (T09).
7. play() bị từ chối do autoplay, cần nút bật âm thanh mà không chặn đọc.

## Files written
- `.claude/skills/eh-media/SKILL.md`
- `.claude/skills/eh-media/references/{rationale,sources,worked-example,review-rubric}.md`
- `.claude/skills/eh-media/assets/{cue-sheet.starter.json,cue-sheet.example.json,media-ledger.starter.csv,media-ledger.example.csv,cue-lifetime.md}`
- `.claude/skills/eh-media/scripts/{check-media.mjs,check-media.test.mjs}`
- `docs/skills/research/R10-eh-media.md`, `docs/skills/research/R10-sources.json`

## Revisions (2026-12-21, after R09 peer review `docs/skills/reviews/R09-reviews-R10.md`)
- **Blocking 1 fixed (started media ignores the reading pause):** added SKILL.md step 6b, DR-eh-media-06 (injection of `reading.isPaused`/`subscribePause` into adapter factories; `MediaContext` extension kept as PROPOSAL for Core), a pausing improved adapter in `worked-example.md`, and rubric M18.
- **Should-fix 2 fixed:** the ledger now has `requester=pause` rows and rule L9 (no scene write strictly inside a pause). Ledger times are documented as session wall ms. Example ledger gains `p1` (Settings 60–100). The new test "L9 rejects a caption write while Settings pauses reading" reproduces R09's `paused.csv` case.
- **Should-fix 4 fixed:** SKILL.md "Do not use" names the consumed functions and their semantics.
- **Note 5 fixed:** the starter cue sheet notes say what `null` durable means before and after a Load. **Note 6:** the adapter now removes its abort listener on `ended`.
- **Should-fix 3 (Auto ignores voice length) not changed here:** this is shared with eh-runtime. Proposed split: the adapter reports the duration, and eh-runtime owns the deadline. Open for Core.
- **Note 7 (rVFC on iPhone 13 WebKit):** still UNKNOWN; `timeupdate` stays the fallback.
- **New, found during my review of R09:** a Load at a line whose background is null drops the background carried through earlier null lines (scratch vitest, `naveCurrent:false`). Recorded as DR-eh-media-07 and rubric M19. The recommended authoring rule is to name durables explicitly on save-point lines; deriving them from the path needs Core.
- Test after revisions: `node --test .claude/skills/eh-media/scripts/check-media.test.mjs` gave 8 tests, 8 pass, 0 fail; the example sheet with the ledger prints `OK`.
