# ECCE HOMO — "Fractured Faith" UI redesign · Visual approval gate

**Status:** preview only. This is awaiting Core's approval. Production code (`src/`) is untouched, and nothing is committed.
**Preview:** `design-preview/index.html?screen=title|dialogue|choice|menu|save|backlog|narration|daylight|confirm`
**Re-capture:** `node design-preview/capture.mjs` (uses the repo's existing Playwright Chromium).

---

## 1. What the references teach us

### Reference analysis (from the three attached screenshots)

| | Ref 1: lakeside, white-haired girl | Ref 2: tilted CG, "Girl" | Ref 3: Re:LieF title |
|---|---|---|---|
| Dialogue container | **None.** The text floats over a soft bottom gradient. | A semi-transparent teal band, about 22% of the height, with no border | n/a |
| Speaker name | Hidden (narration) | Small, plain, above the text, no ornament | n/a |
| Text | One line, small, with a heavy outline. It is the weakest part. | 2 lines, about 4% of the height, generous leading | n/a |
| Controls | 12 labelled icons along the bottom plus 4 on the right. This is too many and competes with the art. | **4 text controls stacked bottom-right** (Menu / Skip / Auto / Voice) plus a small butterfly advance mark | 5 horizontal words, each with a stylised first or last letter |
| Character | Centered, and the UI never covers the face | The CG fills the frame and the UI covers only the lower 25% | n/a |
| Atmosphere | Light shafts and colour toned to the scene | The band takes the sky's hue | Petals, lilies in the foreground, wordmark integrated with the art |

### Principles I extracted from those games (and from my knowledge of the Key/Aokana/ATRI/Fata Morgana conventions)

1. **The art is the interface.** Dialogue sits on a gradient or a tinted band, never on a card. The top 70% of the screen belongs to faces.
2. **There is one quiet control cluster.** It holds 3–4 words in a corner, and everything else lives in the system menu. Ref 2 does this well. Ref 1 shows the failure mode.
3. **Text is large and calm.** Use 2–3 lines with generous leading and a measure of about 70–80% of the width. The speaker name is a separate, smaller typographic event.
4. **The advance mark is tiny and ornamental.** The butterfly in Ref 2 is a brand moment, not a button.
5. **The title screen sets the emotional key in one frame.** Re:LieF pairs a single strong motif (the cherry tree) with a wordmark that has its own typographic personality and a horizontal word menu.
6. **The UI takes on the scene's palette.** Ref 2's teal band and the warm wash in Ref 1 both show the UI belonging to its scene.
7. **Menus are typographic lists over the dimmed scene** (Fata Morgana, ATRI), never grids of boxed buttons.

> Note: I analysed the attached screenshots directly. For the other titles (Summer Pockets RB, Aokana, AIR, CLANNAD, ATRI, Fata Morgana, Cyanotype Daydream, Naninovel), I drew on design knowledge, not freshly fetched screenshots. No copyrighted UI or art is reproduced. All artwork in the preview is original procedural SVG.

---

## 2. Before → after

The current build has a centered rounded card, the raw `SPK_2` id, a "Tiếp" button, three rows of boxed buttons, and a flat dark-red gradient.

[Image: source: D:\ECCEHOMO\eccehomo-p001\test-results\g2-save-load\reading-reading-and-choices-fit-1440×900-desktop\dialogue.png]
![current](../test-results/g2-save-load/reading-reading-and-choices-fit-1440×900-desktop/dialogue.png)

---

## 3. The six screens (1920 × 1080)

### 3.1 Title screen
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\title.png]
![title](shots/title.png)

- The composition is asymmetric. The wordmark and menu sit left, over a violet veil, and the rose window is the hero motif on the right.
- **ECCE / HOMO** is staggered in Cormorant with an ivory-to-gold fill. It has an italic Vietnamese kicker and an epigraph.
- The menu is a vertical list of words. The selected item gets a gold diamond and a trailing rule, with no boxes.
- Dust motes and a few falling rose petals stay slow and low-opacity, and they are disabled under reduced motion.
- "Thoát" is omitted because this is a web build, as the brief allows.

### 3.2 Dialogue screen
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\dialogue.png]
![dialogue](shots/dialogue.png)

- The overlay is a full-width gradient (the brief's 4 stops) with no box. It is about 30% of the height, and the face stays fully clear.
- Speaker: a rose ornament, then the name in Cormorant 42px dusty rose, then a fine gold rule fading out. **A real name replaces `SPK_2`.**
- Dialogue text is Lora 36px at line-height 1.62 in sacred ivory, with 11% safe margins. An em dash is held to the previous word with a no-break space.
- The advance indicator is a breathing gold diamond at bottom-right of the text block, and the "Tiếp" button is gone.
- Quick menu: **Nhật ký · Tự động · Menu · ···** (the last item expands it). These are text-only controls with a gold underline on hover or when active.

### 3.3 Choice screen (Fracture theme)
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\choice.png]
![choice](shots/choice.png)

