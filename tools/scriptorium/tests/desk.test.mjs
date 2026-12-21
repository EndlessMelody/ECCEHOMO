import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createDeskModel,normaliseDesk} from '../src/renaissance/desk.mjs'

const script=node=>({id:'script:'+node,label:'Bản thảo '+node,kind:'script',node})
const graph=node=>({id:'graph',label:'Graph',kind:'graph',node})

test('one replaceable preview and pin promotion preserve independent stable identities',()=>{
  const desk=createDeskModel()
  desk.visit({...script('a'),preview:true})
  desk.visit({...script('b'),preview:true})
  assert.deepEqual(desk.state().tabs.map(tab=>tab.id),['graph','script:b'])
  assert.equal(desk.state().recent.length,0)
  desk.pin()
  desk.visit({...script('c'),preview:true})
  assert.equal(desk.state().tabs[0].id,'script:b')
  assert.equal(desk.state().tabs[0].pinned,true)
  assert.equal(desk.state().tabs.find(tab=>tab.id==='script:c').preview,true)
  desk.visit(script('c'))
  assert.equal(desk.state().tabs.find(tab=>tab.id==='script:c').preview,undefined)
})

test('history uses node identity on the same tab and prunes its forward branch',()=>{
  const desk=createDeskModel()
  desk.visit(graph('opening'))
  desk.visit(graph('branch'))
  desk.visit(script('branch'))
  assert.deepEqual(desk.back(),graph('branch'))
  assert.deepEqual(desk.back(),graph('opening'))
  assert.deepEqual(desk.forward(),graph('branch'))
  desk.visit(graph('ending'))
  assert.equal(desk.forward(),null)
  assert.equal(desk.state().history.at(-1).node,'ending')
})

test('keyboard movement is constrained to pin lane and closing chooses its neighbor',()=>{
  const desk=createDeskModel()
  desk.visit(script('a'))
  desk.visit(script('b'))
  desk.pin('script:a')
  assert.equal(desk.move('graph',-1),false)
  assert.equal(desk.move('script:b',-1),true)
  assert.deepEqual(desk.state().tabs.map(tab=>tab.id),['script:a','script:b','graph'])
  assert.equal(desk.close().tab.id,'graph')
  assert.equal(desk.reopen().id,'script:b')
  assert.equal(desk.state().recent.length,0)
})

test('normalization bounds corrupt state and preserves the active restoreable preview',()=>{
  const state=normaliseDesk({schema:1,active:'script:b',cursor:90,history:[],recent:'bad',split:'foreign',ratio:999,mode:'unknown',
    tabs:[null,{...script('a'),preview:true},{...script('b'),preview:true},{id:'unknown',label:'unknown',kind:'unsupported'}]})
  assert.deepEqual(state.tabs.map(tab=>tab.id),['script:b'])
  assert.deepEqual([state.active,state.cursor,state.split,state.ratio,state.mode],['script:b',0,'none',80,'normal'])
  assert.deepEqual(normaliseDesk({schema:99,tabs:state.tabs}).tabs.map(tab=>tab.id),['graph'])
})

test('workspace state is detached, persistable and resets without content',()=>{
  const desk=createDeskModel()
  desk.visit(script('a'))
  desk.split('horizontal',-1)
  desk.mode('zen')
  const saved=desk.state()
  saved.tabs[0].label='external edit'
  assert.notEqual(desk.state().tabs[0].label,'external edit')
  const restored=createDeskModel(JSON.parse(JSON.stringify(desk.state())))
  assert.deepEqual([restored.state().split,restored.state().ratio,restored.state().mode],['horizontal',20,'zen'])
  restored.reset()
  assert.deepEqual([restored.active().id,restored.state().split,restored.state().mode],['graph','none','normal'])
})
