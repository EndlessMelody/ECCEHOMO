# Module-owner handoff · Extension SDK v1

The copy-ready integration input is `scriptorium-extension-sdk-v1.zip`, SHA-256 `792a2b53ceac6dd3a288cebe69b45574b57624062be87675d5fefa8ac5f3ea18`. The package name is `@scriptorium/extension-sdk`, version 1.0.0. The standalone starter includes the matching SDK, manifest and fixture harness. Allowed runtime imports are the public SDK entry and the module's own files. A worker may import the same SDK entry and call `serveJob`. No root alias or live IDE server is needed during consumer development.

Copy a reviewed module manifest and code into B's package only through the B owner's normal development workflow. Request one static catalog registration. Provide a lazy entry loader, a permission approval list, and a static mapping from declared job names to reviewed local worker URLs. The host validates API major, IDs, activation events, capabilities and required dependencies. A valid compatible module remains unloaded until an owned command or view activates it.

## Run format

A snapshot has `projectId`, `documentId`, `contentVersion`, `persistedRevision`, `graph`, `sidecars` and optional `settings`. A worker receives the explicit JSON payload selected by the module and a v1 envelope. Every result has the originating module, frozen project/document version, deterministic input fingerprint and unique run ID in the host's result wrapper. Return the exact issued run identity to the context when publishing. Handle errors `API_VERSION`, `BAD_MANIFEST`, `BAD_PAYLOAD`, `CAPABILITY_DENIED`, `DISABLED`, `DEPENDENCY_UNAVAILABLE`, `DEPENDENCY_CYCLE`, `INACTIVE`, `JOB_DENIED`, `STALE` and `PRECONDITION`. Cancellation uses `AbortError`; job deadlines use `TimeoutError`.

## Contract-test peers

- Oraculum can receive a frozen graph, seed, sidecar inputs and a reviewed run request. Keep topology, condition satisfiability and policy frequency distinct in summaries. Late and canceled advice cannot publish. There is no production condition-solver integration.
- Persona and Mundus can resolve stable references inside an explicitly read snapshot and return reviewable edits or backlinks. Remove the module and the portable project still retains opaque sidecars, including unknown newer versions.
- Nexus and Veritas can use a location-based result, owned findings and the focus API. Navigation has no write permission.
- Consilium and Skills can accept a user-selected, validated catalog snapshot in a future reviewed adapter. There is no startup catalog read.
- Scaena, Ars and Sonus can interpret opaque asset descriptors in a future reviewed adapter. A descriptor URL is data and the fixture does not fetch it. Release preview resources in disposal.

All peers above are local contract fixtures. Real integration requires a separately reviewed compatible artifact from the owner.

## Compatibility run

```powershell
npm test
npm run build
```

These commands apply inside the unpacked starter with Node 24. For the IDE use `npm run check`, `npm run check:types`, `npm test`, `npm run build`, `npm run e2e` and `npm run e2e:foundation`. The type and browser harness read the existing local compiler and browser automation from `SCRIPTORIUM_REFERENCE_DEPS`. The runtime package requires no dependency install. See the package README for the environment variables.

Expect 6 reachable nodes, 2 decision paths, 1 shared line at `m1.0`, and 1 distinct ending at `end` from Route Probe on the non-canon supplied graph. The independently authored Inventory view expects line 4, choice 1 and end 1 on that same graph. Applying an offline-fixture proposal requires writer review and enters existing history once.
