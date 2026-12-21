# Extension Starter

The release archive includes the frozen SDK in `sdk/`, a non-canon six-node graph, an extension and a fixture harness. Extract the archive to a dedicated directory and run `npm test` and `npm run build` on Node 24. These tasks use no downloads, services or ancestor dependencies.

1. Change the manifest ID and all contribution IDs together. Declare permissions for the smallest set of required host calls.
2. Keep entry and worker imports on the public SDK. The starter registers a read-only command and a declarative, navigable view.
3. Develop against fixture data. Run the harness to confirm registration, outputs and disposal. Add a negative case for each new capability.
4. Submit the files and manifest for static catalog review. The IDE owner adds an entry with `manifest`, `approved`, lazy `load` and a reviewed `workers` map when relevant. The host cannot learn executable locations from project JSON.

Example approved registration after placing the extension files alongside an SDK directory:

```js
import {manifest} from './extension/manifest.mjs'
export const entry = {
  manifest,
  approved: ['narrative.read','navigation.focus'],
  load: () => import('./extension/entry.mjs')
}
```

The sample command returns 6. Route Probe, the separate bundled reference module, finds 6 reachable nodes, 2 paths, 1 shared line and 1 distinct end. The starter is independent of Route Probe. See the included SDK author guide for proposals, worker identity, versioning and typed errors.
