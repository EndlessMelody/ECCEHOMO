import test from 'node:test'
import assert from 'node:assert/strict'
import {autoLayout,makeProject,links} from '../src/domain/project.mjs'
import {createDraft} from '../src/domain/draft.mjs'
import {validate} from '../src/domain/validate.mjs'
import {stressGraph} from '../src/dev/stress.mjs'
import {buildIndex,levelOf,speakerColor} from '../src/graph/canvas.mjs'
import {createPreferences} from '../src/foundation/services.mjs'

const big = stressGraph(20000)

test('stress generator yields a valid, game-shaped 20,000-node graph', () => {
  const ids = Object.keys(big.nodes)
  assert.ok(ids.length >= 20000)
  const result = validate(big)
  assert.equal(result.issues.filter(issue => issue.severity === 'error').length,0)
  assert.equal(result.cyclic,false)
  assert.ok(result.endings.length > 1)
  const kinds = new Set(ids.map(id => big.nodes[id].kind))
  assert.deepEqual([...kinds].sort(),['choice','end','line'])
  assert.equal(JSON.stringify(stressGraph(300,7)),JSON.stringify(stressGraph(300,7)),'deterministic per seed')
})

test('story layout places 20,000 nodes without overlap, in a readable aspect, in linear time', () => {
  const started = performance.now()
  const layout = autoLayout(big)
  const elapsed = performance.now()-started
  const ids = Object.keys(big.nodes)
  assert.equal(Object.keys(layout).length,ids.length)
  assert.equal(new Set(Object.values(layout).map(p => p.x+','+p.y)).size,ids.length,'no two nodes share a slot')
  const xs = Object.values(layout).map(p => p.x), ys = Object.values(layout).map(p => p.y)
  const w = Math.max(...xs)-Math.min(...xs), h = Math.max(...ys)-Math.min(...ys)
  assert.ok(w/h > .4 && w/h < 4,'aspect '+(w/h).toFixed(2)+' stays near the viewport shape')
  assert.ok(elapsed < 1500,'layout took '+Math.round(elapsed)+' ms')
  // Within a band, an edge never points left: the story reads left to right.
  let forward = 0, total = 0
  for (const id of ids) for (const {to} of links(big.nodes[id])) {
    if (layout[to].y >= layout[id].y-168*4 && layout[to].y <= layout[id].y+168*4) {total++; if (layout[to].x > layout[id].x) forward++}
  }
  assert.ok(forward/total > .97)
})

test('story layout keeps small graphs on one band with branches stacked', () => {
  const graph = {schema:1,seed:0,entry:'a',assets:{},nodes:{
    a:{kind:'choice',options:[{id:'x',label:'X',next:'b'},{id:'y',label:'Y',next:'c'}]},
    b:{kind:'line',speaker:'N',text:'t',next:'d',background:null,actor:null,bgm:null,voice:null,video:null,cues:[]},
    c:{kind:'line',speaker:'N',text:'t',next:'d',background:null,actor:null,bgm:null,voice:null,video:null,cues:[]},
    d:{kind:'end'}}}
  const layout = autoLayout(graph)
  assert.ok(layout.a.x < layout.b.x && layout.b.x === layout.c.x && layout.c.x < layout.d.x)
  assert.ok(layout.b.y < layout.c.y,'options keep their order top to bottom')
  const loop = structuredClone(graph)
  loop.nodes.b.next = 'a'
  assert.equal(Object.keys(autoLayout(loop)).length,4,'cycles are laid out')
})

test('copy-on-write drafts share untouched nodes and never mutate the previous revision', () => {
  const project = makeProject(stressGraph(400),'cow')
  const before = JSON.stringify(project)
  const {draft,finish} = createDraft(project)
  const [first,second] = Object.keys(project.graph.nodes)
  draft.graph.nodes[first].text = 'changed'
  draft.graph.nodes.added = {kind:'end'}
  delete draft.graph.nodes[second]
  draft.layout[first] = {x:1,y:2}
  const next = finish()
  assert.equal(JSON.stringify(project),before,'previous revision is untouched')
  assert.equal(next.graph.nodes[first].text,'changed')
  assert.equal(next.graph.nodes.added.kind,'end')
  assert.equal(Object.hasOwn(next.graph.nodes,second),false)
  const third = Object.keys(project.graph.nodes)[5]
  assert.equal(next.graph.nodes[third],project.graph.nodes[third],'untouched nodes are shared, not copied')
  assert.equal(structuredClone(next).graph.nodes[first].text,'changed','committed project is a plain object')
  assert.deepEqual(Object.keys(next.graph.nodes).slice(0,3),Object.keys(project.graph.nodes).filter(id => id !== second).slice(0,3),'key order is kept')
})

test('spatial index returns only what is in view and hits the top node', () => {
  const layout = autoLayout(big)
  const ids = Object.keys(big.nodes)
  const index = buildIndex(ids,id => layout[id],big.nodes,validate(big).edges)
  const some = ids[1234], p = layout[some]
  assert.equal(index.hit(p.x+10,p.y+10),some)
  const found = index.query(p.x-400,p.y-300,p.x+800,p.y+500)
  assert.ok(found.nodes.has(some))
  assert.ok(found.nodes.size < 200,'a viewport sees a few nodes, not '+found.nodes.size)
  assert.equal(index.rects.size,ids.length)
  assert.ok(index.adjacent.get(some)?.length >= 1)
  assert.equal(levelOf(.01),'overview')
  assert.equal(levelOf(.2),'scene')
  assert.equal(levelOf(.8),'detail')
  assert.equal(speakerColor('Eliora'),speakerColor('Eliora'))
})

test('geometry for large layouts is stored apart from preferences and pans write only the viewport', () => {
  const data = new Map(), writes = []
  const storage = {getItem:key => data.get(key) ?? null,setItem:(key,value) => {writes.push([key,value.length]);data.set(key,value)},removeItem:key => data.delete(key)}
  const preferences = createPreferences(storage)
  const layout = autoLayout(big)
  assert.equal(preferences.setGeometry('p1',{layout,viewport:{x:0,y:0,zoom:.02}}),true)
  writes.length = 0
  preferences.setGeometry('p1',{layout,viewport:{x:5,y:5,zoom:.02}})
  assert.ok(writes.every(([,length]) => length < 200),'a pan writes small records only')
  assert.equal(preferences.geometry('p1').viewport.x,5)
  assert.equal(Object.keys(preferences.geometry('p1').layout).length,Object.keys(layout).length)
  for (let i = 2; i <= 12; i++) preferences.setGeometry('p'+i,{layout:{},viewport:{x:0,y:0,zoom:1}})
  assert.equal(preferences.geometry('p1'),null,'only the ten most recent projects keep geometry')
})

test('the 20,000-node stress graph passes the game runtime parser at the pinned commit', async t => {
  const {hasPin,pinnedParser} = await import('./compat.mjs')
  if (!hasPin) {t.skip('Set SCRIPTORIUM_REFERENCE_REPO to run against the game parser.'); return}
  const {parseGraph} = await pinnedParser()
  const started = performance.now()
  const parsed = parseGraph(JSON.parse(JSON.stringify(big)))
  assert.equal(Object.keys(parsed.nodes).length,Object.keys(big.nodes).length)
  assert.ok(performance.now()-started < 5000)
})
