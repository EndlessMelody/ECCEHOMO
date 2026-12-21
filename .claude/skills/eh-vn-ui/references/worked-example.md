# eh-vn-ui · worked example

**Jargon.** *CTA* (call to action): the control the screen wants you to press first. *Quick menu / HUD*: the small cluster of controls over the dialogue. *Matched captures*: screenshots of the same control in different phases taken under identical conditions, so only the interaction differs. *`aria-pressed`*: the attribute that tells assistive technology a button is a toggle and whether it is on. *Disclosure*: how a player finds out what an unlabeled icon is called.

## Main example · adding a reading-mode toggle to the quick menu

Request (Vietnamese, as a player-facing task would arrive): "Thêm nút Tự động vào menu nhanh, chỉ icon, bấm thì hiện tên."

### Rejected version
```tsx
// in ReadingHud items
{ id: 'auto', label: 'Tự động', icon: 'auto', group: 'reading', run: () => props.onToggleAuto() }
```
With `IconButton` as it is, this renders an icon with `aria-label="Tự động"` and, on click, the caption "Tự động".

What a player observes: they press the icon, the caption says "Tự động" both when Auto turns on and when it turns off, and the icon looks the same in both states. Auto now advances lines with no visible indicator. Two presses later the player cannot tell whether the story is advancing because of Auto or because of their own clicks. A screen-reader user hears "Tự động, nút" with no state.

Rubric failures: R3 (reversible command hides its state), R4 (caption does not report the new state), R2 partially (name disclosed only by acting).

### Improved version (what `src/ui/ReadingHud.tsx:110–111` does today, plus DR-02)
```tsx
{ id: 'auto', label: 'Tự động', icon: 'auto', group: 'reading', pressed: controls.auto,
  caption: 'Tự động · ' + (controls.auto ? 'Tắt' : 'Bật'), run: () => props.onToggleAuto() }
```
- `pressed` → `aria-pressed` and three non-colour cues: gold glyph, rim, and a small diamond under the icon (`src/ui/kit/iconButton.module.css`, `[aria-pressed='true']` rules).
- Caption reports the resulting state ("Tự động · Bật").
- PROPOSAL (DR-eh-vn-ui-02): on keyboard focus or desktop hover the caption shows "Tự động" without toggling, stays while focused, and Esc dismisses it (WCAG 1.4.13, R07-S10).

### Observable difference
| Phase | Rejected | Improved |
|---|---|---|
| rest | icon, quiet ivory | same |
| hover-focus | focus ring only | focus ring (+ caption "Tự động" under DR-02) |
| pressed | active tint | active tint |
| after (on) | caption "Tự động", icon unchanged | caption "Tự động · Bật", gold glyph + rim + diamond, `aria-pressed="true"` |
| after (off) | caption "Tự động", icon unchanged | caption "Tự động · Tắt", cues removed |

### Test
Already covered in part by `tests/e2e/glass-ui.spec.ts:80–94` and `:104–111`. A reviewer checks:
```ts
const auto = quick(page).getByRole('button', { name: 'Tự động' })
const before = await screen(page).getAttribute('data-node-id')
await auto.click()
await expect(auto).toHaveAttribute('aria-pressed', 'true')
await expect(page.getByTestId('glass-caption')).toHaveText('Tự động · Bật')
await auto.click()
await expect(auto).toHaveAttribute('aria-pressed', 'false')
expect(await screen(page).getAttribute('data-node-id')).toBe(before) // the press never advanced
```
And capture set Q1 (`capture-protocol.md`) with `after-on` and `after-off`, validated by `scripts/check-capture-manifest.mjs`.

## Second failure scenario · Continue pointing at a save that cannot load
Setup: one manual save, then an imported file corrupts that slot while the Title is open (or the profile points at a slot whose checksum fails on next read).
- Rejected rule: "show Tiếp tục whenever any slot is non-empty". The player presses it, `CONTINUE` resolves no target, `missing()` runs, and the first press of the session ends in an error.
- Current code: `pickContinue` only considers `state === 'valid'` (`src/storage/selectors.ts:60`); with no valid slot, `recovery` becomes true and the primary is Bắt đầu while Tải trò chơi opens the library at the damaged slot (`SaveLoadDialog.tsx:24–31`). Covered by `title-screen.spec.ts` "Title offers Recovery in keyboard order when every save is damaged".
- Remaining risk (UNKNOWN): the Title does not re-read slots after an in-dialog import that damages the pointed slot; verify that `continueSlot` refreshes when the dialog closes (capture L4 after closing the dialog).

## When not to use this technique
- Do not add a confirmation to Auto, Skip or Ẩn giao diện. They are reversible with one more press; a confirm would teach players to dismiss confirms and slow the reading loop. Reveal state instead.
- Do not pixel-diff the live cathedral (WebGL) as part of a UI regression: frames depend on timing and GPU (`docs/glass-ui-report.md:81–82`). Use the static background for baselines and leave the renderer to eh-media.
- Do not use this skill to decide palette, fonts or ornaments; that is the Core-gated art direction.

## Contradictory evidence · how it was handled
1. **Confirm every load (Ren'Py, R07-S03) vs confirm leaving / deleting (Naninovel, R07-S01).** Same authority rank (engine documentation). Both stay visible in DR-04. ECCEHOMO follows the narrower rule because it is reversible (player setting `confirmLeave`) and code is the higher authority (`GameShell.tsx:256–270`). Not resolved by majority.
2. **NN/g "labels always visible" (R07-S09) vs approved icon-only Glass UI.** External guidance ranks below a Core-gated design decision for *what* ships, but above opinion for *risk*. Outcome: keep icon-only (art direction), propose pre-activation disclosure and an opt-in label setting (DR-02), and ask Core one question: "Có chấp nhận hiện tên nút khi focus/hover (không chạy lệnh) không?"
3. If a later usability test contradicts NN/g for this audience, record it as OBSERVATION with conditions (participants, device, build) and revisit DR-02.

## Psyche note (PROTOTYPE)
The menu item `Hồ sơ ${psyche.character}` (`GameShell.tsx:317`) currently renders "Hồ sơ Eliora". That name comes from the uncommitted Psyche working script and is PROTOTYPE, not canon; UI tests should match the pattern `/^Hồ sơ /` rather than the name.
