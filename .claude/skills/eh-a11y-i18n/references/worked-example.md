# Worked example · Vietnamese reveal, one utterance, focus at 360×800

Jargon on first use:
- **Grapheme cluster**: what a reader sees as one letter, e.g. `ệ`, even if it is several code points (UAX #29, R08-S02).
- **Code point / code unit**: a Unicode scalar (`U+1EC7`) vs one 16-bit JavaScript string unit; `.length` and `.slice` count code units.
- **NFC / NFD**: composed vs decomposed normalization forms (UAX #15, R08-S03). `ệ` is 1 code unit in NFC, 3 in NFD (`e U+0323 U+0302`; the dot below sorts first because its combining class 220 is lower than the circumflex's 230).
- **Live region**: an element whose text changes are read aloud without moving focus (`aria-live`, `role="status"`).
- **Accessibility tree**: the browser's semantic model that assistive technology reads; inspecting it is not the same as hearing a screen reader.

## 1. Grapheme samples (OBSERVATION · Node v24.22.3, `Intl.Segmenter('vi')`, 2026-12-18)
Produced with `scripts/grapheme-check.mjs`; exit code in the last column.

| Sample | Form | Code points | UTF-16 len (NFC/NFD) | Graphemes | Code-unit steps that split | Exit |
|---|---|---|---|---|---|---|
| nguyện | NFC | n g u y U+1EC7 n | 6 (6/8) | 6 | none | 0 |
| nguyện | NFD | n g u y e U+0323 U+0302 n | 8 (6/8) | 6 | k=5 `nguye`, k=6 `nguyẹ` | 1 |
| tưởng | NFC | t U+01B0 U+1EDF n g | 5 (5/8) | 5 | none | 0 |
| tưởng | NFD | t u U+031B o U+031B U+0309 n g | 8 (5/8) | 5 | k=2 `tu`, k=4 `tưo`, k=5 `tươ` | 1 |
| `a\u0306\u0301\u0323` (stacked, three marks) | neither | a U+0306 U+0301 U+0323 | 4 (2/4) | 1 | k=1 `a`, k=2 `ă`, k=3 `ắ` | **3** content: NFC leaves `ặ` + U+0301, no such letter |
| `e\u0302\u0323` vs `e\u0323\u0302` | raw differ | — | both NFC to U+1EC7 (ccc 230 vs 220: reordered) | 1 | — | (test) |
| `so\u0302\u0301` (NFD `số`, canonical) | NFD | s o U+0302 U+0301 | 4 (2/4) | 2 | k=2, k=3 | 1 |
| `so\u0301\u0302` (acute first; both ccc 230, **not** reordered) | neither | s o U+0301 U+0302 | 4 | 2 | k=2, k=3 | **3** content: NFC = `só` + U+0302 |
| `s\u00f4\u00b4` (`sô´` with spacing acute U+00B4) | NFC | s U+00F4 U+00B4 | 3 | 3 | none | **3** content: spacing diacritic |
| Nguyễn Thị Phương Thảo Hoàng Ngọc Trường (synthetic long name, **not** cast) | NFC | 40 code units | 40 | 40 | none | 0 |
| Trường 👩🏽‍🚀 | NFC | emoji ZWJ sequence | — | 8 | inside the emoji | 1 |

Exit codes: 0 = content ok and no code-unit split (never "PASS"); 1 = content ok, reveal must step by grapheme; 3 = the text itself is wrong (checked first).

Reading the table: NFC Vietnamese usually avoids code-unit splits by luck, because almost every Vietnamese letter has a precomposed code point. One NFD paste (macOS file names, some IMEs, copy from PDFs) or one emoji turns code-unit stepping into visible errors. The reveal therefore must step by grapheme regardless of the source form.

## 2. Rejected version (code-unit reveal)
```ts
// REJECTED: counts UTF-16 units
const shown = text.slice(0, Math.floor(elapsedMs * speed / 1000))
```
Observable: with NFD `nguyện` at 40/s, frame 5 shows `nguye` (a plain *e*, a different letter), frame 6 shows `nguyẹ`, frame 7 `nguyệ`. The diacritics appear to "fall onto" the vowel one at a time, only **during** the reveal. Reveal time is also wrong: 8 steps for 6 letters.

Keep three failure modes apart (they look alike on screen):
| Mode | When visible | Cause | Detected by | Fix owner |
|---|---|---|---|---|
| (i) reveal frame mid-cluster | only while revealing | code slices by code unit | script exit 1 + frame test | code (eh-runtime / this skill) |
| (ii) glyph coverage or mark placement | **at rest**, NFC or NFD | font: missing Vietnamese glyphs or mark anchoring. This is the P-004 "sô´" report: an old Lora/EB Garamond on the dev machine, seen at rest (`docs/proposals/P-004.md:27`) | CDP platform fonts + NFC/NFD matched captures (SKILL step 3) | Core (P-004 §Fonts) |
| (iii) wrong content | at rest, every font | spacing accent (`s ô U+00B4`) or same-class marks in the wrong order | script exit 3 | content owner / import normalization PROPOSAL |

## 3. Improved version (what the repository already does · FACT)
`startReveal` segments once with `Intl.Segmenter(locale, { granularity: 'grapheme' })` and stores `graphemeEnds`; `sampleReveal` only slices at those ends (`src/app/readingTiming.ts:63-104`), locale `'vi'` (`src/app/readingController.ts:227,275`). No segmenter → whole line at once (`:72-75`). The full line is laid out invisibly in a measure span so the box never jumps (`src/ui/ReadingLine.tsx:51-53`).

Observable difference: frame 5 shows `nguyệ` complete; no frame ever ends with U+0065 or a bare mark.

Test (PROPOSAL, add to `src/app/readingTiming.test.ts`; Core decides):
```ts
it('never ends an NFD reveal frame mid-cluster', () => {
  const nfd = 'nguyện tưởng'.normalize('NFD')
  const line = startReveal(nfd, 0, { locale: 'vi' })
  const seg = new Intl.Segmenter('vi', { granularity: 'grapheme' })
  const ends = new Set([0, ...Array.from(seg.segment(nfd), (s) => s.index + s.segment.length)])
  for (let t = 0; t <= revealCompletesAt(line); t += 5) expect(ends.has(sampleReveal(line, t).text.length)).toBe(true)
})
```
Expected: passes on today's code; fails if anyone reintroduces code-unit slicing. The existing test (`readingTiming.test.ts:16-25`) covers `a\u0306\u0301` and an emoji but no full Vietnamese word in NFD.

## 4. One accessible utterance
FACT: the visible line is `aria-hidden` (`ReadingLine.tsx:51`), so the reveal frames are never read. One polite, atomic region speaks `name. text` once per line key (`GameShell.tsx:404-406`). That matches MDN guidance to keep the region in initial markup (R08-S08): the wrapper `div` is always rendered; only the keyed `span` changes.

Rejected alternative: `aria-live` on the revealing `<p>`; screen readers would receive 40 updates a second or a truncated prefix. Improved: as shipped. Test tiers:
- T1: axe passes (already, `tests/e2e/reading.spec.ts:91`). Proves no rule violation, not the speech.
- T2: Playwright `expect(page.locator('[aria-live="polite"][aria-atomic="true"]')).toHaveText(/^Nhân vật \d+\. /)` and `ariaSnapshot()` of the dialogue section shows no line text. Proves the tree, not the speech.
- T3: NVDA + Firefox and VoiceOver + Safari, 3 lines with Advance: count announcements per line. **NOT RUN** by R08.

## 5. Second failure scenario · narrator line (latent, FACT + PROPOSAL)
`GameShell.tsx:405` calls `speakerName(vm.speaker)` without `isNarrator` (`speakerName.ts:8`). For speaker `''` the region says ". Text…"; for `NAR` it says "NAR. Text…" while the screen correctly hides the plate (`ReadingLine.tsx:44`). The mock graph has only `SPK_0..SPK_3` (OBSERVATION, seed 42017 mock, 2026-12-18), so no test catches it. PROPOSAL: build the utterance as `isNarrator(s) ? text : name + '. ' + text`, plus a unit test with `''`, `NAR`, `SPK_0`.

## 6. Long name at 360×800 (UNKNOWN until measured)
The plate allows `max-inline-size: min(36rem, 100%)` and `.name { overflow-wrap: anywhere }` (`src/ui/reading.module.css:48,66`). The rail label becomes `Hồ sơ <name>` (`CharacterRail.tsx:34`). Measure, do not guess:
1. Viewport 360×800, mock seed 42017, inject the synthetic long name through the cast parameter of `speakerName` in a local test build only.
2. Record: plate line count, whether a word breaks mid-syllable (`overflow-wrap:anywhere` allows that; CSS never splits inside a grapheme), the band anchor (`--hud-anchor`), and whether the focused `Tiếp` button or any HUD control is entirely hidden (WCAG 2.4.11).
3. Repeat at 320×256 equivalents (1280 px at 400%) and at 200% text zoom.
Proposed budget (calibrate on real cast names once Core approves them): name plate ≤ 2 lines at 360 px; break at spaces before anywhere. `overflow-wrap: break-word` would keep syllables whole and still avoid overflow; INTERPRETATION that it reads better for Vietnamese, to be checked with a native reader.

## 7. When to avoid the technique
Do **not** NFC-normalize graph text at runtime to "fix" NFD input: the mock hash (`2f6126…d7981`) and any content hash would change for the same story, and segmentation already makes both forms reveal correctly. Normalize at authoring/import time only, as a content-pipeline PROPOSAL, and note its limit: NFC does **not** repair `o\u0301\u0302` (both marks ccc 230, order kept), so the import step must also reject exit-3 content, not just normalize it. Also skip the typewriter entirely when reduced motion or Instant is on; that is already the behavior (`readingTiming.ts:75`).

## 8. Contradictory evidence
Case: axe (T1) and the tree (T2) are clean, but a tester reports Auto toggles are spoken twice ("Tự động, bật, nút bật tắt… Tự động · Bật"). Sources disagree in kind, not rank: axe cannot hear; R08-S09 shows real pairs do duplicate. Apply the shared rule: keep both visible, label the report OBSERVATION with AT/browser/version, do not mark the row PASS, prefer the reversible option (e.g. omit the caption text from the live region while focus is on the toggle that already exposes `aria-pressed`) as a PROPOSAL, and ask Core only if the change alters the visible caption (art direction, eh-vn-ui).
