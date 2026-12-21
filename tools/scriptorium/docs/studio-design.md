# Studio themes and type

Scriptorium has six themes. Summer sky is the default, and Pastel relief and Island dusk are new. Their colour mood comes from summer visual novels: open sky, sea, sunflower and sand; mint, aqua, blush and lilac; and sunset over the sea. Only colour and shape are borrowed. The themes use no artwork, logos, characters or typefaces from those games. Vesper, Parchment and Obsidian remain available.

## Structure

- `src/renaissance.css` holds the colour tokens for each theme. The contrast test reads this file. Every theme has to meet 4.5:1 for 14 text and surface pairs, including ink on choice and ending cards and error text on inputs.
- `src/studio.css` holds the shared component layer: shape, type, density and the interface size. It contains no fixed colours. Every colour is a token.
- The graph canvas reads its colours from the same tokens: `--edge-line`, `--edge-choice` and `--edge-end` for the node kinds, and `--speakers` for the eight speaker stripe colours. It also reads `--font-ui` and `--font-mono`. A new theme therefore changes the canvas, minimap and overview without code changes.

| Token | Use |
|---|---|
| `--rose` / `--accent-ink` / `--rose-bg` | Accent fill, text on the accent and accent tint. The historical name is kept for compatibility. |
| `--gold` | Warm emphasis text, such as the start node and ending labels |
| `--edge-line`, `--edge-choice`, `--edge-end` | Left edge of node cards, overview blocks and minimap |
| `--horizon` | Line under the top bar |
| `--speakers` | Space-separated list of speaker stripe colours |
| `--ui-zoom`, `--read-size` | Interface size (90–125%) and manuscript size (13–22 px) from Appearance |
| `data-density` | Compact, cozy or comfortable control padding |

The interface size scales the panels and pages with CSS `zoom`. It does not scale the graph canvas, so the pointer and hit-test maths stay 1:1.

## Shapes

- Buttons are pills. One primary button per view, for example Export.
- List rows (outline, issues, palette and choices) use 8 px corners.
- Cards and panels use 12 px corners and dialogs use 16 px.
- Node cards have a 5 px left edge in their kind colour.
- Selection uses an inset accent bar in lists and a 3 px ring on cards.
- Shadows are soft. Low effects removes them.

## Type

Fonts use the system stack and add no dependency:

- **Interface:** Segoe UI Variable Text, falling back to Segoe UI and system-ui.
- **Titles:** Cambria, falling back to Georgia.
- **IDs and numbers:** Cascadia Mono, falling back to Consolas.

All of these cover Vietnamese.

The interface text is 14 px, with 12 px field labels and 11 px captions as the minimum. Manuscript text in the inspector, Script view and reading panes defaults to 16 px at 1.65 line height. The writer can change it in Appearance.

## Proposed: bundled typefaces (needs Core ACCEPT)

The page's security policy (`default-src 'self'`) blocks web fonts from other sites, so typefaces would have to ship as files under `assets/fonts/`. The following families are OFL-licensed and suit the summer themes:

| Role | Family | Note |
|---|---|---|
| Interface | Be Vietnam Pro | Designed for Vietnamese. Variable weights 400–700. |
| Rounded accents | Nunito | Soft, rounded headings for Summer sky and Pastel relief |
| Titles and reading | Lora | Serif with Vietnamese coverage |
| IDs | JetBrains Mono | Optional. Cascadia Mono already ships with Windows. |

Before adopting a family, check its Vietnamese coverage by rendering the Appearance sample sentence. Ship only WOFF2 subsets for Latin and Vietnamese, plus each family's OFL text. Map the families through `--font-ui`, `--font-title`, `--font-read` and `--serif`. No component code changes are needed.
