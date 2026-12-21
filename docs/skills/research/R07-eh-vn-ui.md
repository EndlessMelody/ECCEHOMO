---
type: research-return
tags: [eccehomo, skills, research, R07]
---

# R07 · eh-vn-ui · Visual novel UI and interaction

## Scope
The Lobby/Title hierarchy, the dialogue box and nameplate, the choice list, the icon-only quick menu and how its names are disclosed, glass surfaces, the system menu, Save/Load and confirm dialogs. It produces shared artifact #5: the UI state matrix plus the visual regression protocol (matched captures). It also delivers a visual hierarchy sheet, an interaction states table and a matched-capture checklist.

## Non-goals
Palette, typography, ornaments and glass token values (the approved art direction, P-004/P-005, Core-gated). Diacritics, screen-reader wording, zoom/reflow and contrast math (R08). Save transactions (eh-persistence). Auto/Skip timing (eh-runtime). WebGL cost (eh-performance / eh-media). Running Playwright or `npm run verify`, which this brief forbids.

## Existing overlaps
- eh-a11y-i18n (R08): focus order, names, target size. R07 owns the *visual* state and the capture protocol. R08 owns the assistive-technology evidence. Both descriptions exclude each other by name.
- eh-verification (R15): consumes `capture-protocol.md` and the manifest checker. R15 owns the evidence manifest in general.
- eh-runtime: what Auto/Skip do. R07 checks only that their state is visible.
- eh-persistence: whether a save is valid. R07 checks only that the Lobby uses that answer.
- Installed plugin skills: `design:design-critique`, `design-skills:interaction-design`, `design:accessibility-review`, `design-skills:accessibility-audit`. They are generic. eh-vn-ui adds ECCEHOMO anchors, command mapping and the capture manifest.

## Checked files and symbols (working tree `feat/p-005-living-cathedral` @ `7169d9c` + WIP, 2026-12-18)
- `src/ui/TitleScreen.tsx`: `TitleScreen`, `TitleAction`, primary/pending :62–75, secondary :76–81, utilities :83–90, `SecondaryLoad` :99–107 (WIP)
- `src/ui/titleScreen.module.css:99–122,144–161`: capsule 56–68 px, secondary 44 px, 1 px hover/active offset
- `src/ui/GameShell.tsx`: `changeHud` :96, `choose` :237, `leaveProgress` :256, `quickSave` :272, `quickLoad` :290, menu groups :309–328, `selectMenu` :330, `selectTitle` :362 (no `'exit'` branch), data attributes :383–389, Title props :409–411, LOAD wiring :440, `Confirm` :444
- `src/ui/ReadingHud.tsx`: items :107–126, groups :61, narrow query :37, nav :134
- `src/ui/kit/IconButton.tsx` (`IconButton`, `Caption`), `kit/caption.ts:4` `CAPTION_MS`, `kit/iconButton.module.css` (pressed/disabled cues, forced-colors), `kit/glass.module.css`, `kit/SaveOverlays.tsx` (`Confirm` = Astryx `AlertDialog`, cancel "Hủy")
- `src/ui/ReadingChoice.tsx`, `src/ui/ReadingPanels.tsx`, `src/ui/SystemMenu.tsx` (non-modal nav, first item focused), `src/ui/SaveLoadDialog.tsx` `changeSlot` :84–94
- `src/ui/input/bindings.ts:41–45` `ownsKeys`; `src/contracts/settings.ts:13,90–99` `KeyChord`, `defaultBindings`
- `src/app/persistence.ts:293–294,318–326,384`; `src/storage/selectors.ts:59–64` `pickContinue`
- `src/ui/theme/tokens.css:117,158–159`; `tests/e2e/glass-ui.spec.ts`; `tests/e2e/title-screen.spec.ts:186–225`; `playwright.config.ts`
- `docs/glass-ui-report.md` and `design-preview/REPORT.md` (read-only); `docs/system-design.md` §8
- FACT: no `toHaveScreenshot` call exists in `tests/e2e/` (grep).

## Sources
| ID | Source | Status |
|---|---|---|
| R07-S01 | Naninovel GUI guide v1.22 | checked |
| R07-S02 | Key, Summer Pockets RB manual | **failed** (404, /manual/ 403) |
| R07-S03 | Ren'Py 8.6.3 Special Screen Names | checked (replacement VN reference) |
| R07-S04 | Ren'Py 8.6.3 GUI Customization Guide | checked |
| R07-S05 | WAI-ARIA APG Toolbar | checked |
| R07-S06 | WAI-ARIA APG Dialog (Modal) | checked |
| R07-S07 | Understanding WCAG 2.2 SC 2.5.8 | checked |
| R07-S08 | Understanding WCAG 2.2 SC 2.4.11 | checked |
| R07-S09 | Harley, NN/g "Icon Usability" (2014) | checked (counterposition) |
| R07-S10 | Understanding WCAG 2.2 SC 1.4.13 | checked |
| R07-S11 | Playwright "Visual comparisons" | checked (current docs, not pinned to 1.66) |

Method note: S01–S03 were read with WebFetch. The WebFetch tool then hit a usage limit, so S04–S11 were downloaded with `curl` (HTTP 200) and read as stripped text. The full record is in `R07-sources.json`.

