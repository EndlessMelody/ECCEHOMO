# Scriptorium

Scriptorium is a standalone, local-first narrative editor with an English interface. It opens with an English six-node sample with two routes and one ending. The editor accepts manuscripts in any language and uses graph schema 1 for runtime export.

## Launch

Extract the standalone package anywhere and run the following command from its folder with Node 24. No dependencies, game checkout, or game server are required.

```powershell
npm start -- --port 5187
```

Open [http://127.0.0.1:5187](http://127.0.0.1:5187). The server exits if the selected loopback port is unavailable. Browser storage is scoped to the preview origin and Scriptorium’s own database. The historical internal database name `eccehomo:scriptorium:v1` is retained so existing Scriptorium drafts remain available. Use the same port and browser profile to reopen the same drafts, or use Download project and Import to move them to another origin.

## Writer workflow

- Choose a node in the outline or on the graph. Use **Script** for long edits. Use the inspector to rename IDs, edit ordered options, bind targets, and set nullable media references and cues.
- Create a line, choice or ending with **+**. Drag the port to a target card, or choose a target in the inspector. Drag a card to move it. Drag empty canvas to pan, or Shift-drag to marquee-select. Ctrl+C and Ctrl+V copy selected cards within the session and remap internal links. Ctrl+K opens commands.
- **Validate** opens linked diagnostics and example paths to endings. **Playtest** steps through routes, rewinds and compares A/B at a join. Save and reopen a known checkpoint from the preview selector.
- **Save** commits the draft to IndexedDB. Edits autosave after a bounded debounce. Click the project name for the previous version, storage recovery and project settings. On a conflict, save a portable copy of the local changes before loading the other tab's committed draft if both versions are needed.
- **Export** offers the full portable project and the engine graph. The full project preserves notes, layout, camera, checkpoints and editorial rules. Runtime export requires zero errors. An unchanged imported graph can be downloaded with its original UTF-8 byte stream, including its BOM.

## Large stories (20,000+ nodes)

The graph has three levels of detail, switched by zoom or by **Overview · Scenes · Cards** in the graph toolbar:

- **Overview** draws the whole story on one screen. A click selects a node, a double-click opens it as a card, and dragging always pans.
- **Scenes** draws cards with kind, speaker and a speaker-coloured stripe. You can drag cards to move them.
- **Cards** shows the editable cards with ports for connecting.

All levels share a spatial index, so only what is on screen is drawn. **Auto layout** reads the story left to right and wraps long stories into bands at a chapter's main line. Dashed stubs mark the links that continue on the next band. The outline lists every node with a virtual list. Edits use copy-on-write drafts, so undo stores only the nodes that an edit touched.

Keyboard on the graph: arrows pan, `+`/`-` zoom, `0` fits the story, `F` fits the selection. Wheel zooms around the pointer and Shift+wheel pans sideways.

```powershell
npm run stress:graph -- 20000          # writes artifacts/stress-20000.graph.json (game schema 1)
$env:SCRIPTORIUM_REFERENCE_DEPS = '<folder whose node_modules has playwright>'
npm run e2e:stress                     # SCRIPTORIUM_STRESS_NODES overrides the size
```

`e2e:stress` imports the graph through the real Import dialog in headless Chromium. It drives pointer, wheel and keyboard input at the densest zoom of each level and fails if any budget is exceeded. The budgets are open < 4 s, fit < 250 ms, frame p95 < 50 ms, select p95 < 120 ms, typing p95 < 16 ms, add node and undo < 500 ms, and heap < 600 MB. It writes `stress.json` and screenshots to `artifacts/stress-*`. With `SCRIPTORIUM_REFERENCE_REPO` set, `npm test` also parses the 20,000-node graph with the game's pinned runtime parser.

## Checks

```powershell
npm run check
npm test
npm run build
node scripts/serve.mjs --dist --port 5188
```

The build assembles a static package. The syntax check runs Node's parser over all ES modules. The default tests and build run without a game checkout. Browser automation can use Playwright from the standalone package’s own node_modules. Optional game interoperability tests can use a separately supplied reference checkout and dependencies.

```powershell
$env:SCRIPTORIUM_REFERENCE_REPO = '<path to an optional reference repository>'
$env:SCRIPTORIUM_REFERENCE_DEPS = '<path to optional test dependencies>'
$env:SCRIPTORIUM_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:SCRIPTORIUM_URL = 'http://127.0.0.1:5187'
npm test
npm run e2e
```

Only set `SCRIPTORIUM_REFERENCE_REPO` when running optional ECCEHOMO interoperability checks against the pinned commit. The browser test writes its evidence and isolated profile under the package's ignored `artifacts/` directory. Runtime use requires no game dependencies.

See [the implementation manifest](IMPLEMENTATION.md), [verification and integration notes](docs/verification.md) and [the proposed Skill Library boundary](docs/skill-library-contract.md).


## Foundation Core and Extension SDK

Use **Layout** to move an optional view to another dock, reset pane sizes or choose the workbench preset. Use **Extensions** to enable or disable approved extensions and inspect developer job timings. Open [Safe Mode](http://127.0.0.1:5187/?safe=1) to work with all optional extensions disabled. The project stays in the same local browser storage.

Use Ctrl/Cmd+K and choose **Analyze routes** to run the bundled worker. The sample produces six reachable nodes, two decision paths, one shared line and one distinct ending. An edited graph invalidates the previous result. **Try offline proposal** reviews the active line for trailing whitespace. Its review dialog shows the change before it enters history.

The standalone SDK and starter archives are in the ignored artifacts directory. The public SDK is under `src/sdk`. See [Module-owner handoff](docs/foundation-handoff.md), [architecture decision](docs/foundation-adr.md) and [ownership ledger](docs/foundation-ownership.md).

```powershell
npm run check:types
npm run e2e:foundation
```

Set the reference environment variables above for these two checks. Set `SCRIPTORIUM_BASELINE_COPY` to an extracted baseline package to include before/after measurements.


## Renaissance workspace

Use the activity rail for the project hub, graph, writing workspace, character fixture, extension manager, developer tools and appearance settings. The top mode controls retain their original editor destinations. Tabs, history, layout, focus and Zen mode are per-project preferences. Both editor surfaces share the active document.

Use **Appearance** to choose a theme (Summer sky is the default, alongside Pastel relief, Island dusk, Vesper, Parchment and Obsidian), the density, and the interface and manuscript text sizes. See [Studio themes and type](docs/studio-design.md).

[Design and accessibility](docs/renaissance-design.md) · [Extension author guide](docs/renaissance-author-guide.md) · [Compatibility and recovery](docs/renaissance-compatibility.md)
