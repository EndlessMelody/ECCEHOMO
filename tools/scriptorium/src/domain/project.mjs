export const mediaFields = ['background', 'actor', 'bgm', 'voice', 'video']
export const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
export const has = (map, id) => Object.hasOwn(map, id)
export const links = node => node.kind === 'line'
  ? [{ to: node.next, port: 'next', index: -1 }]
  : node.kind === 'choice' ? node.options.map((option, index) => ({ to: option.next, port: option.id, index })) : []

export function parseUnique(text) {
  if (text.length > 16_000_000) throw Error('The file exceeds 16 million characters.')
  text = text.replace(/^\uFEFF/, '')
  const value = JSON.parse(text)
  const token = /"(?:[^"\\]|\\[\s\S])*"|[\[\]{},:]|[^\s\[\]{},:]+/g
  const stack = []
  for (const [part] of text.matchAll(token)) {
    if (part === '{' || part === '[') {
      stack.push({ keys: part === '{' ? new Set() : null, key: part === '{' })
      if (stack.length > 200) throw Error('The file is nested too deeply.')
    } else if (part === '}' || part === ']') stack.pop()
    else {
      const container = stack.at(-1)
      if (container?.keys && part === ',') container.key = true
      else if (container?.key && part.startsWith('"')) {
        const key = JSON.parse(part)
        if (container.keys.has(key)) throw Error('Duplicate JSON key: ' + key)
        container.keys.add(key)
        container.key = false
      }
    }
    if (/^-?\d/.test(part) && !Number.isFinite(Number(part))) throw Error('A number is outside the supported JSON range.')
  }
  return value
}

function guardGraph(graph) {
  if (!isRecord(graph) || graph.schema !== 1 || !isRecord(graph.nodes) || !isRecord(graph.assets)) throw Error('Expected a schema 1 graph with nodes and assets.')
  if (has(graph.nodes, '__proto__') || has(graph.assets, '__proto__')) throw Error('The runtime parser does not support __proto__ as an ID.')
  for (const [id, node] of Object.entries(graph.nodes)) {
    if (!isRecord(node) || !['line','choice','end'].includes(node.kind)) throw Error('Unsupported node type: ' + id)
    if (node.kind === 'choice' && (!Array.isArray(node.options) || node.options.some(option => !isRecord(option)))) throw Error('Invalid choice options: ' + id)
    if (node.kind === 'line' && (!Array.isArray(node.cues) || node.cues.some(cue => !isRecord(cue)))) throw Error('Invalid media cues: ' + id)
  }
}

