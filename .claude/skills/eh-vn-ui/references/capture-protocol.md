# Visual regression protocol · matched captures (shared artifact #5)

Owner: eh-vn-ui (R07). Consumers: eh-a11y-i18n (R08) for focus, names and zoom rows; eh-verification (R15) for the release gate. Status: PROPOSAL. No `toHaveScreenshot` baseline exists in `tests/e2e/` today (FACT, grep on 2026-12-18); existing specs only write screenshots to `info.outputPath` (`tests/e2e/title-screen.spec.ts:222`) and assert geometry.

## 1. What "matched" means
A capture set is one control (or surface) in four phases, all taken under identical conditions:

| Phase | How to reach it | What it proves |
|---|---|---|
| `rest` | page settled, pointer parked off-screen (`page.mouse.move(-1,-1)`, per R07-S11 "Hover effects") | hierarchy without interaction: one primary CTA, no caption, no focus ring |
| `hover-focus` | `locator.focus()` for keyboard; `locator.hover()` for pointer (desktop only). Two captures if both differ | focus ring visible and not entirely hidden (2.4.11); hover does not reveal anything focus cannot |
| `pressed` | `page.mouse.down()` over the control, capture, then `up()`; for keyboard toggles capture right after `Space` | active feedback exists and does not shift layout |
| `after` | after the command settles: caption visible (≤ 1.5 s), `aria-pressed`/`aria-expanded` changed, dialog open, or nothing happened for a disabled control | the press produced exactly one visible result |

Conditions recorded for every capture (manifest keys): `viewport` (w×h), `device` (Playwright project: `desktop` = Desktop Chrome, `mobile` = iPhone 13), `browser`, `seed` (42017), `graphHash`, `buildId` (`VITE_BUILD_ID` or `dev`, `src/main.tsx:31`), `renderer` (cathedral `data-quality` tier and `data-pace`, `src/stage/cathedral/CathedralCanvas.tsx:71`), `reducedMotion` (both the emulated media and `main[data-reduced-motion]`), `uiScale`, `forcedColors`, `saveFixture` (empty / one valid / all invalid), `node` (`main[data-node-id]`). The checker script rejects any set where these differ between phases.

## 2. Required capture sets (minimum)
| ID | Surface | States |
|---|---|---|
| L1 | Lobby, no save | rest only + focus on primary |
| L2 | Lobby, one valid save | rest, focus primary, pressed primary, after (screen `dialogue`) |
| L3 | Lobby while saves load | rest (pending capsule, no CTA text) — use a delayed IndexedDB fixture |
| L4 | Lobby, all saves invalid | rest (Bắt đầu primary, recovery entry reachable) |
| U1 | Utility icon "Thư viện" (disabled) | rest, focus, pressed, after (caption with reason, no dialog) |
| Q1 | HUD Tự động | rest, focus, pressed, after-on, after-off |
| Q2 | HUD Bỏ qua unread (disabled) | rest, focus, after (caption, `aria-pressed=false`) |
| Q3 | HUD Ẩn giao diện | rest, focus, after (only "Hiện giao diện" visible), restore after |
| Q4 | HUD Tải nhanh with dirty run | after = alertdialog open, focus on cancel (UNKNOWN until measured) |
| D1 | Dialogue line with nameplate, 1920×1080 | rest; HUD bottom ≤ body top |
| C1 | Choice q0 | rest (first option focused), pressed option I, after (next node) |
| M1 | System menu open over dialogue | rest, Tab through every item: no focus entirely hidden |
| G1 | Any glass pane with `forced-colors: active` and with `prefers-reduced-transparency` | rest |

Viewports: desktop 1920×1080 and 1440×900; mobile 390×844, 360×800, 844×390 (the sizes already used in `title-screen.spec.ts:188–191`).

## 3. Stabilising the frame (or the diff is noise)
- Use `reducedMotion: 'reduce'` for pixel baselines (petals, caption animation and cathedral motion stop; tokens set durations to 0 under the media query, `src/ui/theme/tokens.css:158–159`). Take a second, non-baselined capture with motion on for human review only.
- Wait for `document.fonts.ready` (as `title-screen.spec.ts` already does).
- Cathedral: baseline with `accessibility.staticBackground` or quality `off` so WebGL output never enters the pixel diff; review the rendered tier separately (eh-media).
- Baselines are per browser and platform (R07-S11: snapshots are named by browser/platform or project). The dev machine is Windows; CI images differ. Store baselines per project and never compare a Windows capture with a Linux one.
- Tolerance: Playwright default `threshold` is 0.2 and `maxDiffPixels` is unset (R07-S11). Proposed budget: `maxDiffPixels: 0` for DOM-only surfaces with the static background; calibrate by capturing the same build 10 times and taking the max observed diff, then add 0.

## 4. Behavioural assertions that travel with every capture
These are not pixels; they are the reason the capture exists.
1. `[data-cta="primary"]` count is 1; name is Tiếp tục iff a valid save fixture is loaded.
2. Every icon button: width/height ≥ 44 (project budget; WCAG 2.5.8 minimum is 24×24, R07-S07), empty text, `aria-label` present, no `[title]`.
3. Toggle: `aria-pressed` flips exactly once per press; `main[data-node-id]` unchanged.
4. Destructive: after pressing Tải nhanh / Tải bản lưu / Về màn hình đầu with a dirty run, `getByRole('alertdialog')` is visible and `document.activeElement` has name "Hủy" (APG recommends focusing the least destructive action, R07-S06). Status UNKNOWN: Astryx `AlertDialog` initial focus has not been measured.
5. On close, focus returns to the opener (R07-S06; `focusAfterConfirmationRef`, `GameShell.tsx:179–181`).
6. Focus not obscured: for each Tab stop, `elementFromPoint` at the control's centre or at one corner returns the control or a descendant (at least partially visible, R07-S08).

## 5. Recording
Write one JSON manifest per run (shape: `../assets/capture-manifest.example.json`) and run
`node .claude/skills/eh-vn-ui/scripts/check-capture-manifest.mjs <manifest.json>`.
Exit 0 = every set has all four phases (or a declared reason for a skipped phase) and identical conditions. Exit 1 lists the mismatches. Bug reports cite seed, graphHash, buildId, mask (screen + overlay), seq, input and browser (CLAUDE.md §11 rule).
