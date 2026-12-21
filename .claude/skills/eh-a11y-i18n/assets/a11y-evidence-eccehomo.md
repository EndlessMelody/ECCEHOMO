# Accessibility and Vietnamese text evidence sheet · ECCEHOMO (filled example)

Owner: eh-a11y-i18n (R08) · Consumes: [eh-vn-ui UI state matrix](../../eh-vn-ui/assets/ui-state-matrix.eccehomo.md) rows L2, Q1, Q3, Q4, M1, C1 · Consumers: eh-verification (R15), Core
Date: 2026-12-18 · Branch: `feat/p-005-living-cathedral` @ `7169d9c` + uncommitted Glass UI (WIP) · buildId: not built (R08 does not run builds) · Seed: 42017 · graphHash: `2f612627…d7981` (project-facts)
Settings state: defaults (`src/contracts/settings.ts:115`): typewriter, speed 40, reducedMotion off, highContrast off, uiScale 100.

Tiers: T1 axe · T2 accessibility tree · T3 real screen reader. **No T3 run was performed by R08; every T3 cell is NOT RUN.** No app was launched by R08 (brief forbids Playwright); rows marked "code" are read from source and must be re-measured.

## 1. Grapheme samples (OBSERVATION · Node v24.22.3, 2026-12-18)
| Sample | Form | UTF-16 len (NFC/NFD) | Graphemes | Splitting steps | Exit | App frame test |
|---|---|---|---|---|---|---|
| nguyện | NFC | 6 (6/8) | 6 | none | 0 | existing logic slices at grapheme ends (`readingTiming.ts:103`); NFD test PROPOSED |
| nguyện | NFD | 8 (6/8) | 6 | k=5 `nguye`, k=6 `nguyẹ` | 1 | as above |
| tưởng | NFC | 5 (5/8) | 5 | none | 0 | — |
| tưởng | NFD | 8 (5/8) | 5 | k=2, 4, 5 | 1 | — |
| `a\u0306\u0301\u0323` | raw | 4 (2/4) | 1 | k=1, 2, 3 | 3 (content: mark left after NFC) | reveal side covered by `readingTiming.test.ts:17` (`a\u0306\u0301`) |
| `s\u00f4\u00b4` ("sô´" as text) | NFC | 3 | 3 | none | 3 (content: spacing acute) | not a reveal or font fault |
| `so\u0301\u0302` | raw | 4 (2/4) | 2 | k=2, 3 | 3 (content: same-class order) | — |
| Nguyễn Thị Phương Thảo Hoàng Ngọc Trường (synthetic, **not canon**) | NFC | 40 (40/…) | 40 | none | 0 | — |

## 2. Focus order · dialogue screen, 360×800 (OBSERVATION from code; Tab run pending)
Initial focus: `Tiếp` (`GameShell.tsx:172-191`, `primaryRef`). DOM order: reading layer (`inert` while menu/overlay, `GameShell.tsx:407`) then HUD `nav` "Điều khiển đọc".

| # | Control (accessible name) | Role / state | Visible when focused? | Matrix row | Tier | Result |
|---|---|---|---|---|---|---|
| 1 | Hồ sơ Eliora (**PROTOTYPE** name from `src/content/psyche.ts`) | button | UNKNOWN | — | code | pending |
| 2 | Hành trang · n vật phẩm / Hành trang | button | UNKNOWN | — | code | pending |
| 3 | Tiếp | button, initial focus | UNKNOWN (band bottom-right) | — | code | pending |
| 4 | Nhật ký | button | UNKNOWN | — | code | pending |
| 5 | Tự động | button, `aria-pressed` | UNKNOWN | Q1 | T2 via R07 (`glass-ui.spec.ts:80-94`) | PASS (state flips) |
| 6 | Bỏ qua | button, `aria-pressed`, `aria-disabled` + reason on unread | UNKNOWN | Q2 | T2 via R07 | PASS |
| 7 | Ẩn giao diện | button | UNKNOWN | Q3 | code | pending |
| 8 | Menu | button, `aria-expanded`, `aria-controls` when open | UNKNOWN | M1 | — | UNKNOWN |

Compact HUD hides `extra` items (Lưu nhanh, Tải nhanh, Cài đặt) at rest (`ReadingHud.tsx:128`), so they are absent from this order until expanded. Question for eh-vn-ui: is it intended that keyboard users reach Cài đặt only through Menu in compact mode? (INTERPRETATION: acceptable if Menu lists it.)

Focus order judgment (2.4.3): character rail → line action → reading controls follows the visual reading of the band then the HUD. Acceptable; INTERPRETATION.

