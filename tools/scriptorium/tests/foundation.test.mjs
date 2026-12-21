import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fingerprint,validateManifest,checkedJSON,immutableJSON,serveJob} from '../src/sdk/index.mjs'
import {analyze} from '../src/extensions/route/analyze.mjs'
import {routeManifest} from '../src/extensions/route/manifest.mjs'
import {applyEdits,createCommands,createPreferences,searchSidecars} from '../src/foundation/services.mjs'
import {createAgentGateway,offlineFixture} from '../src/foundation/gateway.mjs'

const graph=JSON.parse(await readFile(new URL('../assets/sample.graph.json',import.meta.url),'utf8'))
test('public manifest, schema enumeration, unsupported major, unknown capability and duplicate identifier',async()=>{
  const schema=JSON.parse(await readFile(new URL('../src/sdk/manifest.schema.json',import.meta.url),'utf8'))
  assert.deepEqual(validateManifest(routeManifest),routeManifest)
  assert.ok(routeManifest.capabilities.every(cap=>schema.properties.capabilities.items.enum.includes(cap)))
  assert.throws(()=>validateManifest({...routeManifest,apiVersion:2}),{code:'API_VERSION'})
  assert.throws(()=>validateManifest({...routeManifest,capabilities:['disk.write']}),{code:'CAPABILITY'})
  const copy=structuredClone(routeManifest)
  copy.contributes.views.push(copy.contributes.views[0])
  assert.throws(()=>validateManifest(copy),{code:'DUPLICATE_ID'})
})
test('snapshot JSON immutability, canonical key order and ordered decision fingerprints',()=>{
  const left={graph,settings:{seed:graph.seed}}
  const right={settings:left.settings,graph}
  assert.equal(fingerprint(left),fingerprint(right))
  const reverse=structuredClone(left)
  reverse.graph.nodes.q0.options.reverse()
  assert.notEqual(fingerprint(left),fingerprint(reverse))
  const frozen=immutableJSON(left)
  assert.throws(()=>{frozen.graph.nodes.q0.options[0].next='fake'},TypeError)
  assert.equal(graph.nodes.q0.options[0].next,'a0.0')
  for(const value of [undefined,{x:Infinity},{x:()=>{}},[,,1],new Map()])assert.throws(()=>checkedJSON(value),{code:'BAD_PAYLOAD'})
})
test('Route Probe sample, invalid draft and cycles',()=>{
  const result=analyze({graph})
  assert.deepEqual([result.reachable,result.paths,result.joins,result.endings],[6,'2',['m1.0'],['end']])
  const cycle=structuredClone(graph)
  cycle.nodes['m1.0'].next='q0'
  assert.equal(analyze({graph:cycle}).paths,null)
  cycle.nodes['m1.0'].next='unavailable'
  assert.equal(analyze({graph:cycle}).findings[0].code,'ROUTE_LINK')
})
test('proposal batch is atomic; invalid target, duplicate field and replay leave input unchanged',()=>{
  const original=graph.nodes['m0.0'].text
  const edit={kind:'setLine',node:'m0.0',field:'text',value:'Đường vòng.'}
  const next=applyEdits(graph,[edit,{kind:'connect',node:'q0',optionId:'a',target:'b0.0'}])
  assert.equal(next.nodes['m0.0'].text,'Đường vòng.')
  assert.equal(next.nodes.q0.options[0].next,'b0.0')
  assert.throws(()=>applyEdits(graph,[edit,{kind:'connect',node:'q0',optionId:'a',target:'missing'}]),{code:'PRECONDITION'})
  assert.throws(()=>applyEdits(graph,[edit,edit]),{code:'PRECONDITION'})
  assert.equal(graph.nodes['m0.0'].text,original)
})
test('command collisions, context and IME',()=>{
  const commands=createCommands()
  let invocations=0
  commands.register({id:'core.undo',title:'Undo',key:'mod+z',run:()=>invocations++})
  assert.throws(()=>commands.register({id:'core.duplicate',title:'Trùng',key:'mod+z',run(){}}),{code:'DUPLICATE_ID'})
  const event={key:'z',ctrlKey:true,preventDefault(){}}
  assert.equal(commands.shortcut({...event,isComposing:true},{editable:false}),false)
  assert.equal(commands.shortcut(event,{editable:true}),false)
  assert.equal(commands.shortcut(event,{editable:false}),true)
  assert.equal(invocations,1)
})
test('versioned prefs, unknown sidecars, backup fallback and search',()=>{
  const memory=new Map([['eccehomo:scriptorium:v1:foundation','{"version":7}']])
  const settings=createPreferences({getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)})
  assert.equal(memory.get('eccehomo:scriptorium:v1:foundation:backup'),'{"version":7}')
  assert.equal(settings.lowEffects(),false)
  settings.set('module.example','view',{zoom:2})
  assert.deepEqual(settings.get('module.example','view'),{zoom:2})
  assert.deepEqual(searchSidecars({notes:{'m1.0':'Giữ chìa khóa'},editorial:[],checkpoints:[]},'chìa').map(row=>row.node),['m1.0'])
})
test('offline fixture gateway, explicit scope and cancellation',async()=>{
  const gateway=createAgentGateway({fixture:offlineFixture})
  const request={intent:'reviewLine',location:{node:'m0.0'},line:{text:'Xin chào  '}}
  const result=await gateway.run('fixture',request)
  assert.equal(result.edits[0].value,'Xin chào')
  await assert.rejects(gateway.run('missing',request),{code:'UNAVAILABLE'})
  await assert.rejects(gateway.run('fixture',request,{signal:AbortSignal.abort()}),{name:'AbortError'})
  await assert.rejects(gateway.run('fixture',{intent:'upload'}),{code:'BAD_PAYLOAD'})
})
test('worker fixture envelopes acknowledge only one reviewed invocation',async()=>{
  const wire=[]
  const listeners=new Map()
  const endpoint={postMessage:value=>wire.push(value),addEventListener:(kind,fn)=>listeners.set(kind,fn),removeEventListener:kind=>listeners.delete(kind)}
  const job=serveJob((payload,progress)=>{progress(.5);return {seed:payload.seed}},endpoint)
  await listeners.get('message')({data:{v:9,id:'bad',payload:{seed:0}}})
  await listeners.get('message')({data:{v:1,id:'ok',payload:{seed:1}}})
  await listeners.get('message')({data:{v:1,id:'late',payload:{seed:2}}})
  assert.deepEqual(wire.map(item=>[item.id,item.type]),[['ok','progress'],['ok','result']])
  job.dispose()
  assert.equal(listeners.size,0)
})

