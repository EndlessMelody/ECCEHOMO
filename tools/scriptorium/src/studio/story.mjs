// Story structure analysis: routes, endings, pacing, scenes and lint. Pure functions over graph schema 1.
const has = (map,id) => typeof id === 'string' && Object.hasOwn(map,id)

export function outgoing(node) {
  if (node?.kind === 'line') return [{to:node.next}]
  if (node?.kind === 'choice') return node.options.map(option => ({to:option.next,via:option.id,label:option.label}))
  return []
}

// The game's own reading model (src/app/readingTiming.ts): 160 words per minute, text revealed at
// 40 graphemes per second, the slower of the two, plus a 350 ms buffer before Auto advances.
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('vi',{granularity:'grapheme'}) : null
const graphemes = text => segmenter ? [...segmenter.segment(text)].length : Array.from(text).length
export function lineSeconds(text) {
  const t = String(text ?? '').trim()
  const tokens = t ? t.split(/\s+/u).length : 0
  return Math.max(tokens*60/160,graphemes(t)/40)+.35
}

// Follows a route from `start`. `picks` maps a choice ID to an option index (default 0).
export function followRoute(graph,start,picks = new Map(),limit = 20000) {
  const steps = [], seen = new Set()
  let id = start, stop = 'end', via
  while (true) {
    if (!has(graph.nodes,id)) {stop = 'missing'; steps.push({id,missing:true}); break}
    if (seen.has(id)) {stop = 'loop'; steps.push({id,loop:true}); break}
    if (steps.length >= limit) {stop = 'limit'; break}
    seen.add(id)
    const node = graph.nodes[id]
    steps.push(via === undefined ? {id} : {id,via})
    via = undefined
    if (node.kind === 'end') break
    if (node.kind === 'line') id = node.next
    else {
      const index = Math.min(Math.max(0,picks.get(id) ?? 0),node.options.length-1)
      via = node.options[index]?.id
      id = node.options[index]?.next
    }
  }
  return {steps,stop}
}

export function reachableFrom(graph,start) {
  const seen = new Set(), queue = has(graph.nodes,start) ? [start] : []
  for (const id of queue) {
    if (seen.has(id)) continue
    seen.add(id)
    for (const link of outgoing(graph.nodes[id])) if (has(graph.nodes,link.to) && !seen.has(link.to)) queue.push(link.to)
  }
  return seen
}
export const endingsReachable = (graph,start) => [...reachableFrom(graph,start)].filter(id => graph.nodes[id].kind === 'end')

// Shortest number of steps from every node to any ending (reverse BFS). Infinity: no way out.
export function stepsToEnd(graph) {
  const incoming = new Map(), dist = new Map(), queue = []
  for (const [id,node] of Object.entries(graph.nodes)) {
    for (const link of outgoing(node)) if (has(graph.nodes,link.to)) {
      if (!incoming.has(link.to)) incoming.set(link.to,[])
      incoming.get(link.to).push(id)
    }
    if (node.kind === 'end') {dist.set(id,0); queue.push(id)}
  }
  for (let i = 0; i < queue.length; i++) for (const from of incoming.get(queue[i]) ?? []) if (!dist.has(from)) {dist.set(from,dist.get(queue[i])+1); queue.push(from)}
  return dist
}

