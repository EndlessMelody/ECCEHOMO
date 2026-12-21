# ECCEHOMO | Glass UI & Psyche: implementation report

Branch `feat/p-005-living-cathedral`, on top of `7169d9c`. Nothing here is committed: Core reviews the working tree.
Player-facing copy is Vietnamese. This report is in English.

## Inputs that were not available

| Input | Result |
|---|---|
| `ECCEHOMO-Glass-Codex-Master-Prompt.md` | Not found in the repo, `D:\ECCEHOMO`, Downloads, Desktop or Documents. Worked from the brief as relayed by the starting session. |
| Reference images `01-lobby.webp` … `05-glass-settings.jpg` | Not found anywhere searched. **BLOCKED**: nothing could be inspected. |
| `prior/ECCEHOMO-Glass.patch` | Not found. Nothing to `git apply --check`; nothing was ported. |

## Reference research (official sources only)

Two read-only research agents ran in parallel. Neither found direct evidence of in-game UI, so **nothing in this
implementation is credited to either game**. In particular, there is **no evidence** that either game shows a caption when an
icon is clicked. The click caption here is our own design.

| Source | URL | Edition | What was visible | Adaptation |
|---|---|---|---|---|
| Key manual, Summer Pockets REFLECTION BLUE | https://key.visualarts.gr.jp/summer_rb/manual/index.html | n/a | HTTP 404 (`/summer_rb/manual/` is 403). Nothing visible. | None |
| Key official site, Summer Pockets RB | https://key.visualarts.gr.jp/summer_rb/ , `spec.html`, `gallery.html` | Japanese PC DVD-ROM (Win 10/8.1) | Specs (1920×1080, mouse and keyboard), event CGs, key visuals. No game UI shown. | None |
| Key Steam patch page | https://va-trialdist.azureedge.net/key/summer_rb/index.html | Steam global release (app 3418570) | Confirms that 3418570 is the RB Steam edition, plus the "Original CG" patches. No UI. | None |
| Steam app 3418570 | https://store.steampowered.com/app/3418570/ | — | Connection refused from this machine: store.steampowered.com resolves to localhost (hosts file or firewall). Screenshots were not seen. | **NOT RUN** |
| Steam app 1518770 (Re:LieF) | https://store.steampowered.com/app/1518770/ | Per RASK's site: the Chinese "Re:LanguagE" edition (2021-02-26) | Same block: not reachable. | **NOT RUN** |
| RASK official, Re:LieF | http://rask-soft.com/product/first/ (product, gallery, movie, patch pages) | Original JP PC DVD-ROM, 2016-10-28 | CGs without UI. The patch notes name "ExtrA" and "SysteM" screens and a savedata folder. No layouts. | None |

No assets, text or layouts from either game were used. The icons are drawn for this project.

