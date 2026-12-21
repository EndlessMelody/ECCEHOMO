# UI state matrix · Lobby, dialogue and quick menu (Glass UI WIP)

Owner: eh-vn-ui (R07) · Consumers: eh-a11y-i18n (R08), eh-verification (R15) · Date: 2026-12-18 · Branch: `feat/p-005-living-cathedral` @ `7169d9c` + uncommitted Glass UI (WIP)
No captures were taken by this researcher (Playwright is out of scope for R07). Capture columns name the file a run must produce; results come from code and existing e2e assertions and are labelled accordingly.

## 0. Run conditions (to be filled by the capture run)
| Run | Viewport | Device | Browser | Seed | graphHash | buildId | Renderer | Reduced motion | UI scale | Forced colours | Save fixture |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A | 1440×900 | desktop | chromium | 42017 | 2f612627…d7981 | dev | off / on-demand | true | 100 | false | per row |
| B | 390×844 | mobile | webkit | 42017 | 2f612627…d7981 | dev | off / on-demand | true | 100 | false | per row |
| C | 1920×1080 | desktop | chromium | 42017 | 2f612627…d7981 | dev | off / on-demand | true | 100 | false | empty (dialogue rows) |

## 1. Visual hierarchy sheet (Lobby at rest)
| Rank | Element | Cues besides colour | Size (CSS, FACT from code) | Evidence |
|---|---|---|---|---|
| 0 | Rose-window art zone (right / top on portrait) | position; wordmark never covers it | layout split asserted at 1440, 390, 360, 844 | `title-screen.spec.ts:209–214` |
| 1 | Primary capsule Tiếp tục / Bắt đầu | largest control, rimmed capsule, first in order, gold diamond mark, description line (time · excerpt) | `min-block-size: clamp(56px, 6.2vh, 68px)` | `titleScreen.module.css:99–105`, `TitleScreen.tsx:66–74` |
| 2 | Secondary band (Bắt đầu when resuming · Tải trò chơi) | bare words, no rim, smaller type, dot separator | `min-block-size: 44px` | `titleScreen.module.css:144–152` |
| 3 | Engraved divider | ornament only, `aria-hidden` | — | `TitleScreen.tsx:82` |
| 4 | Utilities Thư viện · Cài đặt · Thông tin (· Thoát only if `canExit`) | icon-only, 44×44, smallest, last | 44×44 | `iconButton.module.css` `.button`; `glass-ui.spec.ts:21–25` |
Note (OBSERVATION from CSS): `.primary:hover` lifts 1 px and `:active` drops 1 px (`titleScreen.module.css:119–120`); reduced motion zeroes the transition, not the offset, so `pressed` captures differ by 1 px by design.

## 2. Interaction states table
Full table with file:line: `../references/interaction-map.md`. Summary of commands:
| Press | Command | Confirm |
|---|---|---|
| Tiếp tục | `CONTINUE` | no |
| Bắt đầu | `START` | no |
| Tải trò chơi | open Lưu/Tải (UI-local) | inside dialog |
| Tự động / Bỏ qua | `reading.toggleAuto` / `reading.toggleSkip` | no, state via `aria-pressed` |
| Lưu nhanh | `QUICK_SAVE` or `SAVE{quick, expectedRevision}` | overwrite, if setting on |
| Tải nhanh | `QUICK_LOAD` via `leaveProgress` | if setting on or dirty |
| Ẩn / Hiện giao diện | `reading.setHudHidden(true/false)` | no, state via control swap |
| Tải bản lưu | `LOAD{slot}` via `leaveProgress` | if dirty + `confirmLeave` |
| Về màn hình đầu | `RETURN_TITLE{epoch}` via `leaveProgress` | if dirty + `confirmLeave` |
| Choice I–IX / 1–9 | `CHOOSE{at, optionId}` | no |
| Thoát | **no handler** (`selectTitle`) | — (hidden in browser) |