// Seeded random playthroughs: a uniform pick at every choice. Deterministic for a seed.
export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {a = (a+0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15),t | 1); t ^= t+Math.imul(t ^ (t >>> 7),t | 61); return ((t ^ (t >>> 14)) >>> 0)/4294967296}
}
export function simulateEndings(graph,{runs = 1000,seed = 1,maxSteps = 20000} = {}) {
  const random = mulberry32(seed), counts = new Map(), stuck = new Map()
  let totalSeconds = 0, totalLines = 0, finished = 0
  const seconds = new Map()
  const cost = id => {let s = seconds.get(id); if (s === undefined) seconds.set(id,s = graph.nodes[id].kind === 'line' ? lineSeconds(graph.nodes[id].text) : 0); return s}
  for (let run = 0; run < runs; run++) {
    let id = graph.entry, steps = 0, time = 0, lines = 0
    while (has(graph.nodes,id) && steps++ < maxSteps) {
      const node = graph.nodes[id]
      if (node.kind === 'end') break
      if (node.kind === 'line') {time += cost(id); lines++; id = node.next}
      else id = node.options[Math.floor(random()*node.options.length)]?.next
    }
    if (has(graph.nodes,id) && graph.nodes[id].kind === 'end') {
      counts.set(id,(counts.get(id) ?? 0)+1); finished++; totalSeconds += time; totalLines += lines
    } else stuck.set(String(id),(stuck.get(String(id)) ?? 0)+1)
  }
  const allEndings = Object.keys(graph.nodes).filter(id => graph.nodes[id].kind === 'end')
  const reachable = new Set(endingsReachable(graph,graph.entry))
  return {runs,seed,finished,stuck:[...stuck].map(([id,n]) => ({id,count:n})),
    endings:allEndings.map(id => ({id,count:counts.get(id) ?? 0,share:(counts.get(id) ?? 0)/Math.max(1,runs),reachable:reachable.has(id)})).sort((a,b) => b.count-a.count),
    unreachable:allEndings.filter(id => !reachable.has(id)),
    averageMinutes:finished ? totalSeconds/finished/60 : 0,averageLines:finished ? totalLines/finished : 0}
}

// Pacing along a route: time per line, choice points, background and music changes.
export function pacing(graph,steps) {
  const points = []
  let time = 0, sinceChoice = 0, longest = {seconds:0,from:null,to:null}, stretchStart = null, bg = null, bgm = null
  for (const step of steps) {
    const node = graph.nodes[step.id]
    if (!node) continue
    if (node.kind === 'line') {
      const s = lineSeconds(node.text)
      const point = {id:step.id,start:time,seconds:s,speaker:node.speaker,words:String(node.text ?? '').trim().split(/\s+/).filter(Boolean).length}
      if (node.background && node.background !== bg) {point.background = node.background; bg = node.background}
      if (node.bgm && node.bgm !== bgm) {point.bgm = node.bgm; bgm = node.bgm}
      points.push(point)
      if (stretchStart === null) stretchStart = step.id
      time += s; sinceChoice += s
      if (sinceChoice > longest.seconds) longest = {seconds:sinceChoice,from:stretchStart,to:step.id}
    } else if (node.kind === 'choice') {
      points.push({id:step.id,start:time,seconds:0,choice:true,options:node.options.length})
      sinceChoice = 0; stretchStart = null
    } else points.push({id:step.id,start:time,seconds:0,end:true})
  }
  return {points,seconds:time,choices:points.filter(p => p.choice).length,lines:points.filter(p => p.seconds > 0).length,longestWithoutChoice:longest}
}

// ---------- scenes ----------
// Scene suggestions from ID prefixes: "c12.q", "c12.b0.3" → scene "c12".
export function suggestScenes(graph) {
  const groups = new Map()
  for (const id of Object.keys(graph.nodes)) {
    const key = id.includes('.') ? id.slice(0,id.indexOf('.')) : id.replace(/[-_]?\d+$/,'') || id
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key).push(id)
  }
  return [...groups].map(([key,nodes]) => ({id:'scene-'+key,name:key,status:'draft',nodes}))
}
export function sceneIndex(scenes) {
  const map = new Map()
  for (const scene of scenes) for (const id of scene.nodes) if (!map.has(id)) map.set(id,scene.id)
  return map
}
export function sceneReport(graph,scenes,issues = []) {
  const index = sceneIndex(scenes), errorsByNode = new Map()
  for (const issue of issues) if (issue.severity === 'error') errorsByNode.set(issue.node,(errorsByNode.get(issue.node) ?? 0)+1)
  const rows = scenes.map(scene => {
    let words = 0, lines = 0, choices = 0, endings = 0, errors = 0, present = 0, seconds = 0
    for (const id of scene.nodes) {
      const node = graph.nodes[id]
      if (!node) continue
      present++
      errors += errorsByNode.get(id) ?? 0
      if (node.kind === 'line') {lines++; words += String(node.text ?? '').trim().split(/\s+/).filter(Boolean).length; seconds += lineSeconds(node.text)}
      if (node.kind === 'choice') choices++
      if (node.kind === 'end') endings++
    }
    return {...scene,present,missing:scene.nodes.length-present,words,lines,choices,endings,errors,minutes:seconds/60}
  })
  // Scene-level map: an edge for every link that crosses a scene boundary.
  const edges = new Map()
  for (const [id,node] of Object.entries(graph.nodes)) {
    const from = index.get(id)
    if (!from) continue
    for (const link of outgoing(node)) {
      const to = index.get(link.to)
      if (to && to !== from) edges.set(from+'→'+to,{from,to,count:(edges.get(from+'→'+to)?.count ?? 0)+1})
    }
  }
  const unassigned = Object.keys(graph.nodes).filter(id => !index.has(id)).length
  return {rows,edges:[...edges.values()],unassigned}
}

