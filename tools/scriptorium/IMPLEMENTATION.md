# SCRIPTORIUM implementation manifest

- Source checkout D:/ECCEHOMO/eccehomo-p001. Source branch feat/p-005-living-cathedral. Base 7169d9ce7c898590dc84c9beca81ce2f455b6d79.
- Worktree D:/ECCEHOMO/eccehomo-scriptorium-7169d9c-b1. Branch feat/scriptorium-7169d9c-b1. Shared Git directory D:/ECCEHOMO/eccehomo/.git.
- Original checkout D:/ECCEHOMO/eccehomo is on feat/obsidian-vault at 7c9211640d79cae33f75e7fabdab1e27c662d483. The P-005 worktree has the committed Phase IV runtime and visible Skills work in progress. Its local changes, including game UI, runtime, tests, design preview, docs/skills and tools, are excluded from implementation inputs. Screenshots in design-preview are read-only reference files.
- Toolchain Node 24.22.3, npm 11.6.0, Git 2.51.0.windows.1. Standalone zero-dependency browser ES modules, native SVG, IndexedDB, Node static preview. No root build or install.
- Scope before writes: CLEAN_SCOPE against both visible checkouts. Session A's full scope is unknown.
- R1/R3 runtime contract and performance: contract. R2/R5 visual and writer workflow: ux. R4 persistence: durability. Lead owns all files. Agents provide read-only findings and code proposals because this runtime does not enforce per-agent write confinement.
- Frozen module interfaces: domain validate(graph) returns issues/edges/ending witnesses/count/cyclic. library openLibrary() exposes read/save/close. preview mountPreview(host,{graph,start,trail,onLocate}) renders isolated playtest. Runtime graph is nested in a versioned portable project. Editor state is in memory.
- Build complete. Core edit/connect/validate/play/save/recover/export, portable projects and basic editorial sidecars are implemented. Visual QA and fresh contract/durability QA completed; fixes cover transient camera selection, field focus, pending connection cancellation, prior-draft recovery and byte-preserving UTF-8 import.
- Acceptance contains seven passing local/compatibility cases and a passing Chromium writer journey with real runtime reparse, storage conflict and abort/quota simulation, visual captures and stress at 100/500/2000 nodes.
- Source remains uncommitted and scoped to tools/scriptorium. Start from [README.md](README.md) and [docs/verification.md](docs/verification.md). Local artifacts contain HANDOFF.md, source ZIP, scope snapshots, logs and the final browser run browser-1797597346238.
- Next action is owner review of the isolated tool and later integration alongside Session A after both scopes are reviewed.

## Foundation expansion

Resumed the same worktree with the original source left uncommitted. No second preview server or project database was created. See [the completed ownership ledger](docs/foundation-ownership.md), [architecture decision](docs/foundation-adr.md) and [copy-ready SDK handoff](docs/foundation-handoff.md).

Foundation integrates the original editor with a namespaced command registry, persisted docks and geometry, detached versioned snapshots, owner diagnostics, reviewed transactions, bounded workers and an offline proposal fixture. SDK API major 1 and the independent consumer were frozen against the versioned SDK archive. Core writer acceptance and the independent consumer have separate automated browser evidence. Simulated peers remain contract fixtures. The human-facing local report is `artifacts/FOUNDATION-HANDOFF.md`.


## Renaissance expansion

The original 65-file implementation was archived and checked byte-for-byte before working on B2. No SDK v1.0.0 bytes changed. Renaissance adds a per-project tab workbench, local project archive and templates, full-page extension management, themed UI and development tooling. The same active IndexedDB key and compare-and-swap contract remain in use. Manually imported portable projects receive a separate identity to prevent an older copy from replacing a newer archived project.

The independent consumer and B2 acceptance use disposable browser profiles and a reviewed test-only catalog addition. See [Renaissance ownership](docs/renaissance-ownership.md), [compatibility and recovery](docs/renaissance-compatibility.md) and the package-local `artifacts/RENAISSANCE-HANDOFF.md` for test evidence and artifacts.