- Choices are horizontal ribbons with pointed end caps, a thin gold outline, and a translucent fill. Roman numerals I, II and III double as the number-key hints.
- Hover or focus washes the ribbon in wine-red with filled diamond caps and a soft rose glow.
- The ribbons fade in with a 90ms stagger. The scene and textbox dim slightly to pull focus, and the question line stays readable.
- This screen also demonstrates the **Fracture** palette: desaturated violet, crimson glass, faded gold, and hairline cracks in the rose window. No option is colour-coded, so consequences are not revealed.

### 3.4 System menu
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\menu.png]
![menu](shots/menu.png)

- The scene stays visible behind it, blurred about 3px and darkened. A violet surface slides in from the left.
- It is a typographic list in four groups split by gold hairlines: Read / Save-Load-Quick / Log-Settings-Hide / Title. Shortcut chips (F5, F9, H) appear inline.
- "Về màn hình đầu" sits in faded rose as a soft warning tone, and it opens a confirmation (see 3.7).
- Chapter, sub-chapter, playtime and last save sit bottom-right. They are the only metadata in the game UI.

### 3.5 Save / Load
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\save.png]
![save](shots/save.png)

- A **Lưu / Tải** mode switch sits in the display face, and the slot categories (Thủ công · Tự động · Nhanh) are a quiet tab row.
- The grid is 3 × 2 per page. Each slot has fine-line frames with gold corner brackets, a 16:9 thumbnail, an italic slot number, the chapter, a date and time, and the last line.
- The selected slot gets a brighter frame, a wine-tinted wash and a soft glow. Empty slots use a hatched field with a faint rosette.
- Pagination uses Roman numerals (I II), and "Trở lại" has a leading rule.

### 3.6 Backlog
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\backlog.png]
![backlog](shots/backlog.png)

- It reads as a manuscript column. Speakers are colour-differentiated: rose for Mathilde, gold for Lucien. Narration is italic lavender with no name.
- Entries are separated by hairlines centred on a small diamond. The current line is marked with a gold diamond.
- Voice replay buttons appear only where a voice exists. The top and bottom edges fade out, and a slim gold scroll thumb sits on the right.

### 3.7 Extra states
| Narration · Midnight theme | Daylight theme | Overwrite confirmation |
|---|---|---|
| ![](shots/narration.png) | ![](shots/daylight.png) | ![](shots/confirm.png) |

[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\narration.png]
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\daylight.png]
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\confirm.png]

### 3.8 Other resolutions
| 1280×720 | 1366×768 | 2560×1080 (ultrawide) | 2560×1440 |
|---|---|---|---|
| ![](shots/dialogue-1280x720.png) | ![](shots/dialogue-1366x768.png) | ![](shots/dialogue-2560x1080.png) | ![](shots/title-2560x1440.png) |

[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\dialogue-1280x720.png]
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\dialogue-1366x768.png]
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\dialogue-2560x1080.png]
[Image: source: D:\ECCEHOMO\eccehomo-p001\design-preview\shots\title-2560x1440.png]

The UI is authored on a 1920×1080 stage and scaled uniformly. The background and the dialogue gradient bleed to the full window, so ultrawide screens get no letterbox bars.

---

## 4. System decisions (to carry into implementation)

- **Tokens:** the full Rosebound Twilight palette, a type scale, motion durations with `cubic-bezier(.22,1,.36,1)`, and a z-layer order from bg (0) to modal (80). There are four `data-theme` scene palettes: daylight, twilight, midnight and fracture. Crimson appears only in Fracture.
- **Type:** Cormorant Garamond (display and names), Lora (reading), Be Vietnam Pro (functional UI). All three ship a Vietnamese subset, and every diacritic in the shots renders unclipped. Numerals are set to lining, because Cormorant's default old-style "02" read as "o2".
- **Fixes made during review:** I replaced the blocky silhouette head, kept em dashes from starting a line, stopped the save grid from colliding with the footer, removed the blurred textbox behind the system menu, and made the gradient bleed on ultrawide.

## 5. What approval would unlock, and what blocks it

1. **Fonts.** The preview loads Google Fonts. Production must **self-host** them (CLAUDE.md bans external URLs), which means adding files or `@fontsource/*` packages. That is a new dependency, so it **needs an ACCEPTed proposal from Core**.
2. **Speaker names.** The graph only carries `speaker: "SPK_n"`. Showing real names needs a localized cast table (id → name, accent colour) in `src/content/`. That touches content contracts, so it needs a proposal.
3. **Artwork.** The repo has no art (`assets-empty/` must stay empty), so the cathedral and the backlit silhouette are original procedural SVG stand-ins. Real backgrounds and sprites will change how the gradient reads. The gradient stops are tokens, so they can be tuned.
4. **Astryx.** The current UI uses Astryx `ActionButton`. The redesign needs custom unboxed controls inside `src/ui/` that keep the existing input pipeline, including the click-guard against accidental advance and `ignoresShortcut`.
5. **Not built in the preview:** Settings screen, real interactions (keyboard, wheel-to-backlog, H/A/Ctrl), and save thumbnails from live scenes. These are static mock states for visual sign-off only.
