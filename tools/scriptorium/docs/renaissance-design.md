# Renaissance design and interaction

Vesper is an editorial workspace with matte dark surfaces, compact controls, serif scene titles and high-contrast manuscript text. Parchment changes the canvas, cards, text and selections to light values. Obsidian uses cooler neutral surfaces. Surface, text, muted text, border, focus, selection, health and graph ports have separate semantic tokens in `src/renaissance.css`. Motion falls back to zero duration under the OS reduced-motion setting. The component gallery uses native inputs, details, output, buttons and tables. The optional DOM adapter is distributed separately. Extensions continue to return declarative SDK view models.

## Reference decisions

| Reference | Interaction and rationale | Adaptation and limit |
| --- | --- | --- |
| [VS Code workbench](https://code.visualstudio.com/docs/editing/getting-started/userinterface) | Activity destinations, preview replacement and pinned tabs preserve orientation during switching | Roving-focus tabs, one disposable preview tab and an explicit activity rail. Project panes use the existing document |
| [JetBrains editor](https://www.jetbrains.com/help/idea/using-code-editor.html) | Keyboard pane focus and contextual breadcrumbs preserve keyboard flow | Native tab navigation, explicit history and a return breadcrumb. Tabs carry stable node IDs |
| [Blender areas](https://docs.blender.org/manual/en/latest/interface/window_system/areas.html) | A split command separates pane topology from the current content | Two bounded edit surfaces with vertical and horizontal orientation. Narrow viewports stack them |
| [Figma sidebar](https://help.figma.com/hc/en-us/articles/360039831974-Explore-the-navigation-bar-and-left-sidebar) | Global destinations are visually distinct from the contextual left panel | A fixed, compact rail and native tooltips. No borrowed art |
| [Obsidian tabs](https://help.obsidian.md/tabs) | Split and pin let reference material remain available during edits | Persistent tabs and a shared-text companion pane. The tool retains one working graph in memory |
| [Scrivener split editing](https://www.literatureandlatte.com/blog/see-more-of-your-project-splitting-the-scrivener-editor) | Editorial comparison keeps source and nearby context in reach | Text and graph can be shown together. The split does not create a second draft copy |
| [Twine reference](https://twinery.org/reference/en/) | Passages and transitions make branching state legible spatially | Keep the existing graph and selected passage identity. No format conversion |
| [Articy Flow](https://articy.com/help/adx/UI_View_Flow.html) | Branch connectors and adjacent object properties support edit-review loops | Preserve the existing graph and inspector. The character panel uses a non-canon fixture |
| [DaVinci Resolve reference manual](https://documents.blackmagicdesign.com/UserManuals/DaVinciResolveReferenceManual.pdf) | Viewer and inspector compete for screen space on smaller displays | Explicit focus/Zen variants and readable single-column management pages |
| [Unreal editor interface](https://dev.epicgames.com/documentation/unreal-engine/unreal-editor-interface) | Tool drawers have distinct destinations while property panels follow selection | Retain the Foundation dock system alongside the new activity destinations |
| [WAI tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) and [splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/) | Selection, focus and ratio should be identifiable without a pointer | Manual tab activation, arrows, keyboard tab menu, adjustable separator bounds and Escape dismissal |

These references informed interaction and density. Before/after local screenshots and traces provide the visual and motion evidence. The professional product examples were consulted as documentation and static illustrations. Animation timing was derived only from the application's own automation trace.

## Keyboard and layout

Ctrl/Cmd+K opens the existing command palette. Arrow keys move focus within the tablist and Enter activates. Shift+F10 opens the tab menu. Alt+Arrow moves a tab within its pinned/unpinned group. Delete closes a focused tab. Use the menu or divider to split and resize. Escape leaves Zen or focus mode. The two editor surfaces point to the same node and use the existing editing operations. Workspace actions persist separately from draft content and undo.

The view menu, dock controls, theme choice and gallery support native keyboard navigation. The 125%, 150% and 200% cases are equivalent CSS viewport reflows from a 1440×900 base. Browser toolbar zoom and platform IME are separately tracked in the test report.
