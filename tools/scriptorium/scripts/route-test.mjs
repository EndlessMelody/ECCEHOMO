// CI route tests for a runtime graph or a Scriptorium project:
//   npm run test:routes -- path/to/graph.json [--max-steps 5000]
// Exit code 1 when a test fails.
import {readFile} from 'node:fs/promises'
import {routeTests} from '../src/studio/qa.mjs'

const args = process.argv.slice(2)
const file = args.find(arg => !arg.startsWith('--'))
const at = args.indexOf('--max-steps')
const maxSteps = at >= 0 ? Number(args[at+1]) : 5000
if (!file || !Number.isFinite(maxSteps)) {
  console.error('Usage: npm run test:routes -- <graph.json | project.scriptorium.json> [--max-steps N]')
  process.exit(2)
}
const input = JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''))
const graph = input?.project === 'scriptorium' ? input.graph : input
const report = routeTests(graph,{maxSteps})
for (const test of report.results) {
  console.log((test.ok ? '✓ ' : '✗ ')+test.label+' · '+test.detail)
  if (!test.ok && test.nodes.length) console.log('    '+test.nodes.slice(0,10).join(', ')+(test.nodes.length > 10 ? ', …' : ''))
}
console.log(report.ok ? 'PASS route tests' : 'FAIL route tests')
process.exit(report.ok ? 0 : 1)
