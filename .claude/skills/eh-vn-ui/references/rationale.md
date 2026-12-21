# eh-vn-ui · decision records

Format and labels: `../../../../docs/skills/shared/decision-record.md`. Source IDs: `sources.md` (R07-S01…S11). Repository claims were checked on 2026-12-18 against `feat/p-005-living-cathedral` (base `7169d9c` + uncommitted Glass UI WIP).

### DR-eh-vn-ui-01 · One primary CTA, chosen from validated saves, never flashing   (label: FACT for current code; PROPOSAL to keep as a rule)
- **What:** The Lobby shows exactly one primary capsule. Tiếp tục only when `continueSlot` is the newest *valid* save; Bắt đầu otherwise; a nameless pending capsule while saves are read or a return-to-title save is pending.
- **Why:** A player who sees Tiếp tục and lands on an error, or sees Bắt đầu flash into Tiếp tục, loses trust in the save system on the first screen.
- **Evidence:** FACT `src/storage/selectors.ts:59–64` filters `state === 'valid'`; FACT `src/app/persistence.ts:293–294` blocks the target while a refresh or title save is pending; FACT `src/ui/TitleScreen.tsx:62–75`; FACT `tests/e2e/glass-ui.spec.ts:13–55` (MutationObserver never sees `start` before `continue`). DESIGN §8 table row Title: Continue only with a valid slot. R07-S01 and R07-S03 show that mainstream VN engines ship a title menu as a replaceable screen; neither prescribes the pending state, which is our own choice.
- **How:** Any new Lobby entry goes into the secondary band or the utility row; never a second element with `data-cta="primary"`.
- **Alternative:** Always render Tiếp tục and disable it when no save exists (common in commercial VNs). Rejected: a disabled primary still takes the strongest visual slot and pushes the only useful action down; it also needs a reason string the player must read.
- **Cost / failure:** The pending capsule can hang if storage never answers. Failure case: IndexedDB blocked → `ready` false forever → no CTA. Mitigation lives in persistence (volatile mode), verify with `save-resilience.spec.ts`.
- **Verification:** `npx playwright test tests/e2e/glass-ui.spec.ts -g "one primary capsule"` passes on desktop and mobile; capture sets L1–L4 in `capture-protocol.md`.
- **Revisit when:** a Continue that resumes a *finished* run is wanted, or a desktop wrapper enables Thoát.

### DR-eh-vn-ui-02 · Disclose an icon's name before it acts   (label: PROPOSAL)
- **What:** Today the glass caption appears only after a click (`src/ui/kit/IconButton.tsx:44–51`), so a sighted mouse or touch player learns "Lưu nhanh" by saving. Proposal: also show the caption on `:focus-visible` and on pointer hover (desktop) **without running the command**, and on touch keep the current post-tap caption. Pre-activation captions must meet WCAG 1.4.13: dismissible with Esc, hoverable, and persistent while hover/focus remains — so the 1.5 s timeout (`CAPTION_MS`, `src/ui/kit/caption.ts:4`) applies only to the post-activation caption.
- **Why:** NN/g found most icons outside a handful are ambiguous and argues labels should not need interaction (R07-S09). Our icons are original drawings (`src/ui/kit/Icons.tsx`), so no player has prior experience of them.
- **Evidence:** FACT screen-reader users already get the name via `aria-label`. INTERPRETATION the gap is for sighted pointer/touch users. R07-S10 defines the three 1.4.13 conditions. The Glass UI brief chose "no hover text" (`docs/glass-ui-report.md:46`); this is a Core decision and is not overridden here.
- **How:** Add an `onFocus`/`onPointerEnter` path to `IconButton` that calls a non-expiring `show` and an `onBlur`/`onPointerLeave`/Esc path that clears it. No colour, font or token change.
- **Second plausible design (rejected as default):** permanent text labels under every icon, as NN/g recommends. Rejected as the default because the approved direction keeps one quiet control cluster over the art (`design-preview/REPORT.md` §1 principle 2, Core gate) and eight labels at 360 px would wrap. Kept as an opt-in accessibility setting proposal ("Hiện tên nút").
- **Live-region rule (agreed with R08 review, 2026-12-19):** the focus/hover caption is visual only (`aria-hidden`, rendered outside the `role=status` slot), because focus already speaks the name; only the post-activation state caption stays live. Otherwise each focus is announced twice.
- **Cost / failure:** A hover caption can cover the dialogue body. Failure case: caption on focus during Auto obscures the line being read. Mitigation: caption slot stays above the tray (`hudCaption`), never over the body; capture Q1 `hover-focus` proves it.
- **Verification:** new e2e: focus "Lưu nhanh" → caption text "Lưu nhanh", `status` unchanged (no "Đã lưu nhanh"), Esc clears it, focus stays.
- **Revisit when:** a usability test with 5+ players shows they name the icons unaided, or Core rejects pre-activation captions.

