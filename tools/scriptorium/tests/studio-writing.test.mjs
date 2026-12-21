import test from 'node:test'
import assert from 'node:assert/strict'
import {fixTypography,typographyReport,spellingReport,speakerVariants,voiceProfiles,buildSnippet,needsNfc,commentSummary} from '../src/studio/writing.mjs'
import {makeProject,importProject,renameNode,sanitizeStudio} from '../src/domain/project.mjs'
import {createDraft} from '../src/domain/draft.mjs'
import {validate} from '../src/domain/validate.mjs'
import {stressGraph} from '../src/dev/stress.mjs'

const line = (speaker,text,next) => ({kind:'line',speaker,text,next,background:null,actor:null,bgm:null,voice:null,video:null,cues:[]})

test('typography fixes Vietnamese NFD, quotes, ellipsis, dashes and spacing', () => {
  const nfd = 'Ti\u00EA\u0301ng'
  assert.equal(needsNfc(nfd),true)
  assert.equal(fixTypography(nfd),'Tiếng')
  assert.equal(fixTypography('-- Đi đi... "Ừ"  , nhé ? --'),'— Đi đi… “Ừ”, nhé? —')
  assert.equal(fixTypography('Don\'t'),'Don’t')
  assert.equal(fixTypography('a... b',['spaces']),'a... b','only enabled rules run')
  const graph = {schema:1,seed:0,entry:'a',assets:{},nodes:{a:line('NAR','Xin chào...','q'),q:{kind:'choice',options:[{id:'x',label:'"Đi"',next:'e'}]},e:{kind:'end'}}}
  const report = typographyReport(graph)
  assert.deepEqual(report.map(r => [r.node,r.field,r.fixed]),[['a','text','Xin chào…'],['q','options.0.label','“Đi”']])
})

test('spelling finds rare words one edit from common ones and respects the dictionary', () => {
  const graph = stressGraph(2000)
  const ids = Object.keys(graph.nodes).filter(id => graph.nodes[id].kind === 'line')
  graph.nodes[ids[0]].text += ' cửaa Zephyrine'
  const found = spellingReport(graph)
  assert.ok(found.some(s => s.word === 'cửaa' && s.suggestion === 'cửa' && s.nodes.includes(ids[0])))
  assert.ok(!found.some(s => s.word === 'zephyrine'),'a unique invented word with no near neighbour is not a typo')
  assert.ok(!spellingReport(graph,['cửaa']).some(s => s.word === 'cửaa'))
})

test('speaker variants, voice profiles and snippets', () => {
  const graph = stressGraph(2000)
  const ids = Object.keys(graph.nodes).filter(id => graph.nodes[id].kind === 'line')
  graph.nodes[ids[0]].speaker = graph.nodes[ids[1]].speaker.toLocaleLowerCase('vi')
  const pairs = speakerVariants(graph)
  assert.ok(pairs.some(p => p.change === graph.nodes[ids[0]].speaker))
  const profiles = voiceProfiles(graph)
  assert.ok(profiles.length >= 5 && profiles.every(p => p.lines > 0 && p.meanWords > 0))
  for (const kind of ['choice3','ending','flashback','conversation']) {
    const s = buildSnippet(kind,'c1',Object.keys(graph.nodes),{speakers:['NAR','Eliora','Cassian'],next:'end'})
    const g = {schema:1,seed:0,entry:s.first,assets:{},nodes:{...s.nodes,...(s.last ? {end:{kind:'end'}} : {})}}
    for (const node of Object.values(g.nodes)) if (node.kind === 'line' && !node.text) node.text = '…'
    for (const node of Object.values(g.nodes)) if (node.kind === 'choice') node.options.forEach((o,i) => {o.label = 'Option '+i})
    assert.equal(validate(g).issues.filter(i => i.severity === 'error').length,0,kind+' is a valid structure')
    assert.ok(Object.keys(s.nodes).every(id => !Object.hasOwn(graph.nodes,id)),kind+' uses fresh IDs')
  }
})

test('studio data is sanitized, renamed with nodes, and copied lazily by drafts', () => {
  const project = makeProject({schema:1,seed:0,entry:'a',assets:{},nodes:{a:line('NAR','x','e'),e:{kind:'end'}}},'t')
  project.studio.comments.push({id:'c1',node:'a',body:'Hi',author:'M',at:'2026-12-21T00:00:00Z',resolved:false})
  project.studio.scenes.push({id:'s1',name:'Mở đầu',status:'draft',nodes:['a','e']})
  const round = importProject(JSON.stringify(project),'t.json')
  assert.equal(round.studio.comments[0].body,'Hi')
  assert.equal(sanitizeStudio({comments:[{id:1}],lint:{maxChars:5},fit:{maxLines:99}}).comments.length,0)
  assert.equal(sanitizeStudio({lint:{maxChars:5}}).lint.maxChars,220)
  assert.deepEqual(sanitizeStudio(null).traces,[])
  renameNode(round,'a','intro')
  assert.equal(round.studio.comments[0].node,'intro')
  assert.deepEqual(round.studio.scenes[0].nodes,['intro','e'])
  const {draft,finish} = createDraft(round)
  draft.studio.comments.push({id:'c2',node:'e',body:'Two',author:'',at:'',resolved:false})
  const next = finish()
  assert.equal(round.studio.comments.length,1,'the previous revision is untouched')
  assert.equal(next.studio.comments.length,2)
  assert.equal(next.studio.traces,round.studio.traces,'unread parts are shared, not cloned')
  assert.equal(commentSummary(next.studio.comments,next.graph).open,2)
})

test('writing scans stay fast on 20,000 nodes', () => {
  const graph = stressGraph(20000)
  let t = performance.now(); spellingReport(graph); const spell = performance.now()-t
  t = performance.now(); typographyReport(graph); const typo = performance.now()-t
  t = performance.now(); voiceProfiles(graph); const voice = performance.now()-t
  assert.ok(spell < 1500 && typo < 1000 && voice < 1000,JSON.stringify({spell,typo,voice}))
})
