import assert from 'node:assert/strict'
import test from 'node:test'
import {createHost} from '../src/foundation/host.mjs'
import {fingerprint} from '../src/sdk/index.mjs'

const allCaps=['narrative.read','navigation.focus','diagnostics.publish','jobs.run','proposals.create','settings.read','settings.write','theme.read']
const lookupTimeout = 2_000
const worker = new URL('./reviewed-worker.mjs',import.meta.url)
const code = expected => cause => cause?.code === expected

function moduleEntry(id,{activate,approved=allCaps,capabilities=allCaps,dependencies,optionalDependencies,view=true,load}={}) {
  const commands = [{id:id+'.inspect',title:'Inspect'}]
  const views = view ? [{id:id+'.details',title:'Details',dock:'right'}] : []
  const manifest = {id,name:id,version:'1.0.0',apiVersion:1,capabilities,contributes:{commands,views},
    activationEvents:[...commands.map(c=>'onCommand:'+c.id),...views.map(v=>'onView:'+v.id)]}
  if (dependencies) manifest.dependencies=dependencies
  if (optionalDependencies) manifest.optionalDependencies=optionalDependencies
  if (capabilities.includes('jobs.run')) manifest.jobs=['analyze']
  return {manifest,approved,workers:{analyze:worker},load:load??(async()=>({activate}))}
}

function setup(catalog, options = {}) {
  let state = {projectId:'project',documentId:'chapter',contentVersion:1,persistedRevision:0,
    graph:{schema:1,seed:0,entry:'line',assets:{},nodes:{line:{kind:'line',speaker:'NAR',text:'First',next:'end'},end:{kind:'end'}}},
    sidecars:{},settings:{},layout:{confidential:true}}
  const accepted = [], focused = [], canceled = [], jobCalls = []
  const documents = {
    snapshot:()=>state,selection:()=>'line',
    focus:location=>focused.push(location),
    apply(proposal){accepted.push(proposal);return true}
  }
  const jobs = {
    async run(args) { jobCalls.push(args); return {data:args.payload} },
    cancelOwner(owner){canceled.push(owner)},
    list(){return []}
  }
  const host=createHost({catalog,documents,jobs,tokens:{foreground:'#eee'},...options})
  return {host,documents,accepted,focused,canceled,jobCalls,
    change(patch){state={...state,...patch};host.documentChanged()}}
}

test('host lazily activates a module once and exposes declarative contributions',async()=>{
  const id='test.lazy'
  let loads=0,activations=0
  let release
  const wait=new Promise(resolve=>release=resolve)
  const entry=moduleEntry(id,{load:async()=>{
    loads++
    await wait
    return {activate(ctx) {
      activations++
      ctx.registerCommand(id+'.inspect',()=>{
        const snapshot=ctx.snapshot()
        assert.equal('layout' in snapshot,false)
        assert.throws(()=>{snapshot.graph.nodes.line.text='changed'},TypeError)
        assert.equal(ctx.selection(),'line')
        return snapshot.graph.nodes.line.text
      })
      ctx.registerView(id+'.details',()=>({text:'Title',rows:[{label:'Line',node:'line'}],actions:[{command:id+'.inspect',title:'Inspect'}]}))
    }}
  }})
  const {host,documents}=setup([entry])
  assert.equal(loads,0)
  assert.equal(host.commands()[0].moduleId,id)
  assert.equal(host.views()[0].dock,'right')
  const a=host.execute(id+'.inspect')
  const b=host.openView(id+'.details')
  release()
  assert.deepEqual(await Promise.all([a,b]),['First',{text:'Title',rows:[{label:'Line',node:'line'}],actions:[{command:id+'.inspect',title:'Inspect'}]}])
  assert.equal(loads,1)
  assert.equal(activations,1)
  assert.equal(host.modules()[0].state,'active')
  assert.equal(documents.snapshot().graph.nodes.line.text,'First')
  assert.ok(host.modules()[0].timing>=0)
  host.dispose()
})

test('approved capabilities are intersected with declarations and revocable',async()=>{
  const id='test.capabilities'
  let ctx,disposed=0
  const {host,focused}=setup([moduleEntry(id,{capabilities:['narrative.read','settings.read'],approved:['navigation.focus','narrative.read','settings.write'],
    activate(context) {
      ctx=context
      assert.throws(()=>ctx.registerCommand('test.foreign.inspect',()=>{}),code('BAD_CONTRIBUTION'))
      ctx.registerCommand(id+'.inspect',()=>ctx.snapshot().contentVersion)
      return {dispose(){disposed++}}
    }
  })])
  assert.equal(await host.execute(id+'.inspect'),1)
  assert.throws(()=>ctx.focus({node:'line'}),code('CAPABILITY_DENIED'))
  assert.throws(()=>ctx.settings.get('analyst'),code('CAPABILITY_DENIED'))
  assert.throws(()=>ctx.settings.set('analyst',true),code('CAPABILITY_DENIED'))
  assert.throws(()=>ctx.tokens,code('CAPABILITY_DENIED'))
  assert.deepEqual(focused,[])
  assert.deepEqual(host.modules()[0].approved,['narrative.read'])
  host.disable(id)
  await assert.rejects(host.execute(id+'.inspect'),code('DISABLED'))
  assert.throws(()=>ctx.snapshot(),code('DISABLED'))
  assert.equal(disposed,1)
  host.enable(id)
  assert.equal(await host.execute(id+'.inspect'),1)
  host.dispose()
  assert.equal(disposed,2)
})