## Key findings (labelled)
1. FACT: Continue is gated by validity. `pickContinue` uses valid saves only, and the Lobby shows a pending capsule while saves load. e2e proves the wrong CTA never flashes.
2. FACT: every quick-menu press maps to one command (`references/interaction-map.md`). Auto and Skip expose `aria-pressed` plus three non-colour cues. Hiding the HUD shows its state by swapping in the "Hiện giao diện" control.
3. FACT: loads and return-to-title confirm only when `dirty && confirmLeave`. Quick load also confirms when `confirmQuickLoad` is on. Overwrites confirm when the slot is not empty.
4. FACT: `selectTitle` has no handler for `'exit'`. It is harmless today only because `canExit=false`.
5. RISK (INTERPRETATION): an icon's name appears only *after* activation. A sighted player learns "Lưu nhanh" by saving. → DR-02.
6. UNKNOWN: the initial focus of the Astryx AlertDialog (APG recommends the least destructive action). Also unknown: whether focus is obscured with the system menu open.
7. OBSERVATION from code: §8 says "S bật Skip Read", but the default binding is `S` = settings.

## Second plausible design (rejected)
Permanent visible text labels under every icon, as NN/g recommends (S09). This was rejected as the default because it conflicts with the Core-gated "one quiet control cluster" direction, and eight labels wrap at 360 px. It is kept as an opt-in setting proposal ("Hiện tên nút"). A second rejection: the APG toolbar with roving tabindex (S05) for now. Players can bind arrow keys to game actions, and `ownsKeys` does not treat `role=toolbar` as owning its keys, so an arrow press inside the toolbar could also advance the story (DR-03).

## One unsupported assumption
Captures taken with `reducedMotion: 'reduce'` and the cathedral off are representative of the motion-on UI apart from timing. Nothing yet shows that glass blur over a static background versus the live scene yields the same perceived contrast. R08 contrast numbers in `glass-ui-report.md` were computed, not captured.

## One hard edge case
A hover or focus caption (DR-02) must persist while focused (WCAG 1.4.13). The current caption expires after 1.5 s, and one caption slot is shared per cluster. Suppose a keyboard user focuses "Tự động" (caption is persistent) and then presses Space. The post-activation caption "Tự động · Bật" must replace the persistent one, expire after 1.5 s, and *not* fall back to the name while focus remains. Otherwise the HUD keeps a caption over the area above the dialogue during Auto. This is the example peers should review: `references/worked-example.md` plus capture Q1/Q5.

## What would change the recommendation
- A usability test showing players name our icons unaided would drop DR-02 to optional.
- Measurement showing Astryx AlertDialog focuses the destructive action would make the R7 rubric row a blocker and need a kit fix.
- Core accepting the toolbar together with an `ownsKeys` change would flip DR-03.
- A pinned GPU CI image would allow WebGL pixel baselines (DR-05).

## Unresolved decisions for Core
1. Should icons show their name on focus or hover without acting (DR-02)? Options: yes, an opt-in setting, or no.
2. APG toolbar for the HUD: now or later?
3. Wire Thoát (with a confirm) before any wrapper sets `canExit`.
4. Reconcile §8 "S = Skip" with the default binding `S` = settings.

## Confidence
- Repository facts (anchors, command map, Continue gating): **high**
- Disclosure risk and the DR-02 proposal: **med** (external evidence is from 2014 and general web use)
- Confirm policy versus other engines: **med** (two engines disagree)
- Capture protocol tolerance budget: **low** (proposed budget, needs calibration)
- Dialog initial focus, focus obscured: **low / UNKNOWN**

## Negative triggers (must NOT route to eh-vn-ui)
1. "Dấu tiếng Việt bị tách khi chạy chữ" → eh-a11y-i18n
2. "NVDA đọc lời thoại hai lần" → eh-a11y-i18n
3. "Two tabs overwrite the same save slot" → eh-persistence
4. "Auto keeps running after closing Cài đặt" → eh-runtime
5. "Giam draw call khi mo Cai dat" → eh-performance
6. "Change the gold accent to silver" → Core (art direction), not a skill
7. "Write a new choice for q1" → eh-story

## Positive triggers (must route to eh-vn-ui)
1. "Phân cấp Lobby: nút Tiếp tục phải nổi bật hơn Tải trò chơi"
2. "nut icon hien ten khi bam" (unaccented)
3. "Make Auto and Skip show whether they are on"
4. "Confirm before loading a save over unsaved progress"
5. "Chụp ảnh so khớp trạng thái rest, hover, pressed cho menu nhanh"
6. "Does every quick menu button map to exactly one command?"
7. "Hop thoai va bang ten nhan vat bi che boi menu nhanh" (unaccented)

## Files written
- `.claude/skills/eh-vn-ui/SKILL.md`
- `.claude/skills/eh-vn-ui/references/{rationale,sources,worked-example,review-rubric,interaction-map,capture-protocol}.md`
- `.claude/skills/eh-vn-ui/assets/ui-state-matrix.starter.md`, `ui-state-matrix.eccehomo.md`, `capture-manifest.example.json`
- `.claude/skills/eh-vn-ui/scripts/check-capture-manifest.mjs`, `check-capture-manifest.test.mjs`
- `docs/skills/research/R07-eh-vn-ui.md`, `docs/skills/research/R07-sources.json`
