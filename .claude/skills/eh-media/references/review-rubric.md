---
type: reference
tags: [eccehomo, skills, eh-media, review]
---

# eh-media review rubric

Apply to any diff touching `src/ports/media.ts`, `src/app/mediaEffects.ts`, `src/adapters/*Media*`, `src/stage/**` playback, `src/content/media.json`, or cue-related graph fields. A single FAIL blocks; return it to the author with the rule ID.

| ID | Check | Pass | Fail |
|---|---|---|---|
| M1 | Asset rules | No new file under `assets-empty/`, no silent/placeholder media, no external URL, no `src=""` | Any of these appear |
| M2 | Dependencies | No howler / PixiJS / new media lib unless an ACCEPTed proposal is cited | New dependency without ACCEPT |
| M3 | Null asset | `assetId: null` settles at enqueue: no resolve, timer, listener or AbortController (`mediaEffects.test.ts:47` still green) | Null routed, scheduled or awaited |
| M4 | Unresolved asset | Reported `unresolved`, not dispatched, reading continues | Throws, blocks, or retries |
| M5 | Ownership guard | Every adapter `await`, event listener, promise callback and rVFC checks `ctx.isCurrent()` before writing | Any write path without a guard |
| M6 | Cleanup | Abort listener releases only handles this call created (pause, detach, disconnect, cancel rVFC, revoke blob URL); listeners removed | Global teardown, or leaked element/listener |
| M7 | Cancelled ≠ failed | `AbortError` after abort is silent; real failures still reach `report('adapter-failed')` | AbortError reported, or real errors swallowed |
| M8 | Load semantics | After RESTORED only durable slots rebuild; voice/video/SFX not replayed (`mediaSession.test.ts:18` green) | One-shot replays or durable missing after Load |
| M9 | Same-epoch replacement | Changing durable asset id aborts the old owner | Old decode can overwrite new background |
| M10 | Clock owner | Each cue names one clock (active, audioContext, mediaTime); none uses frame counts or wall clock while reading is paused | Mixed or frame-count timing |
| M11 | Autoplay | `NotAllowedError` / suspended context → cue settles, enable-sound control, text continues | Progress blocked, retry loop, or console-only |
| M12 | Captions | Non-null voice/video has a caption cue with the same atMs and clock; WebVTT end > start, ordered | Missing or drifting captions |
| M13 | No hang | Port promise settles at start/abort, never awaits `ended` unboundedly; blocking cues have `timeoutMs` and skip | Promise can outlive the node |
| M14 | Ledger | Scenario ledger passes `check-media.mjs` with exit 0 | Any FAIL line |
| M15 | Evidence | `npm run verify` green; `npm run e2e` multimodal spec green; new test fails on the old code | Claims without test output |
| M16 | Boundaries | `src/ui/` does not import adapters; engine untouched; `SaveV1` unchanged | Boundary or save change hidden in a media PR |
| M18 | Pause | Started voice/video pause when `reading.isPaused()` becomes true and resume after; ledger L9 passes | Media keeps playing under Settings or a hidden tab |
| M19 | Save-point durables | Lines that can be loaded name their background/BGM explicitly, or restore derives them (DR-07) | Load at a null-slot line drops the inherited background |
| M17 | Labels | Budgets labelled "proposed budget" with a calibration plan; browser behaviour claims cite R10 sources | Unlabelled numbers or uncited guarantees |
