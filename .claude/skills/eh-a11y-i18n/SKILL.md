---
name: eh-a11y-i18n
description: >-
  Audit ECCEHOMO accessibility and Vietnamese text handling. Use when Vietnamese diacritics break during the typewriter reveal, a line is announced twice or never by a screen reader, focus is lost or lands wrong after closing a dialog, panel or menu, controls overlap or need two-dimensional scrolling at 200% zoom, 320 CSS px or 360x800, contrast or reduced motion fails, touch targets are too small, or a font splits dau into separate glyphs (NFC/NFD, glyph coverage). Produces grapheme samples, a focus order table and an accessibility evidence sheet that keeps accessibility-tree checks apart from real NVDA/VoiceOver runs. Not for writing Vietnamese dialogue or monologue (use eh-story), not for visual hierarchy or icon captions (use eh-vn-ui), not for reveal timing or Auto (use eh-runtime). Tiếng Việt - dấu bị tách khi chạy chữ, loi focus o zoom 200%, trình đọc màn hình đọc hai lần.
---

# eh-a11y-i18n · Accessibility and Vietnamese localization

Advisory procedure. It never grants write permission and never overrides `.claude/settings.json` or `.claude/hooks/guard-branch.mjs`. Facts: [project-facts](../../../docs/skills/shared/project-facts.md). Labels and decision format: [decision-record](../../../docs/skills/shared/decision-record.md).

## When to use
- A Vietnamese line shows a bare vowel, a floating mark or a "sô´"-style split while revealing or at rest.
- A dialogue line, caption or save status is announced twice, cut off, or not at all.
- Focus is lost, jumps to `<body>`, or does not return to the opener after a dialog, panel, menu or confirmation closes.
- Layout at 200% text zoom, 320 CSS px width, 360×800 or 844×390 clips content, hides focus or needs two-dimensional scrolling.
- Contrast, reduced motion, reduced transparency, target size or `lang` handling needs evidence for a review or proposal.

## Do not use
- Writing or translating new Vietnamese lines, names or monologue → **eh-story** (this skill only checks how text renders and is announced).
- Lobby hierarchy, glass styling, icon disclosure, nameplate placement → **eh-vn-ui** (this skill adds the accessibility columns to its UI state matrix).
- Reveal speed, Auto deadline, pause/resume ordering → **eh-runtime**.
- Writing Playwright specs or visual baselines in general → **eh-verification** (call this skill for the a11y assertions).
- WebGL frame cost under reduced motion → **eh-performance**.

## Prerequisite checks
1. Read [project-facts](../../../docs/skills/shared/project-facts.md). The cast table is pending (`src/ui/speakerName.ts:2-3`); the mock graph has no story and no narrator speakers. Any real name you test with is a synthetic sample, never canon.
2. Confirm the runtime: `node --version` is 24.x (Intl.Segmenter needed by the script).
3. Decide which evidence tier you can actually produce (see step 7). If you cannot run NVDA or VoiceOver, the sheet says **NOT RUN** for those rows. Never infer a screen-reader result from axe or from the accessibility tree.

## Inputs and outputs
- **Inputs:** the symptom (string, screen, viewport, setting), seed/graphHash/buildId when reproducing (§11 bug fields), R07's UI state matrix (#5) if it exists.
- **Outputs:** (a) grapheme sample table, (b) focus order table per screen, (c) accessibility evidence sheet from [assets/a11y-evidence-starter.md](assets/a11y-evidence-starter.md), (d) PROPOSAL decision records for any change Core must accept.

## Procedure
1. **Classify** the symptom: text shaping/reveal (go 2), announcement (go 4), focus (go 5), layout/zoom/target/contrast/motion (go 6). Several may apply; do them in this order.
2. **Content, then grapheme check.** Run `node .claude/skills/eh-a11y-i18n/scripts/grapheme-check.mjs "<line>"` (escapes like `\u0301` allowed) and again with `--form=NFD`. Read the exit code in this order:
   - **Exit 3 = content issue: STOP here.** The text itself is wrong: a spacing diacritic after a letter (`sô´` typed as `s ô U+00B4`, or U+02CA/U+02CB/U+02DC/U+0060), or a mark left over after NFC (`o + U+0301 + U+0302`, same combining class, never becomes `ố`). No font, reveal or segmentation fix can repair it; report it to the content owner (eh-story for wording, Core for an import-normalization PROPOSAL).
   - Exit 1 = content ok, but code-unit slicing would split a cluster. Confirm the app path: `startReveal` segments once with `Intl.Segmenter` and slices only at `graphemeEnds` (`src/app/readingTiming.ts:63-104`), locale `'vi'` (`src/app/readingController.ts:227,275`).
   - Exit 0 = no content issue and no code-unit split for this exact string. Never write it up as "PASS": it says nothing about fonts.
   - If the script gives 0 or 1, the app steps by grapheme, and a broken mark is still **visible at rest** → it is a **font** problem (coverage or mark positioning, any normalization form): go 3. If it is visible **only mid-reveal** → reveal code: next branch.
   - If the code slices by `.length`, `[...str]` code points, or a regex on `\w` → STOP and write a PROPOSAL to step by grapheme ends; cite DR-a11y-01.
   - If `Intl.Segmenter` is missing, the app shows the whole line at once (`readingTiming.ts:72-75`). That is the accepted fallback; do not add a polyfill dependency without an ACCEPTed proposal.
