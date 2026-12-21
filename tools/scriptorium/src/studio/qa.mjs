// Playtest & QA: coverage, route tests, text fit and bug reports. Pure functions (text measuring is injected).
import {outgoing,stepsToEnd,reachableFrom} from './story.mjs'

const has = (map,id) => typeof id === 'string' && Object.hasOwn(map,id)

// Which nodes playtesters have actually seen: recorded traces plus saved checkpoints.
export function coverage(graph,{traces = [],checkpoints = [],cut = null} = {}) {
  const seen = new Set()
  for (const trace of traces) for (const step of trace.steps) seen.add(step.id)
  for (const checkpoint of checkpoints) for (const step of checkpoint.trail) seen.add(step.id)
  const scope = cut ? cut.filter(id => has(graph.nodes,id)) : [...reachableFrom(graph,graph.entry)]
  const visited = scope.filter(id => seen.has(id))
  const missed = scope.filter(id => !seen.has(id))
  // Group what is missing by the choice option that leads into it, so testers know which branch to take.
  const frontier = new Set()
  for (const id of seen) if (has(graph.nodes,id)) for (const link of outgoing(graph.nodes[id])) frontier.add(link.to)
  const firstMissed = missed.filter(id => frontier.has(id))
  const options = scope.flatMap(id => graph.nodes[id]?.kind === 'choice' ? graph.nodes[id].options.map(o => ({choice:id,option:o.id,label:o.label,next:o.next})) : [])
  const optionsTaken = new Set()
  for (const trace of [...traces.map(t => t.steps),...checkpoints.map(c => c.trail)]) trace.forEach((step,i) => {if (step.via !== undefined && i > 0) optionsTaken.add(trace[i-1].id+'#'+step.via)})
  return {total:scope.length,visited:visited.length,ratio:scope.length ? visited.length/scope.length : 1,missed,entryPoints:firstMissed,
    options:options.length,optionsTaken:options.filter(o => optionsTaken.has(o.choice+'#'+o.option)).length,
    untakenOptions:options.filter(o => !optionsTaken.has(o.choice+'#'+o.option))}
}

// Route tests for CI: every reachable node can finish, within a step budget; links resolve.
export function routeTests(graph,{maxSteps = 5000} = {}) {
  const results = []
  const check = (id,label,ok,detail,nodes = []) => results.push({id,label,ok,detail,nodes:nodes.slice(0,50)})
  check('entry','The start node exists',has(graph.nodes,graph.entry),has(graph.nodes,graph.entry) ? graph.entry : 'Missing: '+graph.entry)
  const reachable = reachableFrom(graph,graph.entry)
  const broken = []
  for (const id of reachable) for (const link of outgoing(graph.nodes[id])) if (!has(graph.nodes,link.to)) broken.push(id)
  check('links','Every link on a reachable route resolves',!broken.length,broken.length ? broken.length+' broken links' : 'All links resolve',broken)
  const dist = stepsToEnd(graph)
  const stuck = [...reachable].filter(id => !dist.has(id))
  check('finish','Every reachable node can reach an ending',!stuck.length,stuck.length ? stuck.length+' nodes are trapped in loops or dead ends' : 'Every route can finish',stuck)
  const worst = [...reachable].reduce((best,id) => (dist.get(id) ?? -1) > best.steps ? {id,steps:dist.get(id)} : best,{id:null,steps:0})
  check('budget','Shortest way out stays under '+maxSteps+' steps',worst.steps <= maxSteps,'Worst: '+worst.steps+' steps from '+(worst.id ?? '—'),worst.id ? [worst.id] : [])
  const endings = [...reachable].filter(id => graph.nodes[id].kind === 'end')
  check('endings','At least one ending is reachable',endings.length > 0,endings.length+' reachable endings')
  const orphans = Object.keys(graph.nodes).filter(id => !reachable.has(id))
  check('orphans','No unreachable nodes',!orphans.length,orphans.length ? orphans.length+' nodes cannot be reached from the start' : 'All nodes are reachable',orphans)
  return {ok:results.every(r => r.ok),results}
}

// ---------- text fit against the game's dialogue box (src/ui/reading.module.css, src/index.css) ----------
// Font: Palatino Linotype stack, size clamp(17px, 1.875vw, 38px), line height 1.62, box width
// min(76rem, viewport − 2 × clamp(1.25rem, 11vw, 13rem)). `scale` is the player's text size setting.
export const gameFont = '"Palatino Linotype","Book Antiqua",Palatino,"Times New Roman",serif'
export const fitProfiles = [
  {id:'desktop',label:'Desktop 1440 × 900',width:1440},
  {id:'laptop',label:'Laptop 1280 × 720',width:1280},
  {id:'fullhd',label:'Full HD 1920 × 1080',width:1920},
  {id:'iphone13',label:'iPhone 13 · 390 × 844',width:390},
  {id:'ipad',label:'iPad portrait · 820 × 1180',width:820}
]
const clamp = (min,value,max) => Math.min(max,Math.max(min,value))
export function boxMetrics(profile,scale = 1) {
  const vw = profile.width/100
  const fontSize = clamp(17,1.875*vw,38)*scale
  const safe = clamp(20,11*vw,208)
  return {fontSize,lineHeight:1.62,width:Math.min(76*16,profile.width-2*safe)}
}
// Greedy word wrap like the browser's (break-word for over-long words). `measure(text)` returns pixels.
export function wrapCount(text,width,measure) {
  let lines = 0
  for (const paragraph of String(text ?? '').split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (!words.length) {lines++; continue}
    let current = 0
    lines++
    const space = measure(' ')
    for (const word of words) {
      const w = measure(word)
      if (w > width) {lines += Math.ceil((current+w)/width)-1; current = (current+w)%width; continue}
      if (current && current+space+w > width) {lines++; current = w}
      else current += (current ? space : 0)+w
    }
  }
  return lines
}
export function fitReport(graph,profile,measure,{scale = 1,maxLines = 3} = {}) {
  const box = boxMetrics(profile,scale), rows = []
  for (const [id,node] of Object.entries(graph.nodes)) {
    if (node.kind !== 'line' || !node.text) continue
    const lines = wrapCount(node.text,box.width,measure)
    if (lines > maxLines) rows.push({id,lines,speaker:node.speaker,text:node.text})
  }
  return {box,rows:rows.sort((a,b) => b.lines-a.lines)}
}

// ---------- bug reports (docs/system-design.md §11 fields) ----------
export function bugReport(trace,{seed,browser,buildId = 'scriptorium (editor playtest)'} = {}) {
  const last = trace.steps.at(-1)
  const choices = trace.steps.filter(s => s.via !== undefined).map(s => s.via)
  return ['### Bug report','- seed: '+seed,'- graphHash: '+trace.graphHash,'- buildId: '+buildId,'- mask: (not tracked in the editor)',
    '- seq: '+trace.steps.length,'- input: choices ['+choices.join(', ')+']','- node: '+(last?.id ?? '—'),'- browser: '+browser,
    '- recorded: '+trace.at,trace.note ? '- note: '+trace.note : null,'',
    'Route: '+trace.steps.map(s => s.via === undefined ? s.id : '['+s.via+'] '+s.id).join(' → ')].filter(line => line !== null).join('\n')
}