## 3. State matrix
| ID | Surface / control | rest | hover-focus | pressed | after | Behavioural assertion | Result | Label |
|---|---|---|---|---|---|---|---|---|
| L1 | Lobby, no save | L1/rest | L1/focus-primary | skip: not needed | skip | one primary named Bắt đầu; secondary = [Tải trò chơi] | PASS (`glass-ui.spec.ts:15–20`) | FACT |
| L2 | Lobby, one valid save | L2/rest | L2/focus-primary | L2/pressed | L2/after-dialogue | primary Tiếp tục, described by time/excerpt; never `start` first | PASS (`glass-ui.spec.ts:36–54`) | FACT |
| L3 | Lobby, saves loading | L3/rest | skip: no button | skip | skip | pending capsule, `role=status` "Đang đọc dữ liệu lưu…", Tải trò chơi `aria-disabled` | code only (`TitleScreen.tsx:63–73,103`) | OBSERVATION (code) |
| L4 | Lobby, all saves invalid | L4/rest | L4/focus-load | — | L4/after-library | Bắt đầu primary; library opens at damaged slot | PASS (`title-screen.spec.ts:100–140`) | FACT |
| U1 | Thư viện (disabled) | U1/rest | U1/focus | U1/pressed | U1/after | caption "Thư viện · Bản này chưa có tư liệu trong thư viện."; no dialog | PASS (`glass-ui.spec.ts:33–34`) | FACT |
| Q1 | Tự động | Q1/rest | Q1/focus | Q1/pressed | Q1/after-on, after-off | `aria-pressed` flips; caption shows new state; node unchanged | PASS (`glass-ui.spec.ts:80–94`) | FACT |
| Q2 | Bỏ qua, unread line | Q2/rest | Q2/focus | Q2/pressed | Q2/after | reason in description and caption; `aria-pressed=false` | PASS (`glass-ui.spec.ts:95–99`) | FACT |
| Q3 | Ẩn giao diện | Q3/rest | Q3/focus | Q3/pressed | Q3/after-hidden, after-restored | only "Hiện giao diện" visible; focus moves to it and back | code (`GameShell.tsx:208–210`); not captured | OBSERVATION (code) |
| Q4 | Tải nhanh, dirty run | Q4/rest | Q4/focus | Q4/pressed | Q4/after-dialog | alertdialog visible, focus on "Hủy", returns to opener | open: initial focus not measured | UNKNOWN |
| Q5 | Name before action (DR-02) | — | caption on focus without acting | — | — | caption "Lưu nhanh" on focus; no "Đã lưu nhanh" status | not implemented | PROPOSAL |
| R1 | Character rail "Hồ sơ …" (name is PROTOTYPE) | R1/rest | R1/focus | R1/pressed | R1/after-panel | opens Psyche panel; overlay pauses Auto; focus returns to rail | not captured (`CharacterRail.tsx`) | OBSERVATION (code) |
| R2 | Rail "Hành trang" | R2/rest | R2/focus | R2/pressed | R2/after-panel | opens inventory tab; focus returns | not captured | OBSERVATION (code) |
| D1 | Dialogue, nameplate, 1920×1080 | D1/rest | — | — | — | text 32–38 px, ≤ 3 lines; HUD bottom ≤ body top; stem to plate | PASS (`glass-ui.spec.ts:122–146`) | FACT |
| C1 | Choice q0 | C1/rest | C1/focus-I | C1/pressed-I | C1/after | first option focused; digits choose; one CHOOSE | partly covered by `first-choice.spec.ts` | FACT/UNKNOWN (focus capture) |
| M1 | System menu over dialogue | M1/rest | Tab each item | — | — | no focused item entirely hidden (2.4.11); Esc closes | not measured | UNKNOWN |
| G1 | Glass pane, forced colours / reduced transparency | G1/rest | — | — | — | opaque Canvas surfaces, no backdrop-filter | forced-colors only exercised (`glass-ui-report.md:43`) | OBSERVATION |

## 4. Matched-capture checklist
See `../references/capture-protocol.md` §1–§5. Machine form: `capture-manifest.example.json` (sets L2 and Q1), validated by `scripts/check-capture-manifest.mjs` → `OK 2 sets`.

## 5. Open items for Core
| # | Question | Options | Reversible? |
|---|---|---|---|
| 1 | Show an icon's name on focus/hover without running it? (DR-02) | yes / opt-in setting "Hiện tên nút" / no | yes |
| 2 | Adopt APG toolbar (one Tab stop) for the HUD? (DR-03) | now with `ownsKeys` change / later | yes |
| 3 | Wire Thoát before any wrapper sets `canExit`? | handler + confirm / keep hidden | yes |
| 4 | Reconcile §8 "S bật Skip Read" with default binding `S = settings` | edit doc / change binding | yes |
