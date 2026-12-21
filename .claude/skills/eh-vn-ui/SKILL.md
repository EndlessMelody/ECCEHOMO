---
name: eh-vn-ui
description: >-
  Review or design ECCEHOMO visual novel screens and controls, meaning the Lobby/Title hierarchy (one primary CTA, Continue only with a valid save), dialogue box and nameplate, choice list, icon-only quick menu with disclosed Vietnamese names, glass surfaces, system menu, Save/Load and confirm dialogs. Use when a press must map to exactly one command, when Auto/Skip/HUD state must be visible, when a destructive load needs confirming, or when matched captures (rest, hover-focus, pressed, after) are needed. Produces a UI state matrix, interaction states table, visual hierarchy sheet and matched-capture checklist. Not for Vietnamese diacritics, screen-reader wording or reflow (use eh-a11y-i18n), not for save transactions (eh-persistence), not for engine timing (eh-runtime). Vi - phan cap Lobby, nut icon hien ten khi bam, hộp thoại và menu nhanh.
---

# eh-vn-ui · Visual novel UI and interaction

Advisory procedure. It never grants write permission, never changes the approved art direction (palette, typography, ornaments of P-004 "Fractured Faith" and the Glass UI tokens), and never edits `docs/decisions/**` or `docs/system-design.md` without Core.

## When to use
- "Phân cấp Lobby", "nút Tiếp tục hiện sai", "icon không có tên", "menu nhanh", "hop thoai xac nhan khi tai".
- Deciding what the resting Title shows, which CTA leads, and what happens while saves are still being read.
- Adding, moving or restyling a control in `ReadingHud`, `TitleScreen`, `SystemMenu`, `SaveLoadDialog`, `ReadingChoice`.
- Checking that every press maps to one command and that reversible modes (Auto, Skip, HUD hidden) reveal their state.
- Producing or reviewing shared artifact #5 (UI state matrix + visual regression protocol) for R08/R15.

## Do not use
- Diacritic rendering, grapheme reveal, live-region wording, 200 % zoom, contrast math → **eh-a11y-i18n**.
- Save slot transactions, revision conflicts, recovery logic → **eh-persistence** (or the persistence skill that owns `src/app/persistence.ts`).
- Auto/Skip timers, reveal timing, stale stamps → **eh-runtime**.
- WebGL scene, cathedral pacing, frame budgets → **eh-media** / **eh-performance**.
- Writing dialogue or choice text → **eh-story**. Choice consequences → **eh-psyche** / **eh-game-theory**.

## Prerequisite checks
1. Read `../../../docs/skills/shared/project-facts.md` and note which UI files are WIP (Glass UI is uncommitted).
2. `git status --short src/ui tests/e2e` — know which files are someone else's uncommitted work; do not overwrite them.
3. Confirm the target screen exists in `src/contracts/view.ts` (`ViewModel['screen']`). If the request needs a new screen or command, STOP and write a PROPOSAL for Core.
4. If the request changes colour, font, ornament or glass token values: STOP. That is art direction (P-004/P-005); route to Core.

## Inputs and outputs
- **In:** screen(s) in scope, the user intent, viewport set (default: 1920×1080, 1440×900, 390×844, 360×800, 844×390), seed `42017`, build id, renderer tier.
- **Out:** (a) visual hierarchy sheet, (b) interaction states table (control → command → guard → visible state → confirm?), (c) UI state matrix rows, (d) matched-capture checklist with recorded conditions. Templates: `assets/ui-state-matrix.starter.md`; filled example: `assets/ui-state-matrix.eccehomo.md`; machine form: `assets/capture-manifest.example.json`.

## Procedure
1. **Inventory presses.** For each visible control list: accessible name, element, owner component, and the single function it calls (`dispatch(...)`, `reading.*`, `openSlots`, `openReadingPanel`, `showMenu`). Anchors in `references/interaction-map.md`.
   - Branch: a press calls two state-changing functions (e.g. closes a menu *and* toggles Auto) → allowed only if the first is UI-local (close overlay) and the second is the one command. Otherwise flag FAIL.
   - Branch: a press reaches no command and no UI change (silent) → FAIL unless `aria-disabled` with a reason.
