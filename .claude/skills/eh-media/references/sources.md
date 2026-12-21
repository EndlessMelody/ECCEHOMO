---
type: reference
tags: [eccehomo, skills, eh-media, sources]
---

# eh-media sources (accessed 2026-12-18)

Machine-readable copy: `docs/skills/research/R10-sources.json`. Each was opened; locators are what the page showed on the access date.

| ID | Source | Status / version | Can establish | Cannot establish | Review trigger |
|---|---|---|---|---|---|
| R10-S01 | W3C Media & Entertainment IG, *Media Timed Events* (ed. C. Needham), https://www.w3.org/TR/media-timed-events/ §5.3, §6.3, §6.8 | **Interest Group Note**, 25 June 2020. Requirements and gap analysis, not a normative spec, not Membership-endorsed | That cue-event delivery via "time marches on"/`timeupdate` can lag (up to ~250 ms reported) and that 20 ms is the stated goal for frame-accurate sync; that `DataCue` is not in the HTML Standard | Any browser guarantee; actual latency on our targets | DataCue or "time marches on" changes reach WHATWG HTML |
| R10-S02 | MDN, *Web Audio API best practices*, https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices, "Autoplay policy", "Taking care with timings" | Living doc | Create/resume AudioContext inside a user gesture; states `suspended/running/closed`; prefer `AudioParam.setValueAtTime` for timed work | Exact per-browser policy | MDN rewrite or new autoplay API |
| R10-S03 | MDN, *Autoplay guide for media and Web Audio APIs*, https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay | Living doc | Autoplay allowed when muted, after interaction, or by engagement/allowlist; **policies vary by browser** (counterposition to a single rule); `play()` rejects with `NotAllowedError`; `navigator.getAutoplayPolicy()` exists but is not universal and has no change event | Behaviour on a specific iPhone build (UNKNOWN until tested) | Safari or Chrome policy change |
| R10-S04 | WHATWG, *HTML Living Standard* §4.8.11 Media elements, https://html.spec.whatwg.org/multipage/media.html, anchors `#dom-media-play`, `#list-of-pending-play-promises`, `#internal-pause-steps`, `#media-element-load-algorithm`, `#time-marches-on` | Living Standard (normative) | `play()` returns a promise rejected with `NotAllowedError` when not allowed to play; pending play promises rejected with `AbortError` on pause and when a new load starts; `timeupdate` every 15–250 ms | How fast a given engine settles promises | Edits to the media section |
| R10-S05 | MDN, *HTMLVideoElement.requestVideoFrameCallback()*, https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback | Baseline 2024 (newly available) | One-shot per registration, `cancelVideoFrameCallback`, `metadata.mediaTime/presentedFrames/expectedDisplayTime`; best-effort, may be one v-sync late, compare `presentedFrames` to detect skips | Support on older devices; that every frame is delivered | Baseline "widely available" |
| R10-S06 | W3C Timed Text WG, *WebVTT: The Web Video Text Tracks Format*, https://www.w3.org/TR/webvtt1/ §3.1, §4.1 | **Candidate Recommendation Draft**, 20 May 2026 | Cue timing syntax, optional unique cue identifier, end time strictly greater than start, cues ordered by start time, one kind of data per file | Rendering quality, font fallback for Vietnamese (eh-a11y-i18n) | Advances to Recommendation |
| R10-S07 | React team, *useEffect* reference, https://react.dev/reference/react/useEffect ("Connecting to an external system", "Fetching data with Effects", Strict Mode note) | Docs for React 19 (repo pins 19.3.1) | Cleanup runs before re-run with changed deps and on unmount; dev Strict Mode runs an extra setup+cleanup; `ignore` flag set in cleanup prevents out-of-order results | That keyed effects re-run on a same-key Load (they do not; see rationale) | React major release |
| R10-S08 | MDN, *AbortSignal*, https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal | Baseline widely available (since 2018) | `aborted`, `reason`, `abort` event, `throwIfAborted`, `AbortSignal.timeout` (TimeoutError), `AbortSignal.any`; fetch rejects with AbortError | That media element callbacks observe a signal (they do not by themselves) | — |

## Repository sources (authority above external sources for this project)
`src/ports/media.ts`, `src/app/mediaEffects.ts` (+ test), `src/app/mediaSession.test.ts`, `src/app/createSession.ts`, `src/engine/reduce.ts`, `src/contracts/graph.ts`, `src/contracts/runtime.ts`, `src/main.tsx`, `src/content/media.json`, `tests/e2e/multimodal.spec.ts`, `docs/system-design.md` §12, §15 (T09, T10).

## Limitations and counterpositions
- R10-S01 is a requirements note; use it to justify *why* not to trust `timeupdate` for fine sync, not as a browser guarantee.
- R10-S03 and R10-S05 both say behaviour varies or is best-effort: any sync budget here is a **proposed budget** until measured on desktop Chromium/WebKit and iPhone 13 (Playwright device) and a real device.
- Partial fetch: the HTML media page is ~390k characters; the events summary table (`#mediaevents`) was not reached. Events used here (`pause`, `ended`, `playing`, `waiting`, `abort`, `emptied`) were confirmed from the algorithm text instead.
