# SCRIPTORIUM Extension Author Kit v1

Node 24 runs the kit without installing packages. Start inside the extracted kit.

```text
node cli.mjs create local.inventory --name "Inventory"
node cli.mjs dev local.inventory
node cli.mjs validate local.inventory
node cli.mjs test local.inventory
node cli.mjs package local.inventory
```

`dev` watches the scaffold's Node fixture tests. Use `--once` for a single run. The kit never starts the IDE or opens a network port. Its fixture is a small non-canon schema-1 graph.

The generated workspace is inside `artifacts/extension-workspaces/`. Edit `extension/manifest.json`, `extension/entry.mjs` and the extension's own files. The manifest wrapper is directly importable by an owner-reviewed static catalog. The sample module uses a pure inventory service and an adapter that builds an explicit bounded job payload from a frozen graph snapshot. A real Node worker exercises the same v1 messages as the browser worker.

`package` validates the manifest and source layout, runs the fixture tests, then writes a portable source directory and ZIP under `artifacts/extension-packages/`. The generator never overwrites existing output. Bump the semantic version for a new reviewed package or use a fresh workspace. The frozen SDK is copied without edits. Each bundle contains a copy-ready catalog example for human review. The generator does not register the extension.

An author may run only code they own or have reviewed. `validate` reads the data-only manifest and checks module syntax. `test`, `dev` and `package` execute the local author-controlled fixture harness. The host still requires its own owner-approved static catalog registration and permissions.