test('a failed activation rolls back registrations and listeners before retry',async()=>{
  const id='test.rollback'
  let attempts=0,events=0
  let failedContext
  const {host,change}=setup([moduleEntry(id,{activate(ctx){
    attempts++
    if (attempts===1) {
      failedContext=ctx
      ctx.on('document.changed',()=>events++)
    }
    ctx.registerCommand(id+'.inspect',()=>attempts)
    if (attempts===1) throw Error('broken after registration')
  }})])
  await assert.rejects(host.execute(id+'.inspect'),/broken after registration/)
  assert.equal(host.modules()[0].state,'failed')
  assert.match(host.modules()[0].error.message,/broken/)
  assert.throws(()=>failedContext.snapshot(),code('INACTIVE'))
  change({contentVersion:2})
  assert.equal(events,0)
  assert.equal(await host.execute(id+'.inspect'),2)
  change({contentVersion:3})
  assert.equal(events,0)
  host.dispose()
})

test('required dependency order, absence and cycles fail closed; optional absence is allowed', {timeout:lookupTimeout}, async()=>{
  const order=[]
  const first='test.first', second='test.second'
  const {host}=setup([
    moduleEntry(first,{activate(){order.push(first)}}),
    moduleEntry(second,{dependencies:[first],optionalDependencies:['test.missing'],activate(){order.push(second)}})
  ])
  await host.activate(second)
  assert.deepEqual(order,[first,second])
  host.disable(first)
  assert.equal(host.modules().find(item=>item.id===second).state,'idle')
  await assert.rejects(host.activate(second),code('DEPENDENCY_UNAVAILABLE'))
  host.dispose()

  const missing=setup([moduleEntry(first,{dependencies:['test.missing'],activate(){assert.fail('must not activate')}})])
  await assert.rejects(missing.host.activate(first),code('DEPENDENCY_UNAVAILABLE'))
  const cyclic=setup([moduleEntry(first,{dependencies:[second]}),moduleEntry(second,{dependencies:[first]})])
  const result=await Promise.allSettled([cyclic.host.activate(first),cyclic.host.activate(second)])
  assert.deepEqual(result.map(item=>item.reason.code),['DEPENDENCY_CYCLE','DEPENDENCY_CYCLE'])
})

test('findings and writer-approved proposals require authentic current runs',async()=>{
  const id='test.analysis'
  let ctx
  const {host,documents,change,accepted,jobCalls}=setup([moduleEntry(id,{activate(context){ctx=context}})])
  await host.activate(id)
  const executed=await ctx.run('analyze',{value:3})
  const {run}=executed
  const source=documents.snapshot()
  assert.equal(run.inputFingerprint,fingerprint({graph:source.graph,sidecars:source.sidecars,settings:source.settings}))
  assert.equal(jobCalls[0].moduleURL,worker)
  assert.deepEqual(executed.value,{data:{value:3}})
  const finding={code:'MISSING_DETAIL',severity:'warning',node:'line',message:'Include a detail'}
  assert.throws(()=>ctx.publish([finding],{...run}),code('STALE'))
  ctx.publish([finding],run)
  assert.deepEqual(host.findings().map(row=>row.message),['Include a detail'])
  assert.throws(()=>ctx.propose({run,title:'Invalid',edits:[{kind:'delete',node:'line'}]}),code('BAD_PAYLOAD'))
  const proposal=ctx.propose({run,title:'A detail',edits:[{kind:'setLine',node:'line',field:'text',value:'Revised'}]})
  assert.equal(host.proposals()[0].id,proposal.id)
  change({persistedRevision:3,layout:{confidential:false}})
  assert.equal(host.accept(proposal.id),true)
  assert.equal(accepted.length,1)
  assert.throws(()=>host.accept(proposal.id),code('STALE'))
  const stale=ctx.propose({run,title:'Stale',edits:[{kind:'connect',node:'line',target:'end'}]})
  change({contentVersion:2})
  assert.deepEqual(host.findings(),[])
  assert.deepEqual(host.proposals(),[])
  assert.throws(()=>host.accept(stale.id),code('STALE'))
  await assert.rejects(ctx.run('unreviewed',null),code('JOB_DENIED'))
  host.dispose()
})

