# Extension SDK compatibility

SDK artifact 1.0.0 remains byte-identical with SHA-256 792a2b53ceac6dd3a288cebe69b45574b57624062be87675d5fefa8ac5f3ea18. The original starter archive remains unchanged. Author Kit v1 and the optional DOM adapter 1.0.0 are separate packages. Neither changes the public SDK contract.

| API area | B2 change | Verification |
| --- | --- | --- |
| Manifest | Reviewed static manifest validation retained. Manager inspects metadata before activation | Original SDK manifest fixtures and standalone kit checks |
| Lifecycle | Manager reuses disable, enable and activate for restart | Activation failure, recovery, cleanup and twenty Foundation lifecycle repetitions |
| Commands | Reviewed owned commands remain available in the palette | Original consumer, Route Probe and independent kit consumer |
| Events | Existing bounded document change delivery and unsubscribe remain | Lifecycle and prior listener tests |
| Views | Existing declarative view model and dock behavior retained | Original and new independent extension views through temporary reviewed catalog entries |
| Diagnostics | Host-owned findings stay revision-scoped | Foundation stale-run and focus tests |
| Document snapshots | Same immutable graph and sidecar shape. Hub adds fresh project identities on project creation | Pinned runtime and compatibility tests |
| Permissions | Manifest declaration and static approval intersection retained | Host denial, safe mode and manager grants view |
| Worker jobs | Same local reviewed URLs and v1 envelopes | Real Chromium worker, fake worker timeouts and standalone Node worker |
| Navigation | Existing field/node focus path retained | Browser deep-link and tab navigation tests |
| Settings | Existing namespaces retained. Themes are host preferences | SDK settings tests and theme persistence surface |
| Proposals | Same review flow and atomic setLine/connect edits | Stale, accepted and rejected Foundation cases |
| Errors | Typed SDK errors remain. Manager reports activation state and failure | Host validation and browser fixture failure recovery |

## Adapter readiness

| Adapter | Reviewed direction for a future artifact | Current evidence |
| --- | --- | --- |
| Oraculum | Immutable graph and sidecars, seed, progress, cancellation and revision-tagged structural/simulation findings | Route worker and local fixtures only |
| Persona | Stable IDs, character/knowledge details and relation references in opaque sidecars. Reviewed sidecar writes require a future compatible proposal contract | Built-in non-canon character fixture and unknown-version sidecar round-trip |
| Mundus | Lore IDs, backlinks and canon status in namespaced sidecars | Local metadata fixtures |
| Nexus | Read dependencies and publish impact findings; current focus supports the active document | Current-graph deep link only |
| Veritas | Local debug snapshot, conditions and execution trace as bounded data | Foundation diagnostic and simulation fixtures |
| Consilium | Explicit provider-neutral requests, cancellable jobs, reviewed proposals and opaque source evidence IDs | Offline fixture and existing gateway |

The production sibling artifacts are pending separate review. No sibling implementation is imported or registered. Cross-document navigation and sidecar writes would need their own approved additive SDK revision.

## Migration and recovery

Create and reopen projects through the Hub. The store still uses the same database version and active record. B2 adds archived projects as records keyed by stable project ID in that same object store. The old active record is archived and the new active pointer is written in one IndexedDB transaction. Its revision remains a compare-and-swap guard across tabs. Older active drafts load without conversion. Incompatible records remain available through existing recovery/export. There is no destructive migration.

Use the pre-B2 recovery ZIP to inspect or rebuild the previous workspace in an isolated folder. Verify its SHA-256 and contents before using it. It contains source only. Export portable project JSON separately from the running editor to preserve that browser's drafts. Keep the prior artifact, base branch and preview data intact while inspecting recovery.
