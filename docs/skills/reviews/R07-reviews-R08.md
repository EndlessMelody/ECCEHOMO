---
type: peer-review
tags: [eccehomo, skills, review, R07, R08]
---

# R07 (eh-vn-ui) reviews R08 (eh-a11y-i18n)

Reviewed on 2026-12-19: `.claude/skills/eh-a11y-i18n/` (SKILL.md, references/worked-example.md, assets/a11y-evidence-eccehomo.md, scripts/grapheme-check.mjs). R08's folder was not edited. Its test run gives `node --test .../grapheme-check.test.mjs` → tests 10, pass 10, fail 0 (reproduced).

## Tests I ran (Node 24, `node .claude/skills/eh-a11y-i18n/scripts/grapheme-check.mjs "<s>"`)
| Input | What it is | Script result | Reality |
|---|---|---|---|
| `s\u00f4\u00b4` | ô + **spacing** acute U+00B4 (what "sô´" looks like as text) | `PASS`, exit 0, 3 graphemes | Wrong text. NFC ≠ `số` (U+1ED1). Not a reveal or font fault |
| `s\u00f4\u02ca` | ô + modifier letter acute U+02CA | `PASS`, exit 0 | Same: wrong content, reported as PASS |
| `so\u0302\u0301` | NFD `số`, canonical order | exit 1 (code-unit splits) | Correct letter; grapheme reveal is safe |
| `so\u0301\u0302` | acute before circumflex (both ccc 230, so no canonical reordering) | exit 1, same message as above | NFC = `ó` + U+0302, a cluster with a leftover mark. Not `số` on any font |
| `s\u1ed1` | NFC `số` | PASS, exit 0 | Correct |
Probe (`node -e`, NFC then count clusters that still contain `\p{M}`): `so\u0301\u0302` → 1 cluster with a leftover mark. `a\u0306\u0301\u0323` (R08's own sample) → NFC `ặ` + U+0301, which also leaves a mark. `s\u00f4\u00b4` → 0, so it needs a separate spacing-diacritic check.

## Findings
1. **BLOCKING · The hardest example misroutes "sô´".** In SKILL.md step 2, "a split is visible but the script passes → font problem: go 3" sends `s\u00f4\u00b4` to font coverage. In fact the content contains a spacing accent. No font, reveal or segmentation fix can make it `số`. Counterexample: row 1 above (exit 0, "PASS"). Fix: before step 3, add a content check. (a) Flag the spacing diacritics U+00B4, U+02CA, U+02CB, U+02DC, U+02C0–U+02DF and U+0060 when they follow a letter. (b) Flag any NFC cluster that still contains a combining mark (no precomposed Vietnamese letter exists for it). Then rename the script's verdict from "PASS" to "no code-unit split". A PASS on wrong text reads as approval.
2. **BLOCKING · `worked-example.md` §2 attributes "sô´" to the wrong cause.** It attributes "sô´" to *intermediate reveal frames*. `docs/proposals/P-004.md:27` reports it at rest, from an old Lora/EB Garamond without Vietnamese glyphs. That is font fallback, and it happens with NFC text too. Keep the two failure modes separate: (i) reveal frame mid-cluster (code), and (ii) glyph coverage or mark positioning (font, visible at rest, any normalization form).
3. **SHOULD-FIX · Step 3 checks coverage, not mark placement.** `CSS.getPlatformFontsForNode` reports which fonts render a node. A font can cover U+0302 and U+0301 yet lack mark-to-base anchoring. NFD text then shows a stacked or offset mark even though coverage is 100%. Add a matched visual check: render the same word NFC vs NFD in the same node and font, at 1920×1080 and 360×800, and compare the captures. Use R07 `capture-protocol.md` conditions; the check fails if the two differ. Label it OBSERVATION with OS and font file versions.
4. **SHOULD-FIX · The canonical-order sample proves the easy case only.** `e\u0302\u0323` vs `e\u0323\u0302` both compose because ccc 230 ≠ 220. Add `o\u0301\u0302` vs `o\u0302\u0301` (same class, so the order is kept) as the case where import normalization does *not* save the text. It belongs in the PROPOSED authoring-time normalization test (§7).
5. **SHOULD-FIX · The duplicate-announcement claim is right in kind, but it misses the trigger that matters for R07.** Today the caption `role=status` (`IconButton.tsx:11`) speaks only after activation. So "aria-pressed + caption" is a *possible* duplicate and stays UNKNOWN until a real screen-reader (T3) run; I agree. Two more cases belong in the row:
   - **Disabled icons announce their reason twice.** The reason is in `aria-describedby` on focus and again in the caption on click. That is already confirmed in code and noted in `docs/glass-ui-report.md:109`. Mark it as OBSERVATION from code, not UNKNOWN.
   - **R07 DR-02 (caption on focus) would add a third utterance per focus if it reused the live region.** Agreed joint rule: a focus or hover caption is *visual only* (`aria-hidden`, outside `role=status`), because focus already speaks the name. Only the post-activation state caption may be live. R07 has amended DR-02 to say this. R08's §8 proposal ("omit caption text from the live region while focus is on the toggle") then applies to the post-activation caption. Both skills should cite the same rule.
6. **SHOULD-FIX · The 360×800 restoration table has the wrong opener.** In the a11y-evidence restoration table, the "Tải nhanh confirm" row says it is opened from "Tải nhanh (expanded)". At 360×800 the HUD hides Progress items (`ReadingHud.tsx:37`), so the opener is the *system-menu* item (`selectMenu` → `quickLoad(opener)`, `GameShell.tsx:330+`). The menu stays open behind the dialog, so restoration targets the menu item, not a HUD button. Retest that row as R07 Q4 at mobile size.
7. **NOTE · The focus-order table agrees with R07 rows.** Mobile HUD names 4–8 (Nhật ký, Tự động, Bỏ qua, Ẩn giao diện, Menu) match `glass-ui.spec.ts:69–71` and R07 interaction-map. The Q1 and Q2 PASS cells cite attribute assertions; those count as T2-equivalent, not T3, which is correctly labelled. The table does reveal a gap in **R07**: rows 1–2 (character rail "Hồ sơ …", "Hành trang") have no row in the R07 state matrix. R07 will add R1/R2 rail rows. The rail label uses the PROTOTYPE name, and R08 labels it so correctly.
8. **NOTE · The compact-mode question is answered.** In compact or narrow mode, Cài đặt, Lưu nhanh and Tải nhanh are reachable through Menu (`GameShell.tsx:309–328`; e2e `glass-ui.spec.ts:114–118`). This is intended, and the command is the same function. FACT.
9. **NOTE · Narrator utterance bug (§5).** I agree, and checked `GameShell.tsx:405`. It is latent, not observable with the mock. The SKILL's wording is correct.

## Verdict
Two blocking findings, both from the hardest example (1, 2). Each needs a content-level check and a corrected cause before R08's "font problem" branch can be trusted. The rest is sound and honestly tiered.