test('new runs supersede outstanding jobs and discard old results',async()=>{
  const id='test.supersession'
  let ctx
  const requests=[]
  const jobs={
    run(args){return new Promise(resolve=>requests.push({args,resolve}))},
    cancelOwner(){},
    list(){return []}
  }
  const {host}=setup([moduleEntry(id,{activate(context){ctx=context}})],{jobs})
  await host.activate(id)
  const first=ctx.run('analyze',1)
  const firstRejected=assert.rejects(first,{name:'AbortError'})
  const second=ctx.run('analyze',2)
  assert.equal(requests.length,2)
  assert.equal(requests[0].args.signal.aborted,true)
  requests[1].resolve({newer:true})
  assert.equal((await second).value.newer,true)
  requests[0].resolve({older:true})
  await firstRejected
  const third=ctx.run('analyze',3)
  const thirdRejected=assert.rejects(third,{name:'AbortError'})
  host.disable(id)
  assert.equal(requests[2].args.signal.aborted,true)
  requests[2].resolve(null)
  await thirdRejected
})

test('activation disabled in safe mode and revoked before a slow activation completes',async()=>{
  const id='test.safeMode'
  let loads=0
  const safe=setup([moduleEntry(id,{load:async()=>{loads++;return {activate(){}}}})],{safeMode:true})
  assert.equal(safe.host.commands()[0].enabled,false)
  await assert.rejects(safe.host.execute(id+'.inspect'),code('DISABLED'))
  assert.equal(loads,0)
  let release,start
  const entered=new Promise(resolve=>start=resolve)
  const slow=setup([moduleEntry(id,{load:async()=>{
    start()
    await new Promise(resolve=>release=resolve)
    return {activate(){assert.fail('late module must not activate')}}
  }})])
  const pending=slow.host.activate(id)
  await entered
  slow.host.disable(id)
  release()
  await assert.rejects(pending,code('DISABLED'))
  assert.equal(slow.host.modules()[0].state,'disabled')
})

test('document listeners and private settings are disposed; invalid view results are rejected',async()=>{
  const id='test.records'
  let changes=0,listener,ctx
  const foreign='test.foreign'
  const {host,change}=setup([
    moduleEntry(foreign,{activate(){}}),
    moduleEntry(id,{activate(context){
      ctx=context
      listener=ctx.on('document.changed',()=>changes++)
      ctx.registerCommand(id+'.inspect',()=>{
        ctx.settings.set('threshold',{value:3})
        const result=ctx.settings.get('threshold')
        result.value=9
        assert.equal(ctx.tokens.foreground,'#eee')
        return ctx.settings.get('threshold')
      })
      ctx.registerView(id+'.details',()=>({actions:[{command:foreign+'.inspect',title:'Unowned'}]}))
    }})
  ])
  assert.deepEqual(await host.execute(id+'.inspect'),{value:3})
  await assert.rejects(host.openView(id+'.details'),code('BAD_PAYLOAD'))
  change({contentVersion:2})
  assert.equal(changes,1)
  listener.dispose()
  change({contentVersion:3})
  assert.equal(changes,1)
  host.dispose()
  assert.throws(()=>ctx.settings.get('threshold'),code('DISABLED'))
})


test('external cancellation after completion invalidates advice and pending approval',async()=>{
  const id='test.cancellation'
  let ctx
  const {host,accepted}=setup([moduleEntry(id,{activate(context){ctx=context}})])
  await host.activate(id)
  const controller=new AbortController()
  const {run}=await ctx.run('analyze',{}, {signal:controller.signal})
  const proposal=ctx.propose({run,title:'Only while current',edits:[{kind:'connect',node:'line',target:'end'}]})
  ctx.publish([{code:'FIXTURE',severity:'info',node:'line',message:'Test only'}],run)
  controller.abort()
  assert.deepEqual(host.findings(),[])
  assert.deepEqual(host.proposals(),[])
  assert.throws(()=>ctx.propose({run,title:'Late',edits:proposal.edits}),code('STALE'))
  assert.throws(()=>host.accept(proposal.id),code('STALE'))
  assert.equal(accepted.length,0)
})

test('20 enable and disable cycles leave one contribution per ID and no retained listeners',async()=>{
  const id='test.lifecycle'
  let events=0,disposed=0
  const entry=moduleEntry(id,{activate(ctx){
    ctx.on('document.changed',()=>events++)
    ctx.registerCommand(id+'.inspect',()=>true)
    ctx.registerView(id+'.details',()=>({text:'Active'}))
    return {dispose(){disposed++}}
  }})
  const {host,change}=setup([entry])
  for(let i=0;i<20;i++){
    host.enable(id)
    assert.equal(await host.execute(id+'.inspect'),true)
    assert.equal((await host.openView(id+'.details')).text,'Active')
    assert.equal(host.commands().length,1)
    assert.equal(host.views().length,1)
    change({contentVersion:i*2+2})
    host.disable(id)
    change({contentVersion:i*2+3})
    assert.equal(host.commands().filter(row=>row.enabled).length,0)
    assert.equal(host.views().filter(row=>row.enabled).length,0)
  }
  assert.equal(events,20)
  assert.equal(disposed,20)
})
