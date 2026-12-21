# eh-vn-ui · review rubric

Apply to any UI change or UI review under this skill. Each row is PASS / FAIL / N/A with a file:line or a capture ID as evidence. One FAIL in R1–R6 blocks the change; R7–R10 FAIL needs a recorded PROPOSAL or Core waiver.

| # | Check | PASS when | FAIL when |
|---|---|---|---|
| R1 | One primary CTA | exactly one `[data-cta="primary"]` on the Lobby in every save fixture; loading shows the nameless pending capsule | zero or two primaries; wrong CTA visible for any frame (MutationObserver test) |
| R2 | Icon name disclosure | every icon button has a Vietnamese `aria-label`, empty text, no `title`; a sighted player can learn the name (post-activation caption today, pre-activation under DR-02) | name only in code; tooltip via `title`; caption text differs from accessible name without reason |
| R3 | Reversible state visible | Auto, Skip use `aria-pressed` + ≥ 2 non-colour cues; HUD hidden swaps to "Hiện giao diện"; minimal-menu label swap ("Tắt Tự động") | any mode with no visible and programmatic state |
| R4 | One press, one command | the interaction table row names one command (plus at most a UI-local close); `data-node-id` unchanged after HUD presses | a press advances the line, or runs two state changes, or does nothing silently |
| R5 | Disabled explains | `aria-disabled` + `aria-describedby` reason + caption with reason; no dispatch | native `disabled` on a HUD icon (unfocusable, unexplained) or a disabled control that still acts |
| R6 | Destructive confirmed | LOAD / QUICK_LOAD / RETURN_TITLE through `leaveProgress`; overwrite through `changeSlot`/quick-save confirm; cancel label "Hủy" | a path that discards unsaved progress or a save without the AlertDialog when the setting says confirm |
| R7 | Confirm focus | initial focus on "Hủy"; focus returns to the opener on close | focus starts on the destructive action, or is lost to `body` on close (UNKNOWN until measured counts as open item, not PASS) |
| R8 | Target size | icons ≥ 44×44 CSS px (project budget); never below 24×24 (WCAG 2.5.8) | below 24 px without the spacing exception |
| R9 | Focus not obscured | each Tab stop at least partly visible with HUD, caption, banner, system menu present (WCAG 2.4.11) | any focused control entirely covered |
| R10 | Matched captures | manifest passes `check-capture-manifest.mjs`; conditions recorded (viewport, device, browser, seed 42017, graphHash, buildId, renderer, reducedMotion) | unmatched conditions, missing phase without reason, or claims from a single still about input behaviour |
| R11 | Art direction preserved | no change to tokens, fonts, palette, ornaments | any such change without an ACCEPTed proposal |
| R12 | Labels | every claim labelled FACT / OBSERVATION / PROPOSAL / UNKNOWN; Psyche names marked PROTOTYPE | an inference stated as fact; Eliora or brass-key treated as canon |
