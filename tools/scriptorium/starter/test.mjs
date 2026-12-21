import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {validateManifest,immutableJSON} from './sdk/index.mjs'
import {manifest} from './extension/manifest.mjs'
import {activate} from './extension/entry.mjs'

test('starter uses only the distributed SDK and a non-canon fixture',async()=>{
  const graph=JSON.parse(await readFile(new URL('./fixture.graph.json',import.meta.url),'utf8'))
  const registrations=new Map()
  const register=(id,handler)=>{
    registrations.set(id,handler)
    return {dispose:()=>registrations.delete(id)}
  }
  assert.deepEqual(validateManifest(manifest),manifest)
  const lifecycle=await activate({snapshot:()=>immutableJSON({graph}),registerCommand:register,registerView:register})
  assert.equal(registrations.get('starter.outline.show')(),6)
  assert.equal(registrations.get('starter.outline.panel')().rows[0].node,'m0.0')
  lifecycle.dispose()
  assert.equal(registrations.size,0)
})
