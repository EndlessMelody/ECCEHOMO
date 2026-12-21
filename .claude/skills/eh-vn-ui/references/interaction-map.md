# Interaction states table · every press maps to one command

Verified against the working tree of `feat/p-005-living-cathedral` (base `7169d9c` + uncommitted Glass UI) on 2026-12-18. All rows FACT unless labelled. "Command" means either an engine `Intent` sent through `dispatch` (`src/contracts/view.ts:13–16` and neighbours) or one named controller call on `reading.*`. UI-local means: it opens or closes a surface and changes no run state.

## Lobby (`src/ui/TitleScreen.tsx`, handled by `selectTitle`, `src/ui/GameShell.tsx:362`)

| Control (accessible name) | Shown when | Press → command | Guard | Visible state | Confirm? |
|---|---|---|---|---|---|
| Primary capsule "Tiếp tục" | `!loading && continueSlot` (`TitleScreen.tsx:38`) | `dispatch({type:'CONTINUE'})` | `continueTarget()` re-checked in `persistence.ts:384` (falls back to `missing()`) | `data-state="continue"`, described by slot time/excerpt (`:74`) | No. Nothing unsaved exists at Title |
| Primary capsule "Bắt đầu" | no valid save | `dispatch({type:'START'})` | — | `data-state="start"` | No (§8: New Game never deletes manual saves) |
| Pending capsule (no name) | `loading` | none, `aria-hidden` span + `role=status` "Đang đọc dữ liệu lưu…" | — | `data-state="loading"` | — |
| Secondary "Bắt đầu" | only when primary is Tiếp tục | `START` | — | plain text, no rim | No |
| Secondary "Tải trò chơi" | always | UI-local `openSlots('library'|'recovery')` | `aria-disabled` while loading (`:103`) | — | Load itself confirms inside the dialog when needed |
| Icon "Thư viện" | always | none: `disabledReason` set (`GameShell.tsx:410`) → caption only | `aria-disabled` | strike + dim (`iconButton.module.css`) | — |
| Icon "Cài đặt" / "Thông tin" | always | UI-local `openReadingPanel` | — | — | — |
| Icon "Thoát" | `canExit` (false in browser) | `onSelect('exit')` — **no handler in `selectTitle`** | — | not rendered | UNKNOWN until a runtime can exit |

## Quick menu (`src/ui/ReadingHud.tsx:107–126`)

| Control | Group | Press → command | Guard | Visible state | Confirm? |
|---|---|---|---|---|---|
| Nhật ký | Đọc | UI-local `onOpen('backlog')` | not when overlay/HUD hidden (`GameShell.tsx:82–83`) | dialog | — |
| Tự động | Đọc | `reading.toggleAuto()` | — | `aria-pressed`, gold glyph + rim + diamond; caption "Tự động · Bật/Tắt" | No (reversible) |
| Bỏ qua | Đọc | `reading.toggleSkip()` | `aria-disabled` "Chỉ bỏ qua lời thoại đã đọc" when line unread | `aria-pressed` = `skip || skipHeld` | No (reversible) |
| Lưu nhanh | Tiến độ (extra) | `quickSave()` → `QUICK_SAVE`, or `SAVE{slot:quick, expectedRevision}` | `quickSaveReason` | announcement "Đã lưu nhanh" | Overwrite confirm if `confirmQuickSave` and quick slot not empty (`GameShell.tsx:276`) |
| Tải nhanh | Tiến độ (extra) | `quickLoad()` → `leaveProgress(QUICK_LOAD)` | `quickLoadReason`; `quick.state === 'valid'` | — | Yes when `confirmQuickLoad` (forced) or dirty + `confirmLeave` |
| Ẩn giao diện | Hiển thị | `changeHud(true)` → `reading.setHudHidden(true)` | not with overlay; dialogue only (`:96–97`) | HUD replaced by "Hiện giao diện"; `data-hud-hidden="true"` on `main` | No (reversible) |
| Hiện giao diện | (restore) | `changeHud(false)` | — | HUD returns, focus to "Ẩn giao diện" (`:208–210`) | — |
| Cài đặt | Hiển thị (extra) | UI-local panel | — | — | — |
| Menu | Hiển thị | UI-local `showMenu(!menuOpen)` | — | `aria-expanded`, `aria-controls="system-menu"` when open | — |

Narrow (`max-width: 600px`) or `quickMenu='minimal'`: extras move to the system menu; the command is the same function.

## System menu (`selectMenu`, `GameShell.tsx:330`)

| Item | Press → command | Confirm? |
|---|---|---|
| Đọc tiếp | UI-local close | — |
| Lưu/Tải | UI-local `openSlots` | — |
| Lưu nhanh | close menu (UI-local) then `quickSave()` | as above |
| Tải nhanh | `quickLoad(opener)` | as above |
| Tự động / Bỏ qua (minimal mode) | close menu, then one toggle | No. Label changes ("Tắt Tự động") instead of `aria-pressed` (FACT `GameShell.tsx:321–323`) |
| Ẩn giao diện | close menu, `setHudHidden(true)` | No |
| Về màn hình đầu | `leaveProgress(RETURN_TITLE{epoch})` | Yes when dirty + `confirmLeave` |

## Save/Load dialog (`src/ui/SaveLoadDialog.tsx`)

| Control | Press → command | Confirm? |
|---|---|---|
| Category / slot card | UI-local selection, `aria-pressed` | — |
| Lưu vào ô | `SAVE{slot, expectedRevision}` via `changeSlot` | Yes when the slot is not empty ("Ghi đè bản lưu?") |
| Tải bản lưu | `load` → `leaveProgress(LOAD{slot})` (`GameShell.tsx:440`) | Yes when dirty + `confirmLeave`; **not** when nothing would be lost |
| Nhập bản lưu | file import into the selected manual slot | Yes when slot not empty |
| Xuất bản lưu / Tải bản lỗi | download only | — |

## Choice (`src/ui/ReadingChoice.tsx`, `choose` at `GameShell.tsx:237`)
Button or digit 1–9 → `dispatch({type:'CHOOSE', at, optionId})`. Guard: no overlay, no menu, screen `choice`, `vm.key` unchanged (rejects stale double clicks).

## Open findings (to carry into the state matrix)
1. **Exit has no handler** (`selectTitle` ignores `'exit'`). Harmless while `canExit=false`; must be wired before any desktop wrapper sets it true. PROPOSAL.
2. **Name disclosure happens only after activation** (IconButton `onClick` shows the caption). See DR-eh-vn-ui-02.
3. **Two state idioms for Auto/Skip**: `aria-pressed` in the HUD, label swap in the minimal system menu. Both reveal state; keep them, but test both. OBSERVATION from code, not from screen-reader output.
