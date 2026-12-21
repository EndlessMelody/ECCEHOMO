import {has, isRecord, mediaFields} from './project.mjs'

const str = (v, max = Infinity) => typeof v === 'string' && v.length > 0 && v.length <= max
const uint = (v, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= 0 && v <= max

export function validate(graph) {
  const issues = [], edges = [], endings = [], witnesses = new Map()
  const flag = (code, node, field, message, severity = 'error') => issues.push({code, node, field, message, severity})
  const check = (valid, node, field, message) => { if (!valid) flag('INVALID_FIELD', node, field, message) }
  const shape = (value, keys, node, field = '') => {
    for (const key of keys) if (!has(value,key)) flag('REQUIRED', node, field + key, 'This field is required.')
    for (const key of Object.keys(value)) if (!keys.includes(key)) flag('UNKNOWN_FIELD', node, field + key, 'This field is not part of the runtime format.')
  }
  const ref = (value, node, field) => {
    check(value === null || str(value,128), node, field, 'Use an asset ID of up to 128 characters, or leave it blank.')
    if (str(value,128) && isRecord(graph.assets) && !has(graph.assets,value)) flag('ASSET_MISSING', node, field, 'Undefined asset “' + value + '”.', 'warning')
  }
  if (!isRecord(graph)) {
    flag('INVALID_GRAPH', null, '', 'The file must contain a graph object.')
    return {issues, count:null, endings, witnesses, edges, cyclic:false}
  }
  const nodes = isRecord(graph.nodes) ? graph.nodes : {}
  const ids = Object.keys(nodes)
  shape(graph, ['schema','seed','entry','assets','nodes'], null)
  check(graph.schema === 1, null, 'schema', 'Expected graph schema 1.')
  check(uint(graph.seed,0xffffffff), null, 'seed', 'The seed must be an integer from 0 to 4294967295.')
  check(isRecord(graph.nodes), null, 'nodes', 'Nodes must be an object.')
  check(isRecord(graph.assets), null, 'assets', 'Assets must be an object.')
  if (has(nodes,'__proto__') || (isRecord(graph.assets) && has(graph.assets,'__proto__'))) flag('RESERVED_KEY',null,'','The runtime parser does not preserve the __proto__ ID.')
  const entryExists = str(graph.entry,128) && has(nodes,graph.entry)
  if (!entryExists) flag('ENTRY_MISSING',null,'entry','Choose a valid start node.')

  const outgoing = new Map(ids.map(id => [id, []]))
  const incoming = new Map(ids.map(id => [id, []]))
  const connect = (from, to, port, index, field) => {
    if (!str(to,128) || !outgoing.has(to)) {
      flag('TARGET_MISSING',from,field,'Choose a valid target node' + (str(to) ? ' instead of «' + to + '».' : '.'))
      return
    }
    edges.push({from,to,port,index})
    outgoing.get(from).push(to)
    incoming.get(to).push(from)
  }
  for (const id of ids) {
    const node = nodes[id]
    check(str(id,128),id,'id','Node IDs must be between 1 and 128 characters.')
    if (!isRecord(node) || !['line','choice','end'].includes(node.kind)) {
      flag('INVALID_KIND',id,'kind','Invalid node type.')
      continue
    }
    if (node.kind === 'end') {
      shape(node,['kind'],id)
      endings.push(id)
    } else if (node.kind === 'line') {
      shape(node,['kind','speaker','text','next',...mediaFields,'cues'],id)
      check(str(node.speaker,64),id,'speaker','Enter a speaker name between 1 and 64 characters.')
      check(str(node.text),id,'text','Enter dialogue or narration.')
      connect(id,node.next,'next',-1,'next')
      for (const field of mediaFields) ref(node[field],id,field)
      check(Array.isArray(node.cues),id,'cues','Media cues must be a list.')
      if (Array.isArray(node.cues)) node.cues.forEach((cue,index) => {
        const field = 'cues.' + index + '.'
        if (!isRecord(cue)) return check(false,id,field,'A media cue must be an object.')
        shape(cue,['id','atMs','assetId'],id,field)
        check(str(cue.id),id,field+'id','Enter a cue ID.')
        check(uint(cue.atMs),id,field+'atMs','Enter a nonnegative integer in milliseconds.')
        ref(cue.assetId,id,field+'assetId')
      })
    } else {
      const options = Array.isArray(node.options) ? node.options : []
      shape(node,['kind','options'],id)
      if (options.length < 2) flag('MIN_OPTIONS',id,'options','Add at least two options.')
      const seen = new Set()
      options.forEach((option,index) => {
        const field = 'options.' + index + '.'
        if (!isRecord(option)) return check(false,id,field,'An option must be an object.')
        shape(option,['id','label','next'],id,field)
        check(str(option.id,64),id,field+'id','Option IDs must be between 1 and 64 characters.')
        if (seen.has(option.id)) flag('DUPLICATE_OPTION',id,field+'id','Each option in this node needs a unique ID.')
        seen.add(option.id)
        check(str(option.label),id,field+'label','Enter an option label.')
        connect(id,option.next,option.id,index,field+'next')
      })
    }
  }
  const parent = new Map()
  const reachable = []
  if (entryExists) { parent.set(graph.entry,null); reachable.push(graph.entry) }
  for (let i = 0; i < reachable.length; i++) {
    const from = reachable[i]
    for (const to of outgoing.get(from)) {
      if (parent.has(to)) continue
      parent.set(to,from)
      reachable.push(to)
    }
  }
  const canEnd = new Set(endings)
  const reverse = [...endings]
  for (let i = 0; i < reverse.length; i++) {
    for (const from of incoming.get(reverse[i])) {
      if (canEnd.has(from)) continue
      canEnd.add(from)
      reverse.push(from)
    }
  }
  let budget = 50000
  for (const end of endings) {
    if (!parent.has(end) || witnesses.size >= 32 || budget <= 0) continue
    const path = []
    let id = end
    while (id !== null && path.length < budget) { path.push(id); id = parent.get(id) }
    if (id === null) { budget -= path.length; witnesses.set(end,path.reverse()) }
  }
  for (const id of ids) {
    if (entryExists && !parent.has(id)) flag('UNREACHABLE',id,'','Connect this node to a route from the start node.')
    if (!canEnd.has(id)) flag('NO_END_ROUTE',id,'','Add a path to an ending.')
  }

  const visited = new Set(), ordered = []
  for (const id of ids) {
    if (visited.has(id)) continue
    visited.add(id)
    const stack = [{id,cursor:0}]
    while (stack.length) {
      const frame = stack.at(-1)
      const next = outgoing.get(frame.id)
      if (frame.cursor === next.length) { ordered.push(frame.id); stack.pop(); continue }
      const to = next[frame.cursor++]
      if (!visited.has(to)) { visited.add(to); stack.push({id:to,cursor:0}) }
    }
  }
  const seen = new Set()
  let cyclic = false, reachableCycle = false
  for (let index = ordered.length - 1; index >= 0; index--) {
    const root = ordered[index]
    if (seen.has(root)) continue
    const group = [root]
    seen.add(root)
    for (let i = 0; i < group.length; i++) {
      for (const from of incoming.get(group[i])) {
        if (seen.has(from)) continue
        seen.add(from)
        group.push(from)
      }
    }
    if (group.length === 1 && !outgoing.get(root).includes(root)) continue
    cyclic = true
    reachableCycle ||= parent.has(root)
    const escapes = canEnd.has(root)
    flag(escapes?'CYCLE_WITH_EXIT':'CYCLE_TRAP',root,'',escapes
      ? 'This route can loop before reaching an ending.'
      : 'The loop has no path to an ending.',escapes?'warning':'error')
  }
  let count = null
  if (entryExists && !reachableCycle && !issues.some(item => item.severity === 'error')) {
    const counts = new Map()
    for (const id of ordered) {
      counts.set(id,nodes[id].kind === 'end' ? 1n : outgoing.get(id).reduce((sum,to) => sum + counts.get(to),0n))
    }
    count = counts.get(graph.entry)
  }
  return {issues,count,endings,witnesses,edges,cyclic}
}
