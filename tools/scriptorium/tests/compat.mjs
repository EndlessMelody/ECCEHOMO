import {execFileSync,spawnSync} from 'node:child_process'
import {stripTypeScriptTypes} from 'node:module'
import {createRequire} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const root = process.env.SCRIPTORIUM_REFERENCE_REPO
const packageDir = fileURLToPath(new URL('../',import.meta.url))
export const pin='7169d9ce7c898590dc84c9beca81ce2f455b6d79'
const git=(...args)=>execFileSync('git',['--no-optional-locks','-C',root,...args],{encoding:'utf8'})
export const hasPin = Boolean(root && spawnSync('git',['--no-optional-locks','-C',root,'cat-file','-e',pin+'^{commit}'],{stdio:'ignore'}).status===0)
const source = name => git('show',pin+':'+name)
const data = text => 'data:text/javascript;base64,'+Buffer.from(text).toString('base64')
export function dependency(name) {
  const dependencyRoot=process.env.SCRIPTORIUM_REFERENCE_DEPS??packageDir
  return createRequire(resolve(dependencyRoot,'package.json')).resolve(name)
}
export async function pinnedParser() {
  if(git('rev-parse',pin+':src/contracts/graph.ts').trim()!=='82f050fc18dfc1f580a4447712c2941c8e51b6d3')throw Error('Pinned graph blob changed')
  return import(data(stripTypeScriptTypes(source('src/contracts/graph.ts')).replace("'zod'",JSON.stringify(pathToFileURL(dependency('zod')).href))))
}
export async function pinnedRuntime() {
  const replay=data(stripTypeScriptTypes(source('src/engine/replay.ts')))
  return import(data(stripTypeScriptTypes(source('src/engine/reduce.ts')).replace("'./replay'",JSON.stringify(replay))))
}
export async function pinnedMock() {
  let bytes
  const mock=source('scripts/mock.mjs').replace("import {mkdirSync, writeFileSync} from 'node:fs'","const mkdirSync = () => {}; const writeFileSync = (_, json) => captured(json)")
  const run=await import(data('export default function(captured) {\n'+mock.replace(/^(import .+)$/gm,'').replace('process.argv[2] ?? 42017','42017')+'\n}\nimport assert from "node:assert/strict"; import {createHash} from "node:crypto"'))
  run.default(json=>bytes=json)
  return bytes
}
