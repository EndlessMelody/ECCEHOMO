# Review rubric · eh-a11y-i18n

Apply to any change or evidence sheet that touches dialogue text, announcements, focus, layout at small widths, contrast, motion or fonts. Every item is PASS / FAIL / N/A with a locator. Any FAIL in section A or B blocks.

## A. Text and reveal
| # | Check | Pass when | Fail when |
|---|---|---|---|
| A1 | Reveal unit | slices only at `graphemeEnds` (`readingTiming.ts`) | any `.slice(0, n)` with `n` from time × speed on raw text; `Array.from(text)` stepping |
| A2 | NFD sample | `grapheme-check.mjs --form=NFD nguyện` exit 1 is documented and the app frame test passes | NFD not tested |
| A3 | No-segmenter path | whole line at once | partial or empty line |
| A4 | Normalization | content is not normalized at runtime; any normalization is at authoring/import and proposed | runtime `.normalize()` on graph text |
| A5 | Language | `lang="vi"` on `<html>`; foreign words carry their own `lang` (e.g. `lang="la"`) | foreign phrase without `lang` |
| A7 | Content before font | `grapheme-check.mjs` exit 3 (spacing diacritic, mark left after NFC) is ruled out before any font diagnosis; verdict worded "no code-unit split", never "PASS" | "sô´" routed to fonts while the text holds U+00B4 |
| A6 | Fonts | no new font family/asset without ACCEPTed P-004 decision; coverage measured per node | "looks fine" without browser/OS/font version |

## B. Announcements
| # | Check | Pass when | Fail when |
|---|---|---|---|
| B1 | One utterance | visible line `aria-hidden`; exactly one region speaks the line | line text in two exposed places, or region on the revealing node |
| B2 | Region in initial markup | wrapper always rendered; only its child changes | region mounted with its content in the same task |
| B3 | Politeness | `polite`/`status` for lines, captions, save state | `assertive` without an imperative reason |
| B4 | Narration | utterance omits the name for narrator ids | ". text" or a raw id is spoken |
| B5 | Duplicate state | toggle state reported once, or the duplicate is recorded as OBSERVATION with AT/version | claimed "no duplicate" from axe only |

## C. Focus
| # | Check | Pass when | Fail when |
|---|---|---|---|
| C1 | Order table | built by pressing Tab/Shift+Tab, with viewport | inferred from JSX only |
| C2 | Restoration | opener, else primary control; tested per overlay | focus on `<body>` after close |
| C3 | Not obscured (2.4.11) | no focused control entirely hidden at 360×800 and 844×390 | any control fully under band, HUD or caption |
| C4 | Inert background | menu/overlay sets `inert` on the reading layer | Tab reaches controls behind a modal |

## D. Layout, contrast, motion, targets
| # | Check | Pass when | Fail when |
|---|---|---|---|
| D1 | Reflow 1.4.10 | 320 CSS px wide: no 2-D scroll, no lost content | horizontal scroll for text or controls |
| D2 | Resize 1.4.4 | 200% text: nothing clipped | clipped band or plate |
| D3 | Contrast 1.4.3 | ≥ 4.5:1 body text, ≥ 3:1 large, measured on the worst glass state and with `backdrop-filter` unsupported | measured on a flat colour only |
| D4 | Motion | system and in-game setting both stop reveal and decorative motion | either path ignored |
| D5 | Targets | ≥ 24×24 or spacing exception (2.5.8); 44 is budget | failing a target below 44 but above 24 as WCAG |

## E. Evidence honesty
| # | Check | Pass when | Fail when |
|---|---|---|---|
| E1 | Tier per row | T1/T2/T3 named | untiered PASS |
| E2 | Screen reader | T3 rows name AT, version, browser, OS, date, and attach log/recording | "VoiceOver OK" with no run |
| E3 | Conditions | viewport, seed 42017, build, setting state recorded | missing conditions |
| E4 | Labels | FACT/OBSERVATION/PROPOSAL/UNKNOWN on each claim; synthetic names marked not canon | a synthetic name presented as cast |
