import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Worker} from 'node:worker_threads'
import {immutableJSON,validateManifest} from '../sdk/index.mjs'
import {manifest} from './manifest.mjs'
import {activate} from './entry.mjs'
import {adaptSnapshot} from './adapter.mjs'
import {summarize} from './service.mjs'

test('extension adapter, service, declarative view and real worker share the fixture contract',async()=>{
  const graph = JSON.parse(await readFile(new URL('../fixture.graph.json',import.meta.url),'utf8'))
  const fixture=immutableJSON({projectId:'sample',documentId:'scene',contentVersion:1,persistedRevision:0,graph,sidecars:{}})
  const expected={total:6,line:4,choice:1,end:1}
  assert.deepEqual(validateManifest(manifest),manifest)
  assert.deepEqual(summarize(adaptSnapshot(fixture)),expected)
  const commands=new Map(),views=new Map(),seen=[]
  const register=(map,id,handler)=>{
    map.set(id,handler)
    return {dispose:()=>map.delete(id)}
  }
  const extension=activate({
    snapshot:()=>fixture,
    registerCommand:(...args)=>register(commands,...args),
    registerView:(...args)=>register(views,...args),
    async run(name,payload){
      assert.equal(name,'inventory')
      assert.deepEqual(Object.keys(payload),['kinds'])
      const worker = new Worker(new URL('./workers/inventory.mjs',import.meta.url))
      try {
        return await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Fixture worker timed out.')),5000)
          worker.once('error',error=>{clearTimeout(timer);reject(error)})
          worker.on('message',message=>{
            if(message.v!==1 || message.id!=='fixture:inventory') {
              clearTimeout(timer);reject(Error('Invalid fixture response.'));return
            }
            if(message.type==='progress')seen.push(message.value)
            else {
              clearTimeout(timer)
              if(message.type==='result')resolve({value:message.value})
              else reject(Error(String(message.value)))
            }
          })
          worker.postMessage({v:1,id:'fixture:inventory',payload})
        })
      } finally { await worker.terminate() }
    },
  })
  const view=views.get(manifest.contributes.views[0].id)()
  assert.equal(view.text,'Total nodes: 6')
  assert.equal(view.actions[0].command,manifest.contributes.commands[0].id)
  assert.deepEqual(await commands.get(manifest.contributes.commands[0].id)(),expected)
  assert.deepEqual(seen,[.5])
  assert.equal(Object.isFrozen(fixture.graph.nodes),true)
  extension.dispose()
  assert.deepEqual([commands.size,views.size],[0,0])
})
