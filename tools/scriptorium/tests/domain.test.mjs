import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {importProject,parseUnique,renameNode,runtimeText} from '../src/domain/project.mjs'
import {validate} from '../src/domain/validate.mjs'
import {simulateFacts} from '../src/preview/facts.mjs'
import {validTrail} from '../src/preview/index.mjs'
import {hasPin,pinnedMock,pinnedParser,pinnedRuntime} from './compat.mjs'

const source=readFileSync(new URL('./fixtures/vietnamese.graph.json',import.meta.url),'utf8')
const fixture=()=>importProject(source,'sample.json')
const errors=graph=>validate(graph).issues.filter(issue=>issue.severity==='error').map(issue=>issue.code)

test('non-canon sample, both routes and byte-preserving export',()=>{
  const project=fixture()
  const result=validate(project.graph)
  assert.equal(result.count,2n)
  assert.deepEqual(result.issues,[])
  assert.deepEqual(result.endings,['end'])
  assert.deepEqual(result.witnesses.get('end'),['m0.0','q0','a0.0','m1.0','end'])
  assert.equal(runtimeText(project),source)
  assert.equal(runtimeText(importProject('\uFEFF'+source,'bom.json')),'\uFEFF'+source)
  assert.equal(validTrail(project.graph,[{id:'m0.0'},{id:'q0'},{id:'b0.0',via:'b'},{id:'m1.0'}]),true)
})

test('malformed, duplicate escaped keys, overflow and unsafe records stay recoverable',()=>{
  for(const input of ['{','{"x":1,"\\u0078":2}','{"assets":{"a":1e400}}'])assert.throws(()=>parseUnique(input))
  assert.throws(()=>importProject('{"schema":9}','bad.json'))
  assert.throws(()=>importProject(source.replace('"assets":{}','"assets":{"__proto__":1}'),'bad.json'))
  assert.deepEqual(parseUnique('{"a":[{"b":1},{"b":2}]}'),{a:[{b:1},{b:2}]})
})

test('rename, portable round-trip, decomposed Vietnamese, opaque assets and strict export',()=>{
  const p=fixture()
  renameNode(p,'m1.0','constructor')
  p.graph.nodes.constructor.text='Vie\u0323̂t '.repeat(2000)
  p.graph.assets.opaque={format:'unexpected',custom:[null,'a',42,{'url':'https://example.test/never-fetch'}]}
  p.notes.constructor='Notes';p.layout.constructor.x=317
  assert.equal(p.graph.nodes['a0.0'].next,'constructor')
  assert.equal(p.graph.nodes['b0.0'].next,'constructor')
  const portable=importProject(JSON.stringify(p),'portable.json')
  assert.deepEqual(portable,p)
  const exported=parseUnique(runtimeText(p))
  assert.deepEqual(exported,p.graph)
  assert.deepEqual(Object.keys(exported),['schema','seed','entry','assets','nodes'])
})

test('dangling, orphan, duplicate option, bounds, dead loop, open loop, multiple endings',()=>{
  const {graph}=fixture()
  graph.nodes.orphan={kind:'end'}
  graph.nodes.q0.options[1].next='missing'
  graph.nodes.q0.options[1].id='a'
  graph.nodes['m0.0'].cues=[{id:'c',atMs:2**54,assetId:null}]
  assert.ok(['TARGET_MISSING','UNREACHABLE','DUPLICATE_OPTION','INVALID_FIELD'].every(code=>errors(graph).includes(code)))
  const open=fixture().graph
  open.nodes['a0.0'].next='q0'
  assert.deepEqual(errors(open),[])
  assert.equal(validate(open).count,null)
  assert.ok(validate(open).issues.some(issue=>issue.code==='CYCLE_WITH_EXIT'))
  open.nodes['b0.0'].next='q0'
  assert.ok(errors(open).includes('CYCLE_TRAP'))
  const many=fixture().graph
  many.nodes.other={kind:'end'}
  many.nodes['b0.0'].next='other'
  assert.equal(validate(many).count,2n)
  assert.equal(validate(many).witnesses.size,2)
})

