import test from 'node:test'
import assert from 'node:assert/strict'
import {assetManifest,voiceScript,matchVoiceFiles,suggestVoiceFile,l10nRows,l10nProgress,toXliff,fromXliff,fromCsvRows,demoCut,sliceGraph} from '../src/studio/production.mjs'
import {parseCsv,toCsv} from '../src/studio/kit.mjs'
import {routeTests} from '../src/studio/qa.mjs'
import {validate} from '../src/domain/validate.mjs'
import {stressGraph} from '../src/dev/stress.mjs'

const line = (speaker,text,next,extra = {}) => ({kind:'line',speaker,text,next,background:null,actor:null,bgm:null,voice:null,video:null,cues:[],...extra})
const graph = () => ({schema:1,seed:5,entry:'a',assets:{bg1:{}},nodes:{
  a:line('NAR','Mở đầu.','b',{background:'bg1'}),b:line('Eliora','Ta là "Eliora" & <ta>.','q',{bgm:'theme',cues:[{id:'c',atMs:0,assetId:'sfx.bell'}]}),
  q:{kind:'choice',options:[{id:'x',label:'Đi tiếp',next:'c'},{id:'y',label:'Dừng',next:'e1'}]},
  c:line('Cassian','Chương hai.','d'),d:line('Eliora','Hết.','e2'),e1:{kind:'end'},e2:{kind:'end'}}})

test('asset manifest lists references, definitions and status', () => {
  const rows = assetManifest(graph(),{theme:{status:'commissioned',note:'Piano'}})
  const by = Object.fromEntries(rows.map(r => [r.id,r]))
  assert.deepEqual(Object.keys(by).sort(),['bg1','sfx.bell','theme'])
  assert.equal(by.bg1.defined,true); assert.equal(by.theme.defined,false)
  assert.equal(by.theme.status,'commissioned'); assert.deepEqual(by['sfx.bell'].kinds,['cue'])
})

test('voice script in story order with context, and recorded files match back', () => {
  const rows = voiceScript(graph(),{speaker:'Eliora',notes:{d:'whisper'}})
  assert.deepEqual(rows.map(r => r.id),['b','d'])
  assert.equal(rows[0].context,'NAR: Mở đầu.'); assert.equal(rows[1].direction,'whisper')
  assert.equal(suggestVoiceFile('Brother Ansel','c1.b0.3'),'vo_brother-ansel_c1.b0.3')
  const m = matchVoiceFiles(graph(),['vo_eliora_b.wav','D.ogg','unknown.mp3'])
  assert.deepEqual(m.matched.map(x => x.id),['b','d']); assert.deepEqual(m.unmatched,['unknown.mp3'])
  assert.equal(voiceScript(graph()).some(r => r.speaker === 'NAR'),false,'narration is excluded unless asked')
})

test('localisation round-trips through CSV and XLIFF with escaping', () => {
  const g = graph(), table = {'b#text':'I am "Eliora" & <me>.','q#x':'Go on'}
  assert.equal(l10nProgress(g,table).done,2)
  const xliff = toXliff(g,table,{target:'en'})
  assert.ok(xliff.includes('&lt;ta&gt;') && xliff.includes('target-language="en"'))
  assert.deepEqual(fromXliff(xliff,g).table,table)
  const csv = toCsv([['key','node','field','speaker','source','target'],...l10nRows(g,table).map(r => [r.key,r.node,r.field,r.speaker ?? '',r.text,r.target])])
  assert.deepEqual(fromCsvRows(parseCsv(csv),g).table,table)
  assert.deepEqual(fromCsvRows(parseCsv('key,target\nghost#text,x\n'),g).unknown,['ghost#text'])
  assert.throws(() => fromCsvRows(parseCsv('a,b\n1,2\n'),g),/key/)
})

test('demo slice is closed, valid and keeps only the assets it uses', () => {
  const g = graph()
  const cut = demoCut(g,['c'])
  assert.deepEqual(cut.sort(),['a','b','c','e1','q'])
  const {graph:demo,redirected,endId} = sliceGraph(g,cut,{thanks:'Cảm ơn!'})
  assert.equal(redirected,1); assert.equal(demo.nodes.c.next,'demo.thanks'); assert.equal(demo.nodes['demo.thanks'].next,endId)
  assert.deepEqual(Object.keys(demo.assets),['bg1'])
  assert.equal(validate(demo).issues.filter(i => i.severity === 'error').length,0)
  assert.equal(routeTests(demo).ok,true)
  const broken = graph(); broken.nodes.c.next = 'ghost'
  assert.equal(sliceGraph(broken,demoCut(broken,[]),{}).graph.nodes.c.next,'ghost','broken links are not hidden')
})

test('production analysis is fast on 20,000 nodes', () => {
  const g = stressGraph(20000)
  let t = performance.now(); voiceScript(g); const voice = performance.now()-t
  t = performance.now(); l10nRows(g,{}); const l10n = performance.now()-t
  t = performance.now(); const sliced = sliceGraph(g,demoCut(g,[])); const slice = performance.now()-t
  assert.ok(voice < 1000 && l10n < 1000 && slice < 1500,JSON.stringify({voice,l10n,slice}))
  assert.equal(sliced.redirected,0)
})
