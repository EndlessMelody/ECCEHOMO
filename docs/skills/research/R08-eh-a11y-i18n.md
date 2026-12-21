---
type: research-return
tags: [eccehomo, skills, research, a11y, i18n]
---

# R08 · eh-a11y-i18n · Accessibility and Vietnamese localization

## Scope
Grapheme-safe typewriter reveal, one full accessible utterance per line, focus order and restoration, 200% resize and 320 CSS px reflow, 360×800 and 844×390, contrast, reduced motion, target size, Vietnamese NFC/NFD and font glyph coverage, and an evidence format that keeps automated, tree and real screen-reader evidence apart.

## Non-goals
Writing Vietnamese lines or names (eh-story); visual hierarchy, captions, glass look (eh-vn-ui); reveal timing and Auto (eh-runtime); test harness design (eh-verification); WebGL cost under reduced motion (eh-performance). Adding fonts or dependencies (Core, P-004).

## Existing overlaps
- eh-vn-ui (R07): owns UI state matrix #5; R08 consumes rows L2, Q1–Q4, M1, C1 and adds accessibility columns (focus visibility, announcement, tier). R07 already lists 2.4.11 for M1.
- eh-runtime (R09): reveal timing in `readingTiming.ts`; R08 owns only the grapheme unit and the no-segmenter fallback.
- eh-verification (R15): runs the e2e; R08 supplies assertions.
- Installed plugin skills: `design-skills:accessibility-audit` and `design:accessibility-review` (generic WCAG audits, no Vietnamese/grapheme or repo anchors). R08 is the repo-specific one.

## Checked files and symbols (FACT)
- `src/app/readingTiming.ts:63-104` `startReveal` (Intl.Segmenter grapheme, `graphemeEnds`), `sampleReveal` (slices at grapheme ends), `:72-75` no-segmenter → instant.
- `src/app/readingTiming.test.ts:16-35` combining marks `a\u0306\u0301`, emoji, instant/reduced/null segmenter.
- `src/app/readingController.ts:46` reduced-motion merge into immediate reveal; `:227,275` `locale: 'vi'`.
- `src/ui/ReadingLine.tsx:43,51` plate row and line `aria-hidden`; `:52-53` measure span + revealed span; `:121` `aria-label="Tiếp"`.
- `src/ui/GameShell.tsx:404-406` single polite atomic live region `speakerName(vm.speaker). vm.text`; `:172-214` focus restoration; `:370` reduced motion; `:407` `inert`; `:251` save status.
- `src/ui/kit/IconButton.tsx:9-14` caption `role="status" aria-live="polite"`; `:41-56` `aria-pressed`, `aria-disabled` + `aria-describedby` reason.
- `src/ui/speakerName.ts:8` `isNarrator`, `:12-17` `speakerName` (`Nhân vật n+1`).
- `src/ui/theme/tokens.css:17-22` system fonts only; `:121-160` no-blur, reduced transparency, contrast, reduced motion.
- `src/ui/kit/iconButton.module.css:6-9` 44×44; `src/ui/reading.module.css:48,66,145-146`.
- `index.html:2` `lang="vi"`; `src/ui/PsychePanel.tsx:48` `lang="la"`.
- `docs/proposals/P-004.md:27` glyph split observation ("sô´"), Palatino 100% coverage via CDP; `:56` WebKit coverage unmeasured.
- axe e2e: `tests/e2e/reading.spec.ts:67-91` (360×800 included), `reading-controls.spec.ts:140`, `save-library.spec.ts:150`, others. No 320 px test.

## Sources
| ID | Source | Role |
|---|---|---|
| R08-S01 | WCAG 2.2 REC 2024-12-12 | primary, normative thresholds |
| R08-S02 | UAX #29 rev 49 (Unicode 18) | primary, grapheme clusters |
| R08-S03 | UAX #15 rev 58 | primary, NFC/NFD, canonical ordering |
| R08-S04 | MDN Intl.Segmenter | API, Baseline 2024-04 |
| R08-S05 | MDN String.normalize | NFC/NFD behaviour in JS |
| R08-S06 | WAI-ARIA APG Dialog (Modal) | focus on open/close |
| R08-S07 | MDN aria-live | polite vs assertive |
| R08-S08 | MDN ARIA live regions guide | region in initial markup |
| R08-S09 | Roselli, Live Region Support (2026-01-14) | counterposition: per-AT variance, duplicates |
9 checked, 0 failed. Details: `R08-sources.json`, `.claude/skills/eh-a11y-i18n/references/sources.md`.

## Key results
- FACT: the reveal is already grapheme-safe; the gap is a missing NFD Vietnamese frame test.
- OBSERVATION (Node v24.22.3): NFC `nguyện` and `tưởng` pass code-unit stepping by luck; their NFD forms split at 2 and 3 steps; stacked `a\u0306\u0301\u0323` splits at 3; the synthetic 40-letter name passes.
- FACT + PROPOSAL: narrator lines would be announced as ". text" or "NAR. text" (`GameShell.tsx:405`); latent because the mock has only `SPK_0..3`.
- UNKNOWN: duplicate announcement for Auto/Skip (caption `role=status` plus `aria-pressed`); needs a T3 run.
- FACT (absence): no 320 px reflow or 200% text-zoom e2e.