test('a throwing view is isolated and its notifications do not cause refresh loops',async()=>{
  const {createWorkbench}=await import('../src/foundation/workbench.mjs')
  const location=globalThis.location
  globalThis.location={search:''}
  try {
    let workbench,calls=0,closed=0,message
    workbench=createWorkbench({
      host:{views:()=>[{id:'example.bad.view',enabled:true,dock:'right'}],
        async openView(){if(++calls<10)workbench.later();throw Error('Render failed')}},
      workspace:{closeView(){closed++}},note:text=>{message=text}
    })
    await workbench.open('example.bad.view')
    await Promise.resolve()
    assert.equal(calls,1)
    assert.equal(closed,1)
    assert.match(message,/Render failed/)
  } finally {
    if(location===undefined)delete globalThis.location
    else globalThis.location=location
  }
})

test('peer contract fixtures remain non-canon and opaque newer sidecars survive a project round trip',async()=>{
  const fixture=JSON.parse(await readFile(new URL('./fixtures/peer-contracts.json',import.meta.url),'utf8'))
  assert.equal(fixture.status,'non-canon contract tests only')
  assert.equal(fixture.consilium.startupReads,0)
  assert.equal(fixture.scaenaArsSonus.networkRequests,0)
  const {makeProject,importProject,runtimeText}=await import('../src/domain/project.mjs')
  const project=makeProject(graph,'Contract fixture')
  project.extensions=fixture.personaMundus.newer
  const reopened=importProject(JSON.stringify(project),'fixture.scriptorium.json')
  assert.equal(reopened.extensions['persona.characterIndex'].version,99)
  assert.equal(Object.hasOwn(JSON.parse(runtimeText(reopened)),'extensions'),false)
})