## Requirement status

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Lobby: left title and right rose window kept | PASS | Captures at all six sizes |
| 1 | Exactly one primary capsule (Tiếp tục with a valid save, else Bắt đầu), chosen from validated save data | PASS | `glass-ui.spec` "Lobby shows one primary capsule". `continueSlot` is the newest *valid* save from persistence. |
| 1 | No flash of the wrong CTA | PASS | Blank pending capsule while saves load or a return-to-title save is pending. A MutationObserver test never sees `start` before `continue`. |
| 1 | Secondary band (Bắt đầu / Tải trò chơi), engraved divider, icon-only utilities, Thoát only when the runtime can exit (`canExit=false` in a browser) | PASS | e2e plus captures |
| 1 | At least two non-colour cues | PASS | Size (56–68 px capsule vs 44 px words), shape (rimmed capsule vs bare text vs icons), order, and a gold diamond marker |
| 1 | No fabricated version or Kickstarter claims | PASS | "Bản demo · Kickstarter" removed; the stale "· Phase III" removed from Thông tin |
| 2 | Shared glass variables (tint, rim, highlight, shadow, radii, focus) | PASS | `src/ui/theme/tokens.css`, `src/ui/kit/glass.module.css` |
| 2 | No full-screen blur | PASS | e2e: no element over 50% of the viewport has a backdrop-filter |
| 2 | Reduced transparency, high contrast (OS and in-game), forced colours, no backdrop-filter | PASS (code) / NOT RUN (visual) | Fallbacks are in place. The in-game switch bug found in review is fixed. Only `forced-colors` is exercised by existing e2e; the other modes were not captured. |
| 2 | Contrast ≥ 4.5:1 text, ≥ 3:1 controls | PASS (computed) | Worst case over the rose window `#f3bed1`: ivory on tint 6.9:1; quiet icons 5.4:1; body text 5.1:1; nameplate 5.1:1; pressed gold icon 4.7:1. The player's box-opacity slider can go lower by choice. |
| 3 | Icon-only quick menu above the dialogue, upper right; groups Đọc / Tiến độ / Hiển thị; overflow to the system menu | PASS | e2e checks group count, order and position above the body |
| 3 | Original 24-unit SVG icons, ≥ 44×44 px, Vietnamese names, no hover text or `title` | PASS | `src/ui/kit/Icons.tsx`; e2e checks sizes, empty text and no `[title]` |
| 3 | One glass caption for ~1.5 s ("Tự động · Bật") | PASS | Sequence A: visible at 430 ms and 1039 ms, gone by 1872 ms |
| 3 | Progress-losing actions confirm | PASS | Tải nhanh uses the existing confirmation; Lưu nhanh keeps the overwrite confirmation |
| 3 | Disabled actions: `aria-disabled` with an explanation, never dispatch | PASS | e2e: Bỏ qua and Tải nhanh show the reason and nothing happens |
| 3 | Clicking an icon never advances | PASS | e2e: clicks, Enter and Space on icons leave `data-node-id` unchanged. A touch on the faded tray only reveals it. |
| 3 | Compact / expanded / minimal; narrow screens move extras to overflow | PASS | e2e on mobile: Lưu nhanh, Tải nhanh and Cài đặt are in the system menu |
| 4 | Layered dialogue shared by gameplay and the Settings preview: amethyst body, rose nameplate, gold stem (none for narration), lower-left rail, inset diamond | PASS | e2e geometry test plus captures. Narration hides the plate and stem in code; the mock graph has no narrator line, so it was not seen on screen. |
| 4 | Text 32–38 px at 1920×1080, 2–3 lines | PASS | 36 px measured; e2e asserts 32–38 px and ≤ 3 lines |
| 4 | Mobile rail collapses to profile and bag icons | PASS | Captures at 390, 360 and 844 wide |
| 5 | Three stats (Đức tin/Fides, Ý chí/Voluntas, Ký ức/Memoria) | PASS | Psyche panel, unit tests |
| 5 | Brass key: q0 take/leave, q1 chapel opens and unlocks a memory, prayer keeps the key | PASS | `src/app/psyche.test.ts` |
| 5 | Deterministic from accepted decisions; mapping isolated; verified node ids only | PASS | `src/content/psyche.ts`. `checkPsycheRules` drops unknown ids, and a test fails if any are dropped. |
| 5 | No save-schema change, graph hash unchanged | PASS | `SaveV1` untouched; SHA-256 `2f612627…d7981` |
| 5 | Save → use key → restore gives exactly one key | PASS | Unit test, e2e, and sequence B (× 1 → × 0 → × 1) |
| 5 | Inspecting pauses Auto, Skip and reveal via the overlay mechanism | PASS | New `'psyche'` overlay; e2e: Auto holds for 6 s while open, then resumes |
| 6 | Six categories, live preview, persistent tab, grouped sections, secondary resets | PASS | e2e "Settings remembers its tab"; captures |
| 7 | Profile before and after at the same tier and viewport | PASS | Table below |
| 7 | ~24 redraws/s after 12 s idle, wake on input, render on demand behind overlays | PASS | 24.0 idle, 60.1 after wake, 0 with Cài đặt open; `pacer.test.ts`; e2e `data-pace` |
| 7 | Never reset the animation clock; no second canvas | PASS | `frameloop` stays `demand`, because r3f resets its clock when it changes. GSAP runs on a monotonic clock. One `<Canvas>`. |
| — | Reference images and prior patch inspected | BLOCKED | Files not present |
| — | Steam store pages researched | BLOCKED | store.steampowered.com refused connections from this machine |

## Performance (lobby, same tier and viewport before and after)

Environment: Windows 11, headless Chromium (Playwright 1.66) on ANGLE/D3D11, AMD Radeon RX 6600M, Medium tier, 1366×768,
dev server (`npm run dev`). The intro was skipped. "Redraws" counts main-scene renders (`scene.onBeforeRender`), never FPS.
Main-thread time comes from CDP `Performance.getMetrics` (TaskDuration / ScriptDuration).

| State | Before: redraws/s | Before: task ms/s | After: redraws/s | After: task ms/s |
|---|---|---|---|---|
| Active (pointer moving) | 60 | 128 | 60.1 | 125 |
| Idle, > 12 s without input | 60 | 117 | **24.0** | **78** |
| After wake (input) | 59.8 | 117 | 60.1 | 120 |
| Cài đặt open over the lobby | 60 | 136 | **0** | **70** |

With software WebGL (SwiftShader) the same scene is CPU-bound at 1.3–2.3 redraws/s before the change. That says nothing about
devices and was not used for comparison.

## Tests

- `npm run verify`: pass. 136 vitest tests (122 before plus 14 new), oxlint clean, server typecheck, build. Graph hash unchanged.
- `npm run e2e` (final full run): 99 passed, 10 skipped, 1 failed. The failure was `first-choice.spec` "choosing a at q0…" on
  mobile, which timed out waiting for Tiếp to be stable under full-suite load. It passed 20/20 when repeated alone.
- The environment projects did not run in that pass because they depend on the failed project. Run directly: 8 passed, 2
  failed.
  - My new pacing test failed on WebKit, where an emulated mouse move is not a wake input. I changed the test to wake with a key;
    it passes 2/2.
  - The known flaky "Cài đặt switches the cathedral…" then passed 5/5 on repeat.
  - The full suite was not re-run after that test-only edit.
- New: `tests/e2e/glass-ui.spec.ts` (7 tests), a pacing test in `environment.spec.ts`, `src/app/psyche.test.ts`,
  `src/stage/cathedral/pacer.test.ts`.

## Independent review

A read-only reviewer reported 8 findings. Fixed:
- the in-game high-contrast switch did not make the glass opaque;
- the wrong CTA could show while a return-to-title save was pending;
- the HUD anchor was measured mid-animation;
- a stale HUD anchor carried over onto choice screens;
- a faded HUD acted on taps;
- the r3f frame queue delayed the idle drop;
- the startup benchmark could misfire after an overlay.

Not changed: a disabled icon's reason is announced on focus and again in the caption on click (minor).

## Preview

```
npm run dev
```
Then open http://127.0.0.1:5173. For the built app: `npm run build` then `npm run preview -- --host 127.0.0.1 --port 4173`.
