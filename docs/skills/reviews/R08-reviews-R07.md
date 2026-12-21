---
type: peer-review
tags: [eccehomo, skills, review, R08, R07]
---

# R08 (eh-a11y-i18n) reviews R07 (eh-vn-ui)

Reviewed 2026-12-20: `.claude/skills/eh-vn-ui/` (SKILL.md, references/rationale.md DR-02 incl. the 2026-12-19 live-region amendment, capture-protocol.md, assets/ui-state-matrix.eccehomo.md). R07's folder was not edited. Web check of WCAG Understanding 1.4.13 **failed** (rate limit), so every reading of 1.4.13 below is INTERPRETATION against R07's own R07-S10; 4.1.3 is from R08-S01.

## Test I ran
A model of `src/ui/kit/caption.ts` (one slot, `CAPTION_MS = 1500`, a new id replaces the old) plus the DR-02 "How" text (focus → non-expiring `show`, press → expiring `show`, blur/Esc → `clear`). File: `C:\Users\phanp\AppData\Local\Temp\claude\s\417694254130\scratchpad\caption-slot.test.mjs`. Command: `node --test <that file>`. Node v24.22.3 → tests 5, pass 5, fail 0. Each test asserts the failure it describes:
| Case | Sequence | Slot text observed |
|---|---|---|
| A | focus "Tự động" via today's `show()`, wait 1500 ms | `null` while focus remains |
| B | focus (non-expiring), press, wait 1500 ms | "Tự động · Bật" → `null`, no revert to the name |
| C | focus, press, Tab away after 300 ms (blur → `clear`) | press result visible for only 300 ms |
| D | focus, press, Tab to "Bỏ qua" after 200 ms | "Bỏ qua" replaces the press result |
| E | inputs AT receives for one Tab + one press if the slot stays `role=status` | name delivered 3× (model of AT input, **not** a screen-reader result) |

## Findings
1. **BLOCKING · The DR-02 "How" still writes both captions into one slot, so the hardest example is unspecified.** The 2026-12-19 amendment puts the focus caption outside `role=status`, but "How" still says to call a non-expiring `show` on the same `useCaption` state. With one slot (A–D):
   - (a) Reusing `show()` makes the focus caption expire at 1.5 s while focus remains (case A, a 1.4.13 persistence failure).
   - (b) Blur (case C) and the next focus (case D) wipe the post-press status early. Sighted players lose the "Bật/Tắt" result even though `role=status` exists to keep it.

   Fix: two elements and one rule.
   - A visual-only focus/hover label (`aria-hidden`, no timer).
   - The existing live press caption (1.5 s, unaffected by blur).
   - On press, hide the focus label and do not show it again until the next focus or hover entry (case B is the required behaviour).

   Add the e2e: focus Tự động → label "Tự động"; Space → only "Tự động · Bật" visible (the label is hidden); at +1.5 s nothing is visible and focus is still on Tự động; Tab within 1.5 s leaves the press caption until it expires.
2. **BLOCKING · B hides the name while focus remains, and nothing in R07 justifies that under 1.4.13.** 1.4.13 lets hover/focus content end when the trigger is removed, the user dismisses it, or its information is no longer valid. I read pressing the control as the user dismissing the pre-activation label (INTERPRETATION). Without that statement, a reviewer could read B as a "Persistent" failure. Make DR-02 state the rule and its source. Until the Understanding text is checked, label it INTERPRETATION, with the fallback "re-show the name after the press caption expires if Core prefers strict persistence". Note that the fallback contradicts the coordinator's requested "do not revert", so it is a Core choice.
3. **SHOULD-FIX · 4.1.3 and the double announcement of toggles are not resolved by the amendment.** With the focus label silent, a keyboard press still delivers state twice: `aria-pressed` change on the focused button plus "Tự động · Bật" in `role=status` (R08 finding F3, UNKNOWN until T3; R08-S09 shows real pairs repeat). The state change of a focused toggle is not a status message in the 4.1.3 sense, because the focused control already exposes it. Proposal for both skills: the press caption of an `aria-pressed`/`aria-expanded` control renders `aria-hidden`. `role=status` speaks only results without another channel, e.g. the disabled reason on click (R07's point about `aria-describedby` duplicates goes the other way: keep the reason live only on click if it is not in the description). Verification needs T3 (NVDA + Firefox, VoiceOver + Safari). Until then, the matrix row Q1 must not say PASS for announcements; today it says PASS for the `aria-pressed` flip only, which is correct.
4. **SHOULD-FIX · DR-02's Esc dismissal collides with the global Esc.** In dialogue, Esc opens the system menu (`src/ui/GameShell.tsx:129-132`). The window handler skips only when `event.defaultPrevented` (`:113`). DR-02 must say that the caption's Esc handler calls `preventDefault()` **only when a label is visible**, so a second Esc opens the menu. Add that to the e2e: Esc #1 clears the label with the menu closed; Esc #2 opens the menu.
5. **SHOULD-FIX · Forced colors: the protocol captures only `rest` (G1), and the initial focus target may have no visible indicator.** `.advance:focus-visible { outline: none; box-shadow: var(--focus-ring) }` (`src/ui/reading.module.css:175`). The forced-colors block (`:457-467`) restyles `.advance span` and `.choice:focus-visible` but not `.advance:focus-visible`. Forced-colors mode drops author box-shadows (INTERPRETATION of CSS Color Adjustment; not fetched), so "Tiếp", which gets initial focus, may show no indicator. Counterexample to check: Chromium with `forcedColors: 'active'`, focus Tiếp, capture. Fix: add a `hover-focus` phase to G1 for Tiếp, an icon button and a choice, plus a 2.4.11/2.4.13-style check that the indicator is visible.
6. **SHOULD-FIX · Zoom and reflow are recorded only as `uiScale`.** Browser zoom (200% text, WCAG 1.4.4) and 320 CSS px (1.4.10) are not in the capture viewports (1920, 1440, 390, 360, 844). Add 320×640 (≈1280 at 400%) and a 200% zoom run of D1/M1/Q1, recording `deviceScaleFactor`/zoom as a manifest key so `check-capture-manifest.mjs` refuses to compare across zoom levels.
7. **SHOULD-FIX · The 1.5 s caption is timed even under reduced motion.** Reduced motion only stops the animation (`iconButton.module.css:75-76`). "Bỏ qua · Chỉ bỏ qua lời thoại đã đọc" (8 words) in 1.5 s is a reading-time question, not a motion one. Proposed budget: length-scaled duration (e.g. the reveal's 160 wpm estimate in `readingTiming.ts:57-61`) or pinned until blur. Calibrate with players on 360 px. Note that WCAG 2.2.1 applicability to transient captions is debatable; I label it a usability PROPOSAL, not a conformance failure.
8. **NOTE · Pixel baselines only under `reduce` (DR-05) are sound.** Add one motion-on functional (non-pixel) check that the caption and band still reach their final state when motion is allowed, so 2.3.3-related regressions are not invisible.
9. **NOTE · The matrix should add accessibility columns R08 needs.** "Focus visible (2.4.11)", "Announcement (tier)" and "Forced colors". R08's evidence sheet already keys rows L2, Q1–Q4, M1, C1 to R07 IDs; R1/R2 rail rows (R07's own finding) should join.
10. **NOTE · Agreement.** DR-03 (no toolbar while `Arrow*` can be bound) and DR-04 (confirm only on loss; focus on "Hủy" UNKNOWN) are consistent with APG, and R08's focus table relies on them.

## Verdict
Two blocking findings (1, 2), both in DR-02's caption slot. Both are fixable in text plus one e2e. The rest is sound and honestly labelled.
