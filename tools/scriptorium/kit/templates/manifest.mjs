import {validateManifest} from '../sdk/index.mjs'
import data from './manifest.json' with {type:'json'}
export const manifest = validateManifest(data)
export default manifest