3. **Font coverage and mark placement.** Compare the computed family against `--font-read`/`--font-display` (`src/ui/theme/tokens.css:17-22`). (a) Coverage: measure per-node platform fonts (Chrome DevTools Protocol `CSS.getPlatformFontsForNode`) as P-004 did (`docs/proposals/P-004.md:27`); more than one platform font per line = fallback. (b) Placement: coverage can be 100% while mark-to-base anchoring is missing, so render the same word in NFC and NFD in the same node and font at 1920×1080 and 360×800 and compare matched captures (eh-vn-ui `capture-protocol.md` conditions); any difference fails. Record OBSERVATION with browser, OS and font file versions. Self-hosting fonts is pending Core (P-004 §Fonts): do not add font files.
4. **Announcement.** Exactly one accessible utterance per line: the visible line is `aria-hidden` (`src/ui/ReadingLine.tsx:43,51`) and one polite atomic region speaks `name. text` (`src/ui/GameShell.tsx:404-406`). Check that no new `aria-live`, `role="status"` or `aria-describedby` repeats the same text. For toggle buttons, the caption region (`src/ui/kit/IconButton.tsx:9-14`) and `aria-pressed` both report state: list it as a possible duplicate and mark it UNKNOWN until a real screen-reader run.
   - Narrator lines: the region calls `speakerName` without `isNarrator` (`GameShell.tsx:405`), so a narration node would announce its raw id or a leading ". ". Latent today (mock has only `SPK_0..3`); flag before real content lands.
5. **Focus.** Build the focus order table (template in the starter asset) by tabbing, not by reading JSX. Check restoration against the APG modal dialog rule: return to the opener, else a logical fallback (`GameShell.tsx:172-214` uses opener → primary CTA). Check WCAG 2.4.11 at 360×800: a focused control must not be entirely covered by the HUD, caption or band.
6. **Layout, contrast, motion, targets.** Test 320×256 CSS px (1280 px at 400% zoom), 200% text-only zoom, 360×800 and 844×390. Long name: use the synthetic sample in [references/worked-example.md](references/worked-example.md). Contrast: measure the text over the worst glass state, with and without `backdrop-filter`. Reduced motion: system setting and the in-game switch must both reach `reducedMotion` (`GameShell.tsx:370`). Targets: ≥ 24×24 CSS px is the WCAG 2.5.8 floor; the project declares 44×44 (`src/ui/kit/iconButton.module.css:6-9`) as a proposed budget, not a WCAG requirement.
7. **Evidence tiers.** Fill the sheet with the tier per row: T1 automated (axe via `@axe-core/playwright`), T2 accessibility-tree inspection (Playwright `ariaSnapshot`, DevTools Accessibility pane), T3 real screen reader with named version and browser. A T3 row without a recording or log stays **NOT RUN**.
8. **Decide.** For each defect write a DR in the shared format. STOP and ask Core if the fix changes art direction, adds a dependency/font asset, or changes `SaveV1`/settings shape.

## Repository anchors
- `src/app/readingTiming.ts` `startReveal`, `sampleReveal`, `graphemeEnds`; test `readingTiming.test.ts:16-35` (combining marks, emoji, instant/reduced/no-segmenter).
- `src/ui/ReadingLine.tsx` `DialogueBand` (measure span + revealed span, `aria-hidden` line), advance button `aria-label="Tiếp"`.
- `src/ui/GameShell.tsx:404-406` live region; `:172-214` focus restoration; `:370` reduced motion merge.
- `src/ui/kit/IconButton.tsx` caption `role="status"`, `aria-disabled` + `aria-describedby` reason.
- `src/ui/speakerName.ts` `speakerName`, `isNarrator`. `index.html:2` `lang="vi"`; `src/ui/PsychePanel.tsx:48` `lang="la"`.
- `src/ui/theme/tokens.css:17-22` fonts, `:126-160` reduced transparency/contrast/motion. `src/adapters/browserClock.ts:5` media query.
- e2e with axe: `tests/e2e/reading.spec.ts:67-91` (includes 360×800), `reading-controls.spec.ts:140`, `save-library.spec.ts:150`. No 320 px reflow test exists (grep `320` in `tests/e2e`).

## Verification
- `node --test .claude/skills/eh-a11y-i18n/scripts/grapheme-check.test.mjs` → 13 pass, 0 fail.
- `node .claude/skills/eh-a11y-i18n/scripts/grapheme-check.mjs nguyện` → exit 0; `... --form=NFD nguyện` → exit 1 with 2 split steps; `... 's\u00f4\u00b4'` → exit 3 (content issue).
- Review check: every row in the evidence sheet names its tier; no T3 cell says PASS without tool/version/date.
- Core runs `npm run verify` and `npm run e2e` for any code change (this skill does not run them).

## Rollback
The skill writes only evidence and proposals. To revert a fix that came from it, revert that commit on its `feat/*`/`fix/*` branch; the evidence sheet stays as the record of why.

## Related skills
eh-vn-ui (R07, UI state matrix #5 owner) · eh-runtime (reveal timing) · eh-verification (test harness) · eh-story (text authorship) · eh-performance (motion cost).

## References
- [references/rationale.md](references/rationale.md): decision records; open when proposing a change.
- [references/worked-example.md](references/worked-example.md): grapheme samples, long name at 360×800, rejected/improved versions; open first for any text bug.
- [references/sources.md](references/sources.md): what each standard can and cannot prove.
- [references/review-rubric.md](references/review-rubric.md): reviewer pass/fail list.
- [assets/a11y-evidence-starter.md](assets/a11y-evidence-starter.md) / [assets/a11y-evidence-eccehomo.md](assets/a11y-evidence-eccehomo.md).
