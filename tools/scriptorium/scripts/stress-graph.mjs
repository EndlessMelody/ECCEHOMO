// Usage: node scripts/stress-graph.mjs [nodes=20000] [seed=42017] [out]
import {mkdirSync, writeFileSync} from 'node:fs'
import {dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {stressGraph} from '../src/dev/stress.mjs'

const count = Number(process.argv[2] ?? 20000), seed = Number(process.argv[3] ?? 42017)
const out = resolve(process.argv[4] ?? resolve(dirname(fileURLToPath(import.meta.url)), '../artifacts/stress-' + count + '.graph.json'))
const graph = stressGraph(count, seed)
mkdirSync(dirname(out), {recursive: true})
writeFileSync(out, JSON.stringify(graph))
console.log({out, nodes: Object.keys(graph.nodes).length})