// Story layout: longest-path ranks left to right, barycentric lanes for branches, and long
// stories wrapped into bands at narrow points (usually a chapter's main line) so that the
// whole map keeps a readable aspect ratio at 20,000+ nodes. Runs in O(nodes + edges).
export const COLUMN = 240, ROW = 168, BAND_GAP = 260
export function autoLayout(graph) {
  const nodes = graph.nodes, ids = Object.keys(nodes)
  const order = new Map(ids.map((id, i) => [id, i]))
  const succ = ids.map(id => links(nodes[id]).map(link => order.get(link.to)).filter(i => i !== undefined))
  // Iterative DFS from the entry, then from any node it cannot reach, to find back edges.
  const state = new Uint8Array(ids.length), post = [], back = new Set()
  const roots = has(nodes, graph.entry) ? [order.get(graph.entry), ...ids.keys()] : [...ids.keys()]
  for (const root of roots) {
    if (state[root]) continue
    const stack = [[root, 0]]
    state[root] = 1
    while (stack.length) {
      const frame = stack.at(-1), [v, i] = frame
      if (i === succ[v].length) { state[v] = 2; post.push(v); stack.pop(); continue }
      frame[1]++
      const w = succ[v][i]
      if (state[w] === 1) back.add(v * 4294967296 + i)
      else if (!state[w]) { state[w] = 1; stack.push([w, 0]) }
    }
  }
  const rank = new Int32Array(ids.length)
  const preds = ids.map(() => [])
  for (let k = post.length - 1; k >= 0; k--) {
    const v = post[k]
    succ[v].forEach((w, i) => {
      if (back.has(v * 4294967296 + i)) return
      if (rank[v] + 1 > rank[w]) rank[w] = rank[v] + 1
      preds[w].push(v * 8 + Math.min(i, 7))
    })
  }
  let ranks = 0
  for (const r of rank) ranks = Math.max(ranks, r + 1)
  const byRank = Array.from({length: ranks}, () => [])
  for (let k = post.length - 1; k >= 0; k--) byRank[rank[post[k]]].push(post[k])
  // Lanes: order each rank by the mean lane of its parents, keeping choice options in order.
  const lane = new Float64Array(ids.length)
  for (const column of byRank) {
    const key = new Map(column.map(v => {
      const from = preds[v]
      if (!from.length) return [v, [Infinity, order.get(ids[v])]]
      let sum = 0
      for (const p of from) sum += lane[Math.floor(p / 8)] + (p % 8) * .01
      return [v, [sum / from.length, 0]]
    }))
    column.sort((a, b) => key.get(a)[0] - key.get(b)[0] || key.get(a)[1] - key.get(b)[1] || a - b)
    column.forEach((v, i) => { lane[v] = i })
  }
  // Band width: aim for roughly 16:10 over the whole map, then snap each break to a narrow rank.
  const mean = ids.length / Math.max(1, ranks)
  const bandHeight = (mean * 1.4 + 1) * ROW + BAND_GAP
  const target = ranks <= 48 ? ranks : Math.max(24, Math.round(Math.sqrt(1.6 * bandHeight * ranks / COLUMN)))
  const breaks = [0]
  while (breaks.at(-1) + target < ranks) {
    const from = breaks.at(-1), lo = from + Math.round(target * .8), hi = Math.min(ranks - 1, from + Math.round(target * 1.2))
    let best = from + target
    for (let r = lo; r <= hi; r++) if (byRank[r].length < byRank[best].length) best = r
    breaks.push(best)
  }
  breaks.push(ranks)
  const result = {}
  let top = 78
  for (let b = 0; b + 1 < breaks.length; b++) {
    let tallest = 1
    for (let r = breaks[b]; r < breaks[b + 1]; r++) {
      tallest = Math.max(tallest, byRank[r].length)
      for (const v of byRank[r]) result[ids[v]] = { x: 46 + (r - breaks[b]) * COLUMN, y: top + lane[v] * ROW }
    }
    top += tallest * ROW + BAND_GAP
  }
  return Object.fromEntries(ids.map(id => [id, result[id]]))
}

export function makeProject(graph, title, original = null, demo = false) {
  return { project: 'scriptorium', version: 1, title, graph, layout: autoLayout(graph),
    viewport: { x: 0, y: 0, zoom: 1 }, notes: {}, editorial: [], checkpoints: [], facts: [], original, demo }
}

// Only translate known legacy enum values. Names, dialogue, notes and IDs are project content.
const legacyTypes = new Map([
  ['Nhân vật','Character'],['Thế giới','World'],['Dòng thời gian','Timeline'],['Tri thức / vật phẩm','Knowledge / inventory']
])
const legacyStates = new Map([
  ['Chính sử','Canon'],['Đề xuất','Proposed'],['Lịch sử','Historical'],['Diễn giải','Interpretation'],['Ngừng dùng','Deprecated']
])
const legacyFactKinds = new Map([['Vật phẩm','Inventory'],['Tri thức','Knowledge']])
const legacyFactActions = new Map([
  ['Ghi có','Set present'],['Ghi không','Set absent'],['Yêu cầu có','Require present'],['Yêu cầu không','Require absent']
])