2. **Lobby hierarchy at rest.** Exactly one `[data-cta="primary"]`. It reads Tiếp tục only when `shell.continueSlot` is non-null (newest *valid* save, `pickContinue`), else Bắt đầu; while `loading`, a blank pending capsule. At least two non-colour cues separate primary / secondary / utility (size, rim, order, ornament). Secondary never repeats the primary.
3. **Icon disclosure.** Every icon-only button has an `aria-label` in Vietnamese, ≥ 44×44 CSS px (project budget, above WCAG 2.5.8's 24 px minimum), no `title`. Decide how a sighted player learns the name *before* activating:
   - Current WIP: caption appears only after activation (`IconButton` onClick). Flag as RISK for commands with side effects (Lưu nhanh, Ẩn giao diện). See DR-eh-vn-ui-02 in `references/rationale.md`.
   - If proposing a focus/hover caption: it must satisfy WCAG 1.4.13 (dismissible with Esc, hoverable, persistent while focused) → the 1.5 s timeout may only apply to the post-activation caption.
4. **State disclosure.** Auto, Skip use `aria-pressed` + three visual cues (gold glyph, rim, diamond). HUD hidden is shown by swapping to the single "Hiện giao diện" control. Any new reversible mode must do one of these; a mode with no visible state → FAIL.
5. **Destructive actions.** Load (slot or quick) and Về màn hình đầu go through `leaveProgress` → `Confirm` (AlertDialog) when progress would be lost; overwrite goes through `changeSlot`. Check: cancel is the safe default, focus returns to the opener. If initial focus cannot be verified, label UNKNOWN and add the test from `references/capture-protocol.md` §4.
6. **Dialogue, nameplate, choice.** Nameplate hidden for narration; dialogue body never covers the rail or the HUD; choices are buttons in JSON order, first focused, digits 1–9 choose, no auto-select. Measure HUD bottom ≤ body top.
7. **Occlusion and focus.** With HUD, caption, system menu or banner present, Tab through every control: the focused control must never be *entirely* hidden (WCAG 2.4.11). Check the restore-HUD button against safe-area on mobile.
8. **Captures.** Follow `references/capture-protocol.md`: for each control state take rest → hover/focus → pressed → after at identical viewport, device, seed, renderer tier, reduced-motion and ui-scale; record them in a manifest; run `node .claude/skills/eh-vn-ui/scripts/check-capture-manifest.mjs <manifest>`.
   - STOP if any capture lacks one of those conditions: unmatched captures cannot support a regression claim.
9. **Write results** into the state matrix (asset). Every row carries an evidence label (FACT / OBSERVATION / PROPOSAL / UNKNOWN).

## Repository anchors (verified 2026-12-18, working tree on `feat/p-005-living-cathedral`)
- `src/ui/TitleScreen.tsx` `TitleScreen`, `TitleAction`, primary at :62–75, utilities :83–90 (WIP).
- `src/app/persistence.ts:294` `continueTarget`, `src/storage/selectors.ts:59` `pickContinue` (valid only).
- `src/ui/GameShell.tsx` `leaveProgress` :256, `quickSave` :272, `quickLoad` :290, `selectMenu` :330, `selectTitle` :362, `Confirm` mount :444, `data-screen/data-reduced-motion/data-hud-hidden/data-node-id` :383–389.
- `src/ui/ReadingHud.tsx` items :107–126, groups `Đọc/Tiến độ/Hiển thị` :61, narrow overflow `(max-width: 600px)` :37.
- `src/ui/kit/IconButton.tsx` `IconButton`, `Caption`; `src/ui/kit/caption.ts` `CAPTION_MS = 1500`; `src/ui/kit/iconButton.module.css` pressed/disabled cues.
- `src/ui/kit/SaveOverlays.tsx` `Confirm` (Astryx `AlertDialog`, cancel "Hủy"), `src/ui/SaveLoadDialog.tsx` `changeSlot`.
- `src/ui/SystemMenu.tsx` (non-modal nav, first item focused), `src/ui/ReadingChoice.tsx`.
- Tests: `tests/e2e/glass-ui.spec.ts`, `tests/e2e/title-screen.spec.ts`. No `toHaveScreenshot` baseline exists in `tests/e2e/` (FACT, grep).

## Verification
- `node --test .claude/skills/eh-vn-ui/scripts/check-capture-manifest.test.mjs` → all pass.
- `node .claude/skills/eh-vn-ui/scripts/check-capture-manifest.mjs .claude/skills/eh-vn-ui/assets/capture-manifest.example.json` → exit 0, prints `OK`.
- Core/implementer runs (not this skill): `npm run verify` then `npx playwright test tests/e2e/glass-ui.spec.ts tests/e2e/title-screen.spec.ts` → pass on desktop and mobile.
- Review: apply `references/review-rubric.md`; every FAIL row has a file:line.

## Rollback
This skill produces documents only. Discard the generated matrix/manifest. If a UI change made under its guidance regresses, `git restore` the touched `src/ui/*` files on the feature branch (never touch other sessions' WIP) and re-run the e2e specs above.

## Related skills
eh-a11y-i18n (R08, consumes the matrix for focus/names/zoom), eh-verification (R15, consumes the capture protocol), eh-runtime (Auto/Skip timing), eh-persistence (Continue validity, load), eh-media (cathedral renderer tier recorded in captures).

## References
- `references/rationale.md` — decision records DR-01…05, rejected designs.
- `references/interaction-map.md` — every press → one command, with file:line.
- `references/capture-protocol.md` — matched captures, conditions, Playwright notes.
- `references/worked-example.md` — Lobby and quick-menu example, failure cases, contradictory evidence.
- `references/review-rubric.md` — pass/fail checklist.
- `references/sources.md` — R07-S01…S11.
- Shared: `../../../docs/skills/shared/decision-record.md`, `../../../docs/skills/shared/project-facts.md`.