// ---------- lint ----------
export const lintRules = [
  {id:'same-target',label:'Options that lead to the same place',severity:'warning'},
  {id:'same-label',label:'Options with identical labels',severity:'warning'},
  {id:'empty-label',label:'Options without a label',severity:'warning'},
  {id:'single-option',label:'Choices with one option',severity:'info'},
  {id:'long-line',label:'Lines over the length limit',severity:'warning'},
  {id:'empty-text',label:'Dialogue without text',severity:'warning'},
  {id:'no-speaker',label:'Dialogue without a speaker',severity:'info'},
  {id:'self-link',label:'Nodes that link to themselves',severity:'warning'},
  {id:'unknown-asset',label:'Media that is not in the asset list',severity:'warning'},
  {id:'dead-end',label:'Nodes with no way to an ending',severity:'warning'}
]
const media = ['background','actor','bgm','voice','video']
export function lint(graph,{disabled = [],maxChars = 220} = {}) {
  const off = new Set(disabled), out = []
  const flag = (rule,node,field,message) => {if (!off.has(rule)) out.push({rule,node,field,message,severity:lintRules.find(r => r.id === rule).severity})}
  const assets = graph.assets ?? {}
  const toEnd = off.has('dead-end') ? null : stepsToEnd(graph)
  for (const [id,node] of Object.entries(graph.nodes)) {
    if (node.kind === 'choice') {
      const targets = new Map(), labels = new Map()
      node.options.forEach((option,i) => {
        if (targets.has(option.next)) flag('same-target',id,'options.'+i+'.next','Options '+targets.get(option.next)+' and '+option.id+' both go to '+option.next+'.')
        else targets.set(option.next,option.id)
        const label = String(option.label ?? '').trim().toLocaleLowerCase('vi')
        if (!label) flag('empty-label',id,'options.'+i+'.label','Option '+option.id+' has no label.')
        else if (labels.has(label)) flag('same-label',id,'options.'+i+'.label','Options '+labels.get(label)+' and '+option.id+' read the same.')
        else labels.set(label,option.id)
        if (option.next === id) flag('self-link',id,'options.'+i+'.next','Option '+option.id+' returns to this choice.')
      })
      if (node.options.length === 1) flag('single-option',id,'options','Only one option: the player has no real choice.')
    }
    if (node.kind === 'line') {
      const text = String(node.text ?? '')
      if (!text.trim()) flag('empty-text',id,'text','No dialogue yet.')
      else if (text.length > maxChars) flag('long-line',id,'text',text.length+' characters (limit '+maxChars+').')
      if (!String(node.speaker ?? '').trim()) flag('no-speaker',id,'speaker','No speaker.')
      if (node.next === id) flag('self-link',id,'next','Links to itself.')
      for (const field of media) if (typeof node[field] === 'string' && node[field] && !Object.hasOwn(assets,node[field])) flag('unknown-asset',id,field,field+' "'+node[field]+'" is not in the asset list.')
    }
    if (toEnd && !toEnd.has(id)) flag('dead-end',id,'','No route from here reaches an ending.')
  }
  return out
}