test('pinned mock produces 4096 routes, expected shape and hash',{skip:!hasPin},async()=>{
  const raw=await pinnedMock()
  assert.equal(createHash('sha256').update(raw).digest('hex'),'2f612627f7a7145d7bca1b67383b61c36ac9a26a03fac21add1fb6310e6d7981')
  const graph=JSON.parse(raw)
  assert.equal(Object.keys(graph.nodes).length,373)
  assert.equal(validate(graph).count,4096n)
})

test('runtime parser and reducer agree on sample, modified JSON and both decisions',{skip:!hasPin||!process.env.SCRIPTORIUM_REFERENCE_DEPS},async()=>{
  const {parseGraph}=await pinnedParser()
  const {initialState,reduce}=await pinnedRuntime()
  const graph=parseGraph(parseUnique(source))
  assert.deepEqual(graph,fixture().graph)
  const draft=fixture()
  renameNode(draft,'m1.0','canh-hop')
  draft.graph.nodes['canh-hop'].text='Lời thoại sửa.'
  assert.deepEqual(parseGraph(parseUnique(runtimeText(draft))),draft.graph)
  for(const optionId of ['a','b']) {
    let state=reduce(initialState,{type:'START',runId:'author-test'},graph).next
    const send=(type,extra={})=>{state=reduce(state,{...state,type,...extra},graph).next}
    send('ADVANCE')
    const stamp=state
    send('CHOOSE',{optionId})
    assert.equal(state.nodeId,optionId+'0.0')
    assert.equal(reduce(state,{...stamp,type:'CHOOSE',optionId},graph).effects[0].reason,'stale')
    send('ADVANCE')
    assert.equal(state.nodeId,'m1.0')
    assert.equal(reduce(initialState,{type:'RESTORE',run:state},graph).next.nodeId,'m1.0')
    send('ADVANCE')
    assert.equal(state.phase,'finished')
  }
})

test('declared brass-key fact differs only in the preview sidecar',()=>{
  const project=fixture()
  const rule={subject:'Eliora',fact:'The Brass Key',kind:'Inventory'}
  const rules=[
    {...rule,node:'a0.0',action:'Set absent'},
    {...rule,node:'b0.0',action:'Set present'},
    {...rule,node:'m1.0',action:'Require present'},
  ]
  assert.equal(simulateFacts([{id:'a0.0'},{id:'m1.0'}],rules).checks[0].state,'Contradiction')
  assert.equal(simulateFacts([{id:'b0.0'},{id:'m1.0'}],rules).checks[0].state,'Satisfied')
  assert.equal(simulateFacts([{id:'m1.0'}],rules).checks[0].state,'Unknown')
  project.facts=rules
  assert.equal(runtimeText(project),source)
})


test('legacy editorial and condition labels load in English without changing authored content',()=>{
  const project=importProject(source,'Legacy.json')
  project.title='Tên bản thảo riêng'
  project.notes['m0.0']='Ghi chú của tác giả'
  project.editorial=[{id:'character',node:'m0.0',type:'Nhân vật',status:'Đề xuất',name:'Eliora',related:'',details:'Chi tiết riêng'}]
  project.facts=[{id:'has-key',node:'m0.0',subject:'Eliora',fact:'Chìa khóa đồng',kind:'Vật phẩm',action:'Ghi có'}]
  const reopened=importProject(JSON.stringify(project),'Legacy.json')
  assert.equal(reopened.title,project.title)
  assert.deepEqual(reopened.notes,project.notes)
  assert.equal(reopened.editorial[0].type,'Character')
  assert.equal(reopened.editorial[0].status,'Proposed')
  assert.equal(reopened.editorial[0].details,project.editorial[0].details)
  assert.equal(reopened.facts[0].kind,'Inventory')
  assert.equal(reopened.facts[0].action,'Set present')
  assert.equal(reopened.facts[0].fact,project.facts[0].fact)
  assert.equal(runtimeText(reopened),source)
})
