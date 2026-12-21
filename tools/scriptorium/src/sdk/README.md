# SCRIPTORIUM Extension SDK 1.0.0

The package works with Node 24 or browser ES modules. An extension consumes the public entry and operates through its supplied context. Its manifest is data. The IDE owner approves reviewed code and worker URLs in one static catalog. Draft files cannot install code. In-process JavaScript is trusted. Capabilities protect the supplied API surface and workers isolate scheduling.

Validate a manifest with `validateManifest(value)` before registration. The JSON Schema provides shape checks. The runtime also checks namespace ownership, activation references, unique contribution IDs and declared worker permissions. API major 1 is separate from semantic module version, portable project version 1 and ECCEHOMO graph schema 1.

Use `defineExtension(context => …)` to register contributed commands and views on activation. Snapshot values are immutable. Request a job using its registered local name, then pass the exact run identity returned by the host to `publish` or `propose`. A serialized copy is useful for logs and worker messages. Publication and acceptance use the host-issued live token. The content version monotonically advances even if undo produces identical content. Canonical serialization sorts record keys and preserves array order. The input fingerprint detects accidental drift together with the project/document/version tuple. It is not an authentication signature.

The host renders view models using text nodes and owned commands. Use `focus({node,field})` for a location or include node/field in a view row. Module edits are limited to reviewed `setLine` and `connect` proposals. The editor shows before and after and applies an accepted proposal in one existing history transaction. Runtime export remains governed by the host's graph validator.

Run your tests in a clean directory with the unpacked `sdk` directory and a fixture. Use `import {validateManifest} from './sdk/index.mjs'` or place the SDK under the package manager's local resolution path and import `@scriptorium/extension-sdk`. The companion starter includes a runnable fixture harness that needs no IDE server.

Common errors include `API_VERSION`, `BAD_MANIFEST`, `BAD_PAYLOAD`, `CAPABILITY_DENIED`, `DEPENDENCY_UNAVAILABLE`, `DEPENDENCY_CYCLE`, `DISABLED`, `JOB_DENIED`, `INACTIVE`, `STALE` and `PRECONDITION`. Worker cancellation rejects with `AbortError`; queue or processing timeouts reject with `TimeoutError`. Dispose activation resources when the host calls the returned disposable. Module-created async work should be abortable.

Additive changes to API v1 must retain existing consumers and protocol fixtures. Breaking changes require a new major, an explicit host compatibility decision and migration notes.
