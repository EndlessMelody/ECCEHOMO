# ADR · Foundation core and Extension SDK v1

Status is implemented for the reviewed local catalog. The SDK artifact is 1.0.0 and the public protocol major is 1. The project and ECCEHOMO graph schemas remain independently versioned at 1.

## Reuse, adapt, add

| Existing concern | Decision | Implementation |
| --- | --- | --- |
| IndexedDB drafts, previous revision and concurrent-tab CAS | Reuse | Keep the existing active record, optimistic revision and recovery flow |
| Graph editor, text inputs, IME guard, history, playtest and export | Reuse | The existing editor is the only graph writer. Optional analysis stays outside gameplay exports |
| In-memory project state and commands | Adapt | Document snapshots project trusted data into a bounded read-only JSON surface. A content version lives beside the existing persisted revision. A reviewed proposal uses the existing undo transition |
| Explorer, center views, inspector and diagnostics | Adapt | Per-project geometry and dock preferences, shared logical commands, sidecar search, declarative extensions, and graph focus |
| Optional lifecycle and expensive analysis | Add | Static approved catalog, lazy activation, one bounded worker scheduler, cancellation, timeouts and current-run checks |
| Agent analysis | Add | Provider-neutral scoped input through an explicit offline fixture command. The fixture can request a reviewed edit |
| External development | Add | Versioned SDK ZIP, public declarations, schema, worker protocol fixtures, starter ZIP and independent packaged consumer |

## Document and extension ownership

An existing project acquires a stable local identity on load. New imports receive a new identity unless the portable project carries one. The graph uses a single document ID scoped to that project. Every accepted content transition advances the content version, including import, undo, redo and preview checkpoint changes. Graph positions, viewport and dock state are UI preferences and have their own save path. Project export still preserves portable geometry.

The runtime graph is the existing ECCEHOMO object. A project may carry opaque, namespaced extension sidecars, including versions unknown to this host. Core export and the pinned parser have the final say on engine eligibility. Module finding severity cannot veto export. Modules receive snapshots only through declared and approved capabilities. Optional assembly is a static B-owned registration and never resolves executable names from a draft.

The show/open/close path is host-owned and uses native buttons, labels, text nodes and dialogs. Optional modules provide command IDs and bounded declarative data. Inline DOM or framework-dependent views are outside API v1. The host supports one active optional dock at a time, alongside the built-in panels and center views. Writing, Narrative and Debugging presets are surfaced as Soạn thảo, Kịch bản and Gỡ lỗi.

Worker requests use an explicit version, per-job identity and bounded JSON. The main host binds publication and approval to the exact issued run and verifies the project, document, content version and canonical input fingerprint again. Supersession, edit, unload and cancellation revoke authority. The canonical fingerprint is a non-cryptographic drift indicator. It is paired with host-issued identity and version checks. In-process code is trusted, and workers provide responsiveness. Reviewed artifacts are a prerequisite for integration.

Preferences use local validated stores separate from draft records. Unreadable preference payloads fall back to safe defaults and retain a backup when the browser permits. User-wide module disable and low-effects settings, per-project layout and module setting namespaces are separate concerns. Safe Mode opens through the same origin and reads the same draft while ignoring optional activation. It leaves the normal dock selection available for the next normal load.

## References and design adaptation

- VS Code's contribution and activation docs separate metadata discovery from execution. SCRIPTORIUM adopts namespaced IDs, lazy activation, declarative panels and a searchable command palette. It keeps a static reviewed catalog. The official interaction imagery links were available as references, while local ECCEHOMO and SCRIPTORIUM screenshots supplied the visually inspected design evidence. [Activation events](https://code.visualstudio.com/api/references/activation-events) · [Contribution points](https://code.visualstudio.com/api/references/contribution-points) · [Workbench UI and screenshots](https://code.visualstudio.com/docs/editing/getting-started/userinterface)
- Accessible dialogs and splitters informed deterministic focus, keyboard sizing, labels and restore controls. The APG splitter article notes its example review remains open. Native DOM supplies keyboard behavior in menus and ordinary buttons. [Dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [Splitter pattern](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/) · [Tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)
- Worker messages use structured cloning. The job pool adds protocol validation, throttled progress and explicit termination. [Worker.postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage) · [Worker.terminate](https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate)
- The standalone ES module build already satisfies the editor's runtime and deployment needs. It keeps its Node loopback preview and package-local build. The module body and worker stay out of the startup request list until activation.
