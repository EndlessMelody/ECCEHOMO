# Extension Author Kit v1

The Author Kit is a portable Node 24 workspace generator and fixture harness. It ships an immutable copy of Extension SDK 1.0.0. It does not install dependencies, start the IDE or register an extension.

From the IDE package:

```sh
npm run extension:create -- example
npm run extension:dev -- example --once
npm run extension:validate -- example
npm run extension:test -- example
npm run extension:package -- example
```

From an extracted Author Kit, replace each npm command with `node cli.mjs <operation> example`. Without `--once`, dev watches the local fixture harness. Two-part or longer module IDs are accepted directly; a simple ID receives a local namespace. Paths are checked against the dedicated extension workspace. The generator refuses existing outputs.

The scaffold contains a manifest, activation, commands, a declarative view, an adapter selecting a bounded snapshot payload, a pure service, an SDK worker and a non-canon fixture. Integration tests run the real v1 worker envelope in Node. Validate checks manifest data and syntax. Test, dev and package execute the reviewed local scaffold. Package runs the fixture tests again and writes a review candidate plus the ZIP under the package-local output directory.

Keep capabilities explicit and provide the ZIP, SHA-256, compatibility notes and fixture assertions to the owner. Use the emitted `review-candidate.mjs` as the source for static catalog review. Executable activation and worker URLs come only from a reviewed registration. A draft or a manifest cannot install a module. The generated SDK copy is for standalone testing. The host API at registration still comes from the matching SDK-compatible host.

The independent Renaissance consumer `local.scenebalance@1.0.0` was created from the extracted kit by a separate developer. Its fixture and worker tests passed before and after extracting its own ZIP. The actual sample shows 67% dialogue (4 of 6 nodes) through a single disposable catalog registration. The production catalog retains its original two approved modules.

[Compatibility and migration](renaissance-compatibility.md) · [Architecture and ownership](renaissance-ownership.md)