export function importProject(text, name) {
  const input = parseUnique(text)
  if (input?.project !== 'scriptorium') {
    guardGraph(input)
    return makeProject(input, name.replace(/\.json$/i, ''), text)
  }
  if (input.version !== 1) throw Error('Unsupported project version.')
  guardGraph(input.graph)
  if (typeof input.title !== 'string' || !isRecord(input.layout) || !isRecord(input.notes) ||
      !isRecord(input.viewport) || !Array.isArray(input.editorial) || !Array.isArray(input.checkpoints)) throw Error('The project is missing layout or notes data.')
  if (![input.viewport.x, input.viewport.y, input.viewport.zoom].every(Number.isFinite) || input.viewport.zoom < 0.01 || input.viewport.zoom > 2) throw Error('Invalid viewport.')
  for (const position of Object.values(input.layout)) {
    if (!isRecord(position) || ![position.x, position.y].every(Number.isFinite)) throw Error('Invalid node position.')
  }
  for (const value of Object.values(input.notes)) if (typeof value !== 'string') throw Error('Invalid notes.')
  for (const item of input.editorial) {
    if (!isRecord(item) || ['id','type','name','status','details','node','related'].some(key => typeof item[key] !== 'string')) throw Error('Invalid editorial records.')
    item.type=legacyTypes.get(item.type)??item.type
    item.status=legacyStates.get(item.status)??item.status
  }
  for (const checkpoint of input.checkpoints) {
    if (!isRecord(checkpoint) || typeof checkpoint.name !== 'string' || !Array.isArray(checkpoint.trail) ||
        checkpoint.trail.some(step => !isRecord(step) || typeof step.id !== 'string' || (step.via !== undefined && typeof step.via !== 'string'))) throw Error('Invalid playtest checkpoint.')
  }
  if (Array.isArray(input.facts)) for(const rule of input.facts) if(isRecord(rule)) {
    rule.kind=legacyFactKinds.get(rule.kind)??rule.kind
    rule.action=legacyFactActions.get(rule.action)??rule.action
  }
  if (input.facts!==undefined && (!Array.isArray(input.facts) || input.facts.length>200 || input.facts.some(rule=>
    !isRecord(rule) || ['id','node','subject','fact','kind','action'].some(key=>typeof rule[key]!=='string') ||
    !['Inventory','Knowledge'].includes(rule.kind) || !['Set present','Set absent','Require present','Require absent'].includes(rule.action) ||
    rule.subject.length>120 || rule.fact.length>120))) throw Error('Invalid project condition rules.')
  if (input.original !== null && typeof input.original !== 'string') throw Error('The original file in this project is invalid.')
  return input
}

export function renameNode(project, from, to) {
  if (!to || to.length > 128 || to === '__proto__' || has(project.graph.nodes, to)) throw Error('The new ID must be unique and between 1 and 128 characters.')
  const {graph} = project
  graph.nodes = Object.fromEntries(Object.entries(graph.nodes).map(([id, node]) => [id === from ? to : id, node]))
  if (graph.entry === from) graph.entry = to
  for (const node of Object.values(graph.nodes)) {
    if (node.kind === 'line' && node.next === from) node.next = to
    if (node.kind === 'choice') for (const option of node.options) if (option.next === from) option.next = to
  }
  for (const map of [project.layout, project.notes]) {
    if (!has(map, from)) continue
    Object.defineProperty(map, to, { value: map[from], enumerable: true, configurable: true, writable: true })
    delete map[from]
  }
  for (const item of [...project.editorial,...(project.facts??[])]) if (item.node === from) item.node = to
  for (const checkpoint of project.checkpoints) for (const step of checkpoint.trail) if (step.id === from) step.id = to
}

export function newNode(kind) {
  if (kind === 'end') return { kind }
  if (kind === 'choice') return { kind, options: ['a', 'b'].map(id => ({id, label: '', next: ''})) }
  return { kind: 'line', speaker: 'NAR', text: '', next: '', ...Object.fromEntries(mediaFields.map(key => [key, null])), cues: [] }
}

export function runtimeText(project) {
  if (project.original) {
    try {
      if (JSON.stringify(parseUnique(project.original)) === JSON.stringify(project.graph)) return project.original
    } catch { /* A portable draft may carry an unavailable original. */ }
  }
  return JSON.stringify(project.graph, null, 2) + '\n'
}
