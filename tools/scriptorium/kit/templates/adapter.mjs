import {checkedJSON} from '../sdk/index.mjs'

export function adaptSnapshot(snapshot) {
  return checkedJSON({
    kinds:Object.values(snapshot.graph.nodes).map(node=>node.kind),
  })
}
