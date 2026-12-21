# Rationale · eh-a11y-i18n decision records

Format and labels: [decision-record](../../../../docs/skills/shared/decision-record.md). Source IDs: [sources.md](sources.md).

### DR-a11y-01 · Reveal steps by extended grapheme cluster, never by code unit   (label: FACT for current code, PROPOSAL for the extra test)
- **What:** the typewriter shows `text.slice(0, graphemeEnds[n-1])` only; the count, speed and completion are in graphemes.
- **Why:** Vietnamese stacks up to two marks on a vowel (ệ, ở, ặ). Code-unit slicing shows wrong letters mid-reveal whenever content is NFD or contains emoji.
- **Evidence:** FACT `src/app/readingTiming.ts:63-104`, `readingController.ts:227,275`. FACT UAX #29 GB9 forbids a break before Extend marks (R08-S02). OBSERVATION `grapheme-check.mjs` on Node v24.22.3: NFD `nguyện` has 2 splitting steps, NFD `tưởng` 3 ([worked-example §1](worked-example.md)).
- **How:** keep `startReveal` as is; add the NFD frame test from worked-example §3.
- **Alternative:** step by code point (`Array.from(text)`). Same criteria: still splits NFD and ZWJ emoji (`a` then `ă` then `ắ`); rejected. **Second plausible design:** normalize every line to NFC at runtime, then step by code point. Fixes most Vietnamese but not emoji or marks without a precomposed form (`a\u0306\u0301\u0323`), and changes content bytes relative to the graph hash. Rejected.
- **Cost and failure case:** one segmentation per line entry (cheap). Runtime without `Intl.Segmenter` shows the line instantly (accepted fallback, no polyfill dependency).
- **Verification:** `node --test .claude/skills/eh-a11y-i18n/scripts/grapheme-check.test.mjs` → 10/10; vitest NFD case passes.
- **Revisit when:** a new Unicode version changes GB rules, or a renderer other than DOM text (e.g. canvas/WebGL text) draws dialogue.

### DR-a11y-02 · One accessible utterance per line, from a region that exists before it changes   (label: FACT + PROPOSAL)
- **What:** revealing text stays `aria-hidden`; one polite atomic live region, present in initial markup, receives `name. text` (narration: `text` only) once per line key.
- **Why:** screen-reader users should hear the whole line once, not 40 partial updates a second, and not twice.
- **Evidence:** FACT `ReadingLine.tsx:51`, `GameShell.tsx:404-406`. FACT MDN recommends establishing the region empty in initial markup (R08-S08). FACT WCAG 4.1.3 status messages need role/properties, not focus (R08-S01). Limitation: real pairs differ and can duplicate (R08-S09). FACT narrator bug path `GameShell.tsx:405` + `speakerName.ts:8,12-17` (PROPOSAL fix).
- **How:** keep the structure; PROPOSAL: use `isNarrator` in the utterance.
- **Alternative:** `role="log"` with appended lines (a backlog-like history). Gives review by virtual cursor but grows unbounded and re-announces on some AT; the existing Nhật ký (backlog) panel already covers history. Rejected for now.
- **Cost and failure case:** if Advance is pressed during a polite announcement, AT may drop or queue; acceptable with polite. Never switch to assertive (it may clear queued speech, R08-S07).
- **Verification:** T2 locator check (one region, text equals `Nhân vật n. <line>`); T3 count per line with NVDA/Firefox and VoiceOver/Safari. T3 **NOT RUN** by R08.
- **Revisit when:** voice audio lands (spoken voice + AT speech may compete; eh-media), or a real cast table lands.

### DR-a11y-03 · Focus returns to the opener, else to the screen's primary control   (label: FACT)
- **What:** on close of panel, dialog, menu or confirmation, focus goes to the opener if it is connected, visible, enabled and tabbable; otherwise the primary CTA (`Tiếp` or the Title primary).
- **Why:** WCAG 2.4.3 order must preserve meaning; APG modal pattern returns focus to the invoker or a logical fallback (R08-S06).
- **Evidence:** FACT `GameShell.tsx:172-214` (opener checks at `:197`). R07 matrix rows Q3, Q4, M1 still UNKNOWN for capture.
- **Alternative:** always focus the primary CTA. Simpler but sends a keyboard user away from the Settings button they just used. Rejected.
- **Failure case:** opener removed (e.g. Quick Load replaced the screen) → falls to primary; correct per APG note.
- **Verification:** e2e: open each panel from its icon, Esc, `expect(opener).toBeFocused()`; after Load, `Tiếp` focused.
- **Revisit when:** dialogs move to native `<dialog>` everywhere (browser restores focus differently), or new overlays are added.

### DR-a11y-04 · Target size: WCAG floor 24 px, project budget 44 px   (label: PROPOSAL)
- **What:** treat 24×24 CSS px (or the spacing exception) as pass/fail; keep 44×44 as a **proposed budget** for touch comfort.
- **Why:** 2.5.8 AA requires only 24 px (R08-S01); 44 px is a design choice already in `iconButton.module.css:6-9`. Labeling it correctly keeps reviewers from failing a 40 px decorative ghost (`psyche.module.css:17`, `aria-hidden`, not a target).
- **Calibrate:** count mis-taps on iPhone 13 profile and a real Android phone at 360 px over 20 rail/HUD taps.
- **Revisit when:** a target drops below 44 px.

### DR-a11y-05 · Do not add or swap fonts without Core; measure glyph coverage instead   (label: FACT + UNKNOWN)
- **What:** fonts stay on system faces listed in `tokens.css:17-22`; any glyph fallback is reported with CDP per-node platform fonts.
- **Evidence:** P-004 observation that old Lora/EB Garamond split diacritics and Palatino covered 100% on the dev machine (`docs/proposals/P-004.md:27`); WebKit coverage UNKNOWN (`:56`).
- **Revisit when:** Core decides P-004 §Fonts.

## Unsupported assumption (stated once)
That `Intl.Segmenter` in every target browser uses ICU data matching UAX #29 rev 49 for Vietnamese marks. Low risk (GB9 is stable for decades) but unmeasured on WebKit iOS.
