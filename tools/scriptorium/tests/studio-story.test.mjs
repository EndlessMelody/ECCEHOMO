import test from 'node:test'
import assert from 'node:assert/strict'
import {followRoute,endingsReachable,stepsToEnd,simulateEndings,pacing,lineSeconds,suggestScenes,sceneReport,lint} from '../src/studio/story.mjs'
import {stressGraph} from '../src/dev/stress.mjs'

const line = (speaker,text,next,extra = {}) => ({kind:'line',speaker,text,next,background:null,actor:null,bgm:null,voice:null,video:null,cues:[],...extra})
const graph = () => ({schema:1,seed:7,entry:'s.0',assets:{bg1:{}},nodes:{
  's.0':line('NAR','Một hai ba bốn năm.','s.q',{background:'bg1'}),
  's.q':{kind:'choice',options:[{id:'a',label:'Đi',next:'a.0'},{id:'b',label:'Ở lại',next:'b.0'},{id:'c',label:'đi',next:'a.0'}]},
  'a.0':line('Eliora','Ta đi.','end.a'),'b.0':line('Cassian','','end.b',{bgm:'missing'}),
  'end.a':{kind:'end'},'end.b':{kind:'end'},'lost':{kind:'end'},'stuck':line('NAR','x','stuck')}})

test('routes follow picks and report endings, loops and broken links', () => {
  const g = graph()
  assert.deepEqual(followRoute(g,'s.0').steps.map(s => s.id),['s.0','s.q','a.0','end.a'])
  const b = followRoute(g,'s.0',new Map([['s.q',1]]))
  assert.deepEqual(b.steps.map(s => s.id),['s.0','s.q','b.0','end.b'])
  assert.equal(b.steps[2].via,'b')
  assert.equal(followRoute(g,'stuck').stop,'loop')
  g.nodes['a.0'].next = 'nowhere'
  assert.equal(followRoute(g,'s.0').stop,'missing')
  assert.deepEqual(endingsReachable(graph(),'s.0').sort(),['end.a','end.b'])
  const d = stepsToEnd(graph())
  assert.equal(d.get('s.0'),3); assert.equal(d.has('stuck'),false)
})

test('seeded simulation is reproducible and finds unreachable endings', () => {
  const a = simulateEndings(graph(),{runs:3000,seed:9}), b = simulateEndings(graph(),{runs:3000,seed:9})
  assert.deepEqual(a,b)
  assert.deepEqual(a.unreachable,['lost'])
  const share = Object.fromEntries(a.endings.map(e => [e.id,e.share]))
  assert.ok(Math.abs(share['end.a']-2/3) < .05 && Math.abs(share['end.b']-1/3) < .05)
})

test('pacing uses the game reading model and finds the longest stretch', () => {
  assert.ok(Math.abs(lineSeconds('một hai ba bốn')-(4*60/160+.35)) < 1e-9,'words dominate at 160 wpm')
  assert.ok(Math.abs(lineSeconds('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')-(1+.35)) < 1e-9,'40 graphemes per second for one long token')
  const g = graph(), p = pacing(g,followRoute(g,'s.0').steps)
  assert.equal(p.choices,1); assert.equal(p.lines,2)
  assert.equal(p.points[0].background,'bg1')
  assert.equal(p.longestWithoutChoice.from,'s.0')
})

test('scenes and lint', () => {
  const g = graph()
  const scenes = suggestScenes(g)
  assert.deepEqual(scenes.find(s => s.name === 's').nodes,['s.0','s.q'])
  const report = sceneReport(g,scenes)
  assert.ok(report.edges.some(e => e.from === 'scene-s' && e.to === 'scene-a'))
  const found = lint(g,{maxChars:10})
  const rules = new Set(found.map(f => f.rule))
  for (const rule of ['same-target','same-label','long-line','empty-text','unknown-asset','self-link','dead-end']) assert.ok(rules.has(rule),rule)
  assert.ok(!lint(g,{disabled:['same-target']}).some(f => f.rule === 'same-target'))
})

test('structure analysis is fast on 20,000 nodes', () => {
  const g = stressGraph(20000)
  let t = performance.now(); simulateEndings(g,{runs:1000,seed:1}); const sim = performance.now()-t
  t = performance.now(); const found = lint(g); const l = performance.now()-t
  t = performance.now(); sceneReport(g,suggestScenes(g)); const sc = performance.now()-t
  assert.ok(sim < 1500 && l < 1000 && sc < 1000,JSON.stringify({sim,l,sc}))
  assert.equal(found.filter(f => f.rule === 'dead-end').length,0)
})