### DR-eh-vn-ui-03 · Quick menu keeps one Tab stop per button (no APG toolbar yet)   (label: PROPOSAL)
- **What:** Keep `nav` + `role=group` per cluster with every button tabbable (`src/ui/ReadingHud.tsx:134–161`). Do not adopt `role=toolbar` with roving tabindex now.
- **Why:** The APG toolbar pattern reduces tab stops and is meant for groups of three or more (R07-S05), which fits the expanded tray (8 buttons). But toolbar navigation uses arrow keys, and ECCEHOMO lets players bind `Arrow*` to actions (`src/contracts/settings.ts:13`); `ownsKeys` (`src/ui/input/bindings.ts:41–45`) does not list `role=toolbar`, so an arrow press inside a toolbar could also advance the story.
- **Alternative:** APG toolbar for the whole HUD. Better Tab economy; requires adding `[role=toolbar]` to `ownsKeys` and a test that arrows never advance. Re-evaluate together with eh-a11y-i18n.
- **Cost / failure:** Up to 8 Tab stops before reaching the dialogue on desktop expanded mode.
- **Verification:** R08 records Tab count per mode; `glass-ui.spec.ts` keyboard section stays green.
- **Revisit when:** Core accepts the toolbar plus the `ownsKeys` change.

### DR-eh-vn-ui-04 · Confirm loads only when progress would be lost   (label: FACT + PROPOSAL for the focus test)
- **What:** `LOAD`, `QUICK_LOAD` and `RETURN_TITLE` go through `leaveProgress` (`src/ui/GameShell.tsx:256–270`): confirm when `shell.dirty && confirmLeave`, or always for Tải nhanh when `confirmQuickLoad` is on. Overwrites confirm when the target slot is not empty (`SaveLoadDialog.tsx:84–94`, `GameShell.tsx:276`).
- **Why:** A confirm that guards nothing trains players to click through the confirm that matters.
- **Evidence and contradiction:** Ren'Py shows a built-in confirm prompt for loading, overwriting and quitting (R07-S03); Naninovel's confirmation UI covers exiting to title and deleting a slot (R07-S01). Same rank (engine docs), different policy. Our rule follows Naninovel's narrower scope because it is the reversible option (players can turn `confirmLeave` back on). APG recommends initial focus on the least destructive action in such dialogs (R07-S06): **UNKNOWN** whether Astryx `AlertDialog` focuses "Hủy".
- **Verification:** capture set Q4 + assertion `document.activeElement` name "Hủy".
- **Revisit when:** a load ever discards something that `dirty` does not track (e.g. Psyche state outside the save).

### DR-eh-vn-ui-05 · Pixel baselines only under reduced motion and static background   (label: PROPOSAL)
- **What:** Matched captures per `capture-protocol.md`; pixel comparison only with `reducedMotion: 'reduce'` and the cathedral off; motion-on captures are review-only.
- **Why:** Petals, caption animation and WebGL make frame content time-dependent; a diff would measure timing, not regressions.
- **Evidence:** R07-S11 (baselines per browser/platform, default threshold 0.2, hover effects captured unless the mouse is moved away). FACT no baseline exists today.
- **Alternative:** Video or frame-series baselines of the live scene. Rejected for regression: non-deterministic on headless/CPU renderers (`docs/glass-ui-report.md:81–82`); kept for human review by eh-media.
- **Verification:** `node --test .claude/skills/eh-vn-ui/scripts/check-capture-manifest.test.mjs`.
- **Revisit when:** CI gains a pinned GPU image.

## Observation for Core (not a decision)
DESIGN §8 says "S bật Skip Read", but `defaultBindings.settings` is `['S']` and Skip is held with Control (`src/contracts/settings.ts:90–99`). Code wins over design text; flag so the doc or the binding is reconciled by Core.