Restoration after close (DR-a11y-03):
| Overlay | Opened from | Closed by | Expected | Actual | Tier | Result |
|---|---|---|---|---|---|---|
| Nhật ký panel | Nhật ký | Esc | Nhật ký button | code `GameShell.tsx:194-201` | code | pending |
| Hồ sơ panel | rail Hồ sơ | Esc | rail button | same path | code | pending |
| Tải nhanh confirm (360×800) | **System menu item** "Tải nhanh" (HUD hides Progress items at this size, `ReadingHud.tsx:128`; `selectMenu` → `quickLoad(opener)`, `GameShell.tsx:330-338`) | Hủy | the menu item (menu stays open behind the dialog) | `:179-183` | code | UNKNOWN (retest as R07 Q4 at mobile size) |
| Tải nhanh confirm (desktop, expanded HUD) | HUD Tải nhanh | Hủy | HUD button | `:179-183` | code | UNKNOWN (R07 Q4) |
| System menu | Menu | Esc | Menu button | `:203-206` | code | UNKNOWN (R07 M1) |
| Hide HUD | Ẩn giao diện | Hiện giao diện | toggled counterpart | `:208-212` | code | pending (R07 Q3) |
| Load replaces screen | Library slot | Load | new screen's `Tiếp` | `:185-191` | code | pending |

## 3. Announcements
| Event | Expected (once) | T2 | T3 NVDA + Firefox | T3 VoiceOver + Safari | Duplicate? |
|---|---|---|---|---|---|
| Line enters | `Nhân vật 2. <mock text>` | code: one polite atomic region, line `aria-hidden` (`GameShell.tsx:404-406`, `ReadingLine.tsx:51`) | NOT RUN | NOT RUN | not expected |
| Narration line | `<text>` | code: would speak `NAR. <text>` or `. <text>` (`GameShell.tsx:405`) | NOT RUN | NOT RUN | n/a · **FAIL (latent)** |
| Tự động on | "Tự động, bật" (pressed state) | caption `role=status aria-live=polite` also says "Tự động · Bật" (`IconButton.tsx:11`) | NOT RUN | NOT RUN | **possible** (R08-S09 shows pair-specific duplicates) |
| Click disabled Bỏ qua | reason once | reason in `aria-describedby` on focus (`IconButton.tsx:43`) **and** caption `role=status` on click (`:46`) | NOT RUN | NOT RUN | **yes, OBSERVATION (code)**, also `docs/glass-ui-report.md:109` |
| Focus caption (R07 DR-02, PROPOSAL) | nothing extra | must be `aria-hidden`, outside `role=status` (agreed with R07) | NOT RUN | NOT RUN | would add a 2nd utterance per focus otherwise |
| Quick save | save status once | `role=status` "Trạng thái lưu" (`GameShell.tsx:251`) | NOT RUN | NOT RUN | check vs caption |

## 4. Layout, contrast, motion, targets
| Check | Condition | Measure | Tier | Result | Label |
|---|---|---|---|---|---|
| Reflow | 320 CSS px | — | none | no e2e at 320 (grep) | UNKNOWN |
| axe at 360×800 | reading screen | violations `[]` | T1 (`reading.spec.ts:67-91`) | PASS per spec assertion | FACT (test exists; not rerun by R08) |
| Long name at 360×800 | synthetic name | plate lines | none | not measured | UNKNOWN |
| Contrast | glass body, no blur fallback `--glass-alpha:90%` (`tokens.css:121-123`) | — | none | not measured | UNKNOWN |
| Reduced motion | system + in-game merge (`GameShell.tsx:370`, `readingController.ts:46`) | reveal instant (`readingTiming.ts:75`) | code + unit test `readingTiming.test.ts:27-35` | PASS (logic) | FACT |
| Targets | IconButton 44×44 (`iconButton.module.css:6-9`); advance 44×44 (`reading.module.css:145-146`) | ≥ 24 floor | code | PASS (declared size; render not measured) | OBSERVATION (code) |
| Language | `<html lang="vi">` (`index.html:2`), Latin stat `lang="la"` (`PsychePanel.tsx:48`) | — | code | PASS | FACT |

## 5. Findings → decision records
| ID | Finding | Label | DR | Owner | Status |
|---|---|---|---|---|---|
| F1 | Narrator utterance speaks raw id or leading ". " | FACT (code path), latent | DR-a11y-02 | eh-a11y-i18n → Core | PROPOSAL |
| F2 | No NFD Vietnamese frame test | FACT | DR-a11y-01 | eh-runtime / eh-verification | PROPOSAL |
| F3 | Possible duplicate toggle announcement | UNKNOWN until T3 | DR-a11y-02 | eh-vn-ui + eh-a11y-i18n | needs T3 |
| F4 | No 320 px reflow or 200% text test | FACT (absence) | — | eh-verification | PROPOSAL |
| F5 | WebKit Vietnamese glyph coverage | UNKNOWN (`P-004.md:56`) | DR-a11y-05 | Core (P-004) | pending |
