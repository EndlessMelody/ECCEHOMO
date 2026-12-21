import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {formatGraph,indexText,nodeAt,pathAt,fieldRange,definitionAt,referencesTo,completionsAt,inlayHints,hoverAt,diagnose,quickFixes,applyFix,symbols} from '../src/code/language.mjs'
import {stressGraph} from '../src/dev/stress.mjs'
import {newNode,renameNode,makeProject} from '../src/domain/project.mjs'

const sample = JSON.parse(await readFile(new URL('../assets/sample.graph.json',import.meta.url),'utf8'))
const graph = sample.graph ?? sample
const text = formatGraph(graph)
const at = (needle, offset = 1) => text.indexOf(needle) + offset

test('index finds every node and every next reference in document order', () => {
  const index = indexText(text)
  assert.deepEqual([...index.nodes.keys()],Object.keys(graph.nodes))
  const expected = Object.values(graph.nodes).flatMap(node => node.kind === 'line' ? [node.next] : node.kind === 'choice' ? node.options.map(o => o.next) : [])
  assert.deepEqual(index.refs.map(ref => ref.value),expected)
  assert.equal(index.entry.value,graph.entry)
  for (const node of index.order) assert.equal(text.slice(node.keyFrom,node.keyTo),JSON.stringify(node.id))
  assert.ok(index.refs.every((ref,i) => i === 0 || index.refs[i-1].from < ref.from))
})

test('paths, definitions and references resolve to the right places', () => {
  const index = indexText(text)
  const choiceNext = text.indexOf('"next"',index.nodes.get('q0').keyTo)
  const valuePos = text.indexOf('"',choiceNext+7)+2
  assert.deepEqual(pathAt(text,index,valuePos),['nodes','q0','options',0,'next'])
  assert.equal(definitionAt(text,index,valuePos).id,graph.nodes.q0.options[0].next)
  assert.equal(nodeAt(index,valuePos).id,'q0')
  const refs = referencesTo(index,'q0')
  assert.ok(refs.length >= 1)
  assert.ok(refs.every(ref => text.slice(ref.from,ref.to) === '"q0"'))
  const range = fieldRange(text,index,'q0','options.1.label')
  assert.equal(text.slice(range.from,range.to),JSON.stringify(graph.nodes.q0.options[1].label))
  assert.deepEqual(pathAt(text,index,at('"seed"')),['seed'])
})

test('completions know node IDs, kinds, speakers and assets', () => {
  const index = indexText(text)
  const next = text.indexOf('"next": "')+9
  const ids = completionsAt(text,index,graph,next+1)
  assert.ok(ids.options.some(option => option.label === 'q0'))
  assert.equal(text.slice(ids.from,ids.to),graph.nodes[Object.keys(graph.nodes)[0]].next)
  const kind = completionsAt(text,index,graph,text.indexOf('"kind": "')+10)
  assert.deepEqual(kind.options.map(o => o.label),['line','choice','end'])
  const speaker = completionsAt(text,index,graph,text.indexOf('"speaker": "')+13)
  assert.ok(speaker.options.length >= 1)
  assert.equal(completionsAt(text,index,graph,text.indexOf('"kind"')+3),null,'no completions inside keys')
})

test('inlay hints and hover describe link targets', () => {
  const index = indexText(text)
  const hints = inlayHints(index,graph)
  assert.equal(hints.length,index.refs.length)
  assert.ok(hints.every(hint => hint.text.startsWith('→ ')))
  const hover = hoverAt(text,index,graph,index.nodes.get('q0').keyFrom+1)
  assert.equal(hover.kind,'choice')
  assert.ok(hover.incoming >= 1)
})

test('diagnostics map validator issues to ranges and quick fixes repair them', () => {
  const broken = structuredClone(graph)
  broken.nodes.q0.options.push({id:'c',label:'Wait by the door',next:'ghost'})
  const doc = formatGraph(broken)
  const {diagnostics} = diagnose(doc)
  const missing = diagnostics.find(d => d.code === 'TARGET_MISSING')
  assert.ok(missing)
  assert.equal(doc.slice(missing.from,missing.to),'"ghost"')
  const fixes = quickFixes(missing,broken)
  assert.equal(fixes[0].id,'create-line')
  const draft = structuredClone(broken)
  applyFix(draft,fixes[0],() => newNode('line'))
  const after = diagnose(formatGraph(draft)).diagnostics.filter(d => d.severity === 'error')
  assert.equal(after.some(d => d.code === 'TARGET_MISSING'),false,'the link is repaired')
  assert.deepEqual(after.map(d => d.node+'/'+d.field),['ghost/text'],'only the new line asks for its dialogue')
  const syntax = diagnose(doc.replace('"kind"','"kind" "'))
  assert.equal(syntax.graph,null)
  assert.equal(syntax.diagnostics[0].code,'JSON_SYNTAX')
  assert.ok(syntax.diagnostics[0].from > 0)
})

test('rename through the shared domain updates every reference in the formatted document', () => {
  const project = makeProject(structuredClone(graph),'rename')
  renameNode(project,'q0','crossroads')
  const index = indexText(formatGraph(project.graph))
  assert.equal(referencesTo(index,'q0').length,0)
  assert.ok(referencesTo(index,'crossroads').length >= 1)
})

test('20,000-node documents index fast enough for the editor', () => {
  const big = stressGraph(20000), doc = formatGraph(big)
  let t = performance.now()
  const index = indexText(doc)
  const indexMs = performance.now()-t
  assert.equal(index.nodes.size,Object.keys(big.nodes).length)
  t = performance.now()
  for (let i = 0; i < 200; i++) {
    const pos = Math.floor(doc.length*i/200)
    pathAt(doc,index,pos); definitionAt(doc,index,pos)
  }
  const lookupMs = (performance.now()-t)/200
  t = performance.now()
  const hints = inlayHints(index,big,doc.length/2,doc.length/2+4000)
  const hintMs = performance.now()-t
  t = performance.now()
  const {diagnostics} = diagnose(doc,index)
  const diagnoseMs = performance.now()-t
  assert.equal(diagnostics.filter(d => d.severity === 'error').length,0)
  assert.ok(hints.length > 0)
  assert.equal(symbols(index,big).length,index.nodes.size)
  assert.ok(indexMs < 1500,'index '+Math.round(indexMs)+' ms')
  assert.ok(lookupMs < 5,'lookup '+lookupMs.toFixed(2)+' ms')
  assert.ok(hintMs < 5,'hints '+hintMs.toFixed(2)+' ms')
  assert.ok(diagnoseMs < 1500,'diagnose '+Math.round(diagnoseMs)+' ms')
  console.log(JSON.stringify({bytes:doc.length,lines:doc.split('\n').length,indexMs:Math.round(indexMs),lookupMs:+lookupMs.toFixed(3),hintMs:+hintMs.toFixed(3),diagnoseMs:Math.round(diagnoseMs)}))
})
