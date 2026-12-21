# Verification and integration

## Baseline

The source is `feat/p-005-living-cathedral` at `7169d9ce7c898590dc84c9beca81ce2f455b6d79`. That revision includes the committed Phase IV null-media runtime. The default `feat/obsidian-vault` checkout is based on an earlier sandbox. The linked SCRIPTORIUM checkout has a private index and HEAD and shares the local Git object store. [Git worktree documentation](https://git-scm.com/docs/git-worktree#_details)

The schema has strict graph, node, option and cue objects, opaque asset payloads, uint32 seed and semantic graph invariants. The parser requires every node to be reachable from the entry and able to reach an ending. A repeatable loop with an escape can be valid. The editor uses forward and reverse traversal, iterative strongly connected components and exact BigInt counts on valid acyclic graphs. Ending paths are bounded examples. A reachable escapable loop yields an unbounded route count rather than enumerating routes. Asset reference warnings are editorial.

The fixture's q0/a puts the brass key down and q0/b keeps it. The shared line at m1.0 is neutral. The sidecar demonstrates that a requirement for Eliora to still have the key would disagree with route A. Preview conditions show declared state or contradictions and preserve the engine's route semantics.

## Research and reviews

- Actual ECCEHOMO dialogue at 1280×720 and choice UI at 390×844 supplied the violet surfaces, ivory text, rose speaker/selection and champagne entry palette. The stills establish appearance and hierarchy. Motion and audio were outside this evidence.
- Articy:draft X Flow shows object details, directional pins, marquee selection, conflict search and simulation. SCRIPTORIUM uses linked navigation, inspector and diagnostics with native DOM and SVG. [Articy Flow](https://www.articy.com/help/adx/UI_View_Flow.html)
- Ink gathers illustrate reunion after a fork. SCRIPTORIUM compares routes at a shared node ID. The input and output remain ECCEHOMO JSON. [Writing with Ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md)
- React Flow examples separate viewport from graph state and highlight the cost of rebuilding many nodes. SCRIPTORIUM stores an editor viewport and mounts nearby cards. [Save and restore](https://reactflow.dev/examples/interaction/save-and-restore) · [Performance](https://reactflow.dev/learn/advanced-use/performance)
- Native buttons and named panels use ordinary Tab order. A composite toolbar would require roving focus. [WAI toolbar pattern](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)
- Playwright captures the local writer journey with action-linked DOM snapshots and screenshots. [Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer)

Independent agents researched the pinned contract and scale, investigated the actual visual references and writer flow, and researched IndexedDB durability. They returned read-only findings and module proposals. The lead implemented and integrated the proposals because filesystem write confinement was shared. An independent reviewer checked runtime fidelity, scope and durability. Findings fixed include preserving UTF-8 BOMs, retaining unreadable storage, clearing empty-graph selection, restoring keyboard focus and limiting click suppression after a drag.

## Acceptance

| Check | Result |
| --- | --- |
| Standalone syntax check and static build | PASS |
| Domain and compatibility tests | PASS, seven cases |
| Pinned parser and reducer | PASS, original and modified exports, both decisions, ending, stale command guard and replay |
| Pinned mock generator | PASS, 373 nodes, 4,096 routes, canonical generator digest reproduced in memory |
| Browser writer journey | PASS, create, pointer-port connect, target picker, type, undo/redo, diagnose, repair, play, compare, export and reimport |
| Browser draft durability | PASS, reload, two-tab conflict and reload of committed draft, forced transaction abort, simulated quota failure and retry |
| Browser scale | PASS, 100, 500 and 2,000-node chains |
| Visual verification | PASS, application screenshots, port drag and panel resize frames, graph, script, diagnostics, A/B preview, export and 1024px inspector |
| Scope | CLEAN_SCOPE for visible worktrees. Full Session A scope UNKNOWN |
| Static type check beyond JavaScript syntax, native IME composition with a system IME, real disk quota exhaustion and other browser engines | NOT RUN |

The compatibility harness reads the pinned graph source (Git blob `82f050fc18dfc1f580a4447712c2941c8e51b6d3`), type-strips it and loads it with the pinned checkout's installed Zod. The mock harness intercepts the committed generator's output in memory. Browser fixture outputs are separate test files.

## Integration

Review the isolated checkout, run the checks above and integrate only `tools/scriptorium/` after the Session A review. The source ZIP preserves paths from the worktree root. It excludes browser profiles, generated build output, node_modules and local evidence. The working copy is left uncommitted for review. Root scripts need no editor integration. Open the tool with its own origin and retain the runtime parser as the authority when that contract changes.

Current boundaries include a single active local draft and one previous committed version, one scene outline with kind filtering, literal find/replace scoped to dialogue, basic metadata linking and a bounded boolean simulation. Detailed asset playback, game saves and live Skill Library integration are outside the delivered workflow. Large-file timings are for synthetic chains, not a dense production graph.
