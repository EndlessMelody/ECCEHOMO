import test from 'node:test'
import assert from 'node:assert/strict'
import {coverage,routeTests,boxMetrics,fitProfiles,wrapCount,fitReport,bugReport} from '../src/studio/qa.mjs'
import {stressGraph} from '../src/dev/stress.mjs'

const line = (text,next) => ({kind:'line',speaker:'NAR',text,next,background:null,actor:null,bgm:null,voice:null,video:null,cues:[]})
const graph = () => ({schema:1,seed:3,entry:'a',assets:{},nodes:{a:line('một','q'),q:{kind:'choice',options:[{id:'x',label:'X',next:'b'},{id:'y',label:'Y',next:'c'}]},
  b:line('hai','e'),c:line('ba','e'),e:{kind:'end'}}})

test('coverage counts traces and checkpoints, and points at the way into unseen parts', () => {
  const traces = [{id:'t',name:'t',graphHash:'h',at:'',steps:[{id:'a'},{id:'q'},{id:'b',via:'x'},{id:'e'}]}]
  const c = coverage(graph(),{traces})
  assert.equal(c.visited,4); assert.equal(c.total,5)
  assert.deepEqual(c.missed,['c']); assert.deepEqual(c.entryPoints,['c'])
  assert.equal(c.optionsTaken,1); assert.deepEqual(c.untakenOptions.map(o => o.option),['y'])
  assert.equal(coverage(graph(),{traces,cut:['a','q','b']}).ratio,1)
})

test('route tests catch traps, orphans and the step budget', () => {
  assert.equal(routeTests(graph()).ok,true)
  const g = graph(); g.nodes.c.next = 'c'; g.nodes.lost = line('x','e')
  const r = routeTests(g,{maxSteps:1})
  const failed = Object.fromEntries(r.results.map(t => [t.id,t.ok]))
  assert.equal(failed.finish,false); assert.equal(failed.orphans,false); assert.equal(failed.budget,false); assert.equal(r.ok,false)
  assert.equal(routeTests(stressGraph(20000)).ok,true)
})

test('text fit follows the game dialogue box and wraps like the browser', () => {
  const desktop = boxMetrics(fitProfiles.find(p => p.id === 'desktop'))
  assert.equal(desktop.fontSize,27); assert.ok(Math.abs(desktop.width-(1440-2*158.4)) < 1e-6)
  const phone = boxMetrics(fitProfiles.find(p => p.id === 'iphone13'))
  assert.equal(phone.fontSize,17); assert.ok(phone.width < 320)
  const fhd = boxMetrics(fitProfiles.find(p => p.id === 'fullhd'))
  assert.equal(fhd.width,76*16,'capped by --dlg-measure 76rem')
  const mono = text => text.length*10
  assert.equal(wrapCount('aaaa bbbb cccc',90,mono),2)
  assert.equal(wrapCount('a\nb',100,mono),2)
  assert.equal(wrapCount('x'.repeat(25),100,mono),3,'over-long words break')
  const g = graph(); g.nodes.b.text = 'word '.repeat(400)
  const report = fitReport(g,fitProfiles[3],mono,{maxLines:3})
  assert.deepEqual(report.rows.map(r => r.id),['b'])
})

test('bug reports carry the §11 fields', () => {
  const text = bugReport({id:'t',name:'t',graphHash:'abc',at:'2026-12-21T00:00:00Z',steps:[{id:'a'},{id:'q'},{id:'c',via:'y'}],note:'Typo'},{seed:3,browser:'UA'})
  for (const field of ['seed: 3','graphHash: abc','seq: 3','input: choices [y]','node: c','browser: UA','note: Typo']) assert.ok(text.includes(field),field)
})