## Second plausible design (rejected)
Normalize every line to NFC at runtime and step by code point. Fixes most Vietnamese but not emoji ZWJ sequences or marks without a precomposed form, and changes content bytes relative to the graph hash. Rejected in DR-a11y-01.

## One unsupported assumption
Every target browser's `Intl.Segmenter` ICU data matches UAX #29 for Vietnamese marks. Not measured on WebKit iOS.

## One hard edge case
NFD content plus a font with poor mark positioning (P-004's old Lora): even a grapheme-correct reveal shows "sô´"-style spacing marks at rest. The script passes and the code is right, but the screen is wrong. Only per-node font measurement (CDP `getPlatformFontsForNode`) finds it; the fix is a font decision for Core, not code.

## What would change the recommendation
Dialogue drawn as canvas/WebGL text (segmentation would move into the renderer); voice audio landing (AT speech vs voice competition); a cast table with long names (calibrate the 2-line plate budget); T3 results that show the single region is dropped on Advance.

## Unresolved decisions for Core
1. Accept the narrator utterance fix (`isNarrator` in the live region text)?
2. Add the NFD frame vitest and a 320 px / 200% text e2e?
3. Normalize authored content at import time (content pipeline), yes or no?
4. P-004 §Fonts: self-host OFL fonts with a Vietnamese `unicode-range`, or keep system faces; and who measures WebKit coverage on a real iPhone?
5. Should toggles keep both the caption live region and `aria-pressed`, pending T3?

## Confidence
- Grapheme/normalization claims: **high** (primary specs + script output).
- Repository behaviour from code: **high** for structure, **med** for runtime focus (not executed).
- Screen-reader behaviour: **low** (no T3 run; only a third-party survey).
- Layout at 320/360 with long names: **low** (not measured).

## Negative triggers (must NOT route here)
1. "Viết đoạn độc thoại mới cho nhân vật bằng tiếng Việt" → eh-story.
2. "Translate this confession scene into Vietnamese" → eh-story.
3. "Make the Lobby primary button more prominent" → eh-vn-ui.
4. "Auto keeps running after closing Settings" → eh-runtime.
5. "Giam draw call khi mo Cai dat" → eh-performance.
6. "Add a backend endpoint for saves" → eh-backend.

## Positive triggers (must route here)
1. "Dấu tiếng Việt bị tách khi chạy chữ" / "dau bi tach khi chay chu".
2. "Focus disappears after closing the Settings panel at 200% zoom."
3. "Trình đọc màn hình đọc câu thoại hai lần."
4. "Nameplate with a long name overflows at 360×800."
5. "Check reflow at 320 CSS px and target sizes on the HUD."
6. "loi focus o zoom 200%, kiem tra NFD nguyen tuong."

## Files written
- `.claude/skills/eh-a11y-i18n/SKILL.md`
- `.claude/skills/eh-a11y-i18n/references/{rationale,sources,worked-example,review-rubric}.md`
- `.claude/skills/eh-a11y-i18n/assets/a11y-evidence-starter.md`, `a11y-evidence-eccehomo.md`
- `.claude/skills/eh-a11y-i18n/scripts/grapheme-check.mjs`, `grapheme-check.test.mjs`
- `docs/skills/research/R08-eh-a11y-i18n.md`, `docs/skills/research/R08-sources.json`

## Revisions (2026-12-21, after R07's review `docs/skills/reviews/R07-reviews-R08.md`)
- **Blocking 1 fixed: "sô´" misrouted to fonts.** `grapheme-check.mjs` now runs a content check first. It flags a spacing diacritic after a letter (U+00B4, U+0060, U+02C0–U+02DF) and NFC clusters that still contain a combining mark. Either one gives **exit 3**, which takes priority over exit 1 (code-unit split). Verdicts no longer print "PASS"; they say "content ok" or "no code-unit split". SKILL step 2 now stops on exit 3 and sends the issue to the content owner. A font diagnosis is made only when a mark is broken **at rest** and the script exits 0 or 1. Review rubric A7 added.
- **Blocking 2 fixed: "sô´" cause.** worked-example §2 now separates three failure modes. (i) A reveal frame ends mid-cluster: code, visible only while revealing. (ii) Glyph coverage or mark placement: font, visible at rest, in either form. This is the P-004 report, `P-004.md:27`. (iii) Wrong content: exit 3.
- Should-fix items also done:
  - Step 3 adds an NFC-vs-NFD matched-capture check for mark placement.
  - Added the same-class samples `so\u0301\u0302` (exit 3) and `so\u0302\u0301` (exit 1).
  - §7 notes that import normalization cannot repair same-class order.
  - The evidence sheet now records the disabled-reason duplicate as OBSERVATION from code.
  - It adds the rule agreed with R07 that the focus caption is visual only.
  - The 360×800 Tải nhanh restoration row now opens from the system-menu item.
- Hard edge case restated: a font fault with well-formed content. The script gives exit 0 or 1, the code is right, and the mark is still broken at rest. Only CDP fonts plus matched captures catch it.
- Test: `node --test .claude/skills/eh-a11y-i18n/scripts/grapheme-check.test.mjs` on Node v24.22.3 → tests 13, pass 13, fail 0.
- My review of R07: `docs/skills/reviews/R08-reviews-R07.md` (2 blocking, 5 should-fix, 3 notes).
