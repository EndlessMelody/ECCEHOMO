// Story language service for graph schema 1 JSON. Editor-agnostic and DOM-free:
// the CodeMirror layer (P-006) maps these results onto decorations, tooltips and commands.
// One linear scan indexes node ranges and `next` references; anything finer is computed lazily
// inside a single node's slice, so a 20,000-node document stays cheap.
import {validate} from '../domain/validate.mjs'
import {links,mediaFields,isRecord} from '../domain/project.mjs'
import {shortText} from '../ui.mjs'

export const formatGraph = graph => JSON.stringify(graph, null, 2) + '\n'

const WS = new Set([32,9,10,13])
function readString(text, i) {
  // i is at the opening quote. Returns the index after the closing quote.
  let j = i + 1
  for (;;) {
    const c = text.charCodeAt(j)
    if (c === 34) return j + 1
    if (c === 92) j += 2
    else if (Number.isNaN(c)) return text.length
    else j++
  }
}
const decode = (text, from, to) => {
  const raw = text.slice(from, to)
  return raw.indexOf('\\') < 0 ? raw.slice(1, -1) : JSON.parse(raw)
}

// Walks `text` from `start` to `end`, calling visit(kind, from, to, path) for every scalar value
// and for object/array openings ('open') and closings ('close'). `path` is shared and mutated.
function walk(text, start, end, path, visit) {
  const stack = []
  let i = start, expectKey = false
  while (i < end) {
    const c = text.charCodeAt(i)
    if (WS.has(c)) {i++; continue}
    const top = stack.at(-1)
    if (c === 123 || c === 91) { // { [
      visit('open', i, i + 1, path)
      stack.push({object:c === 123, index:0, from:i})
      expectKey = c === 123
      if (c === 91) path.push(0)
      i++; continue
    }
    if (c === 125 || c === 93) { // } ]
      const frame = stack.pop()
      if (!frame) return i
      if (!frame.object) path.pop()
      visit('close', frame.from, i + 1, path)
      if (stack.length && stack.at(-1).object) path.pop()
      expectKey = false
      i++
      if (!stack.length) return i
      continue
    }
    if (c === 44) { // ,
      if (top && !top.object) {top.index++; path[path.length - 1] = top.index}
      else if (top?.object) expectKey = true
      i++; continue
    }
    if (c === 58) {i++; continue} // :
    if (c === 34) {
      const to = readString(text, i)
      if (expectKey && top?.object) {
        path.push(decode(text, i, to))
        visit('key', i, to, path)
        expectKey = false
      } else {
        visit('string', i, to, path)
        if (top?.object) path.pop()
      }
      i = to; continue
    }
    // number, true, false, null
    let j = i
    while (j < end && !WS.has(text.charCodeAt(j)) && !',]}'.includes(text[j])) j++
    visit('scalar', i, j, path)
    if (top?.object) path.pop()
    i = j
  }
  return i
}

// Index: node ranges (sorted by position) and every `next` / `entry` reference.
export function indexText(text) {
  const nodes = new Map(), order = [], refs = []
  let entry = null, nodesFrom = -1, nodesTo = -1, current = null
  const path = []
  walk(text, 0, text.length, path, (kind, from, to, p) => {
    if (p.length === 1 && p[0] === 'entry' && kind === 'string') entry = {from, to, value:decode(text, from, to)}
    if (p.length === 1 && p[0] === 'nodes') {
      if (kind === 'open') nodesFrom = from
      if (kind === 'close') nodesTo = to
    }
    if (p.length === 2 && p[0] === 'nodes') {
      if (kind === 'key') current = {id:p[1], keyFrom:from, keyTo:to, from, to}
      if (kind === 'close' && current) {current.to = to; nodes.set(current.id, current); order.push(current); current = null}
    }
    if (kind === 'string' && p[0] === 'nodes' && p.at(-1) === 'next' && p.length >= 3) {
      refs.push({from, to, value:decode(text, from, to), node:p[1], field:p.slice(2).join('.')})
    }
  })
  return {nodes, order, refs, entry, nodesFrom, nodesTo, length:text.length}
}

export function nodeAt(index, pos) {
  let lo = 0, hi = index.order.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, node = index.order[mid]
    if (pos < node.from) hi = mid - 1
    else if (pos > node.to) lo = mid + 1
    else return node
  }
  return null
}

// `src` is a string or anything with slice(from, to) and length (a CodeMirror Text adapter),
// so the editor never has to materialise a 6 MB string for a cursor move.
const sliceOf = (src, from, to) => src.slice(Math.max(0, from), Math.min(src.length, to))

// Breadcrumb path at `pos`, e.g. ['nodes','c12.q','options',1,'next'].
export function pathAt(src, index, pos) {
  const node = nodeAt(index, pos)
  if (!node) {
    if (index.nodesFrom >= 0 && pos > index.nodesFrom && pos < index.nodesTo) return ['nodes']
    // Top-level keys sit at an indent of exactly two spaces.
    const base = Math.max(0, pos - 20000), chunk = sliceOf(src, base, pos + 300)
    const line = chunk.lastIndexOf('\n  "', pos - base)
    if (line < 0) return []
    const end = chunk.indexOf('"', line + 4)
    return end > 0 ? [chunk.slice(line + 4, end)] : []
  }
  const path = ['nodes', node.id]
  let found = path.slice()
  const base = node.keyFrom, text = sliceOf(src, base, node.to)
  const valueStart = text.indexOf('{', node.keyTo - base)
  if (valueStart < 0 || pos < valueStart + base) return found
  walk(text, valueStart, text.length, [], (kind, from, to, p) => {
    if (from + base <= pos && pos <= to + base && (kind === 'key' || kind === 'string' || kind === 'scalar' || kind === 'open')) found = path.concat(p)
  })
  return found
}

// Range of a validator field such as 'options.0.next' or 'speaker' inside node `id`.
export function fieldRange(src, index, id, field) {
  const node = index.nodes.get(id)
  if (!node) return null
  if (!field || field === 'id') return {from:node.keyFrom, to:node.keyTo}
  const want = field.split('.').map(part => /^\d+$/.test(part) ? Number(part) : part)
  const base = node.keyFrom, text = sliceOf(src, base, node.to)
  const valueStart = text.indexOf('{', node.keyTo - base)
  let range = null, keyRange = null
  walk(text, valueStart, text.length, [], (kind, from, to, p) => {
    if (range || p.length !== want.length || !p.every((part, i) => part === want[i])) return
    if (kind === 'key') keyRange = {from:from + base, to:to + base}
    else if (kind !== 'close') range = kind === 'open' ? {from:from + base, to:from + base + 1} : {from:from + base, to:to + base}
  })
  if (range) return range
  if (keyRange) return keyRange
  // Missing field: point at the closest existing ancestor.
  return want.length > 1 ? fieldRange(src, index, id, want.slice(0, -1).join('.')) : {from:node.keyFrom, to:node.keyTo}
}

export const refAt = (index, pos) => index.refs.find(ref => pos >= ref.from && pos <= ref.to) ??
  (index.entry && pos >= index.entry.from && pos <= index.entry.to ? {...index.entry, node:null, field:'entry'} : null)

export function definitionAt(text, index, pos) {
  const ref = refAt(index, pos)
  if (ref) return index.nodes.get(ref.value) ?? null
  const node = nodeAt(index, pos)
  return node && pos >= node.keyFrom && pos <= node.keyTo ? node : null
}

export function referencesTo(index, id) {
  const out = index.refs.filter(ref => ref.value === id)
  if (index.entry?.value === id) out.unshift({...index.entry, node:null, field:'entry'})
  return out
}

// Completion context and options at `pos`. Returns {from, to, options:[{label, detail, type}]} or null.
export function completionsAt(text, index, graph, pos) {
  const path = pathAt(text, index, pos)
  const last = path.at(-1)
  // Find the string literal around the cursor.
  const back = sliceOf(text, pos - 2000, pos)
  const lineStart = pos - back.length + back.lastIndexOf('\n') + 1
  const before = sliceOf(text, lineStart, pos)
  const quote = before.lastIndexOf('"')
  const colon = before.lastIndexOf(':')
  if (quote < 0 || quote < colon || !before.slice(0, quote).trimEnd().endsWith(':')) return null
  const from = lineStart + quote + 1
  const ahead = sliceOf(text, pos, pos + 400), close = ahead.indexOf('"')
  const to = close >= 0 && !ahead.slice(0, close).includes('\n') ? pos + close : pos
  const nodes = isRecord(graph?.nodes) ? graph.nodes : {}
  if (last === 'next' || (path.length === 1 && path[0] === 'entry')) {
    return {from, to, options:Object.keys(nodes).slice(0, 50000).map(id => ({label:id, detail:preview(nodes[id]), type:'node'}))}
  }
  if (last === 'kind') return {from, to, options:[['line','Dialogue'],['choice','Choice'],['end','Ending']].map(([label, detail]) => ({label, detail, type:'kind'}))}
  if (last === 'speaker') {
    const counts = new Map()
    for (const node of Object.values(nodes)) if (node?.kind === 'line' && typeof node.speaker === 'string') counts.set(node.speaker, (counts.get(node.speaker) ?? 0) + 1)
    return {from, to, options:[...counts].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({label, detail:count + ' lines', type:'speaker'}))}
  }
  if (mediaFields.includes(last) || last === 'assetId') {
    return {from, to, options:Object.keys(isRecord(graph?.assets) ? graph.assets : {}).map(label => ({label, detail:'asset', type:'asset'}))}
  }
  return null
}

export function preview(node) {
  if (!isRecord(node)) return ''
  const text = shortText(node).replace(/\s+/g, ' ')
  const short = text.length > 60 ? text.slice(0, 59) + '…' : text
  return node.kind === 'line' ? (node.speaker || 'Speaker') + ': ' + short : node.kind === 'choice' ? 'Choice: ' + short : 'Ending'
}

// Inlay hints for `next` references inside [from, to].
export function inlayHints(index, graph, from = 0, to = Infinity) {
  const nodes = isRecord(graph?.nodes) ? graph.nodes : {}
  const out = []
  // refs are in document order: binary search the first in range.
  let lo = 0, hi = index.refs.length
  while (lo < hi) {const mid = (lo + hi) >> 1; if (index.refs[mid].to < from) lo = mid + 1; else hi = mid}
  for (let i = lo; i < index.refs.length && index.refs[i].from <= to; i++) {
    const ref = index.refs[i]
    out.push({pos:ref.to, text:Object.hasOwn(nodes, ref.value) ? '→ ' + preview(nodes[ref.value]) : '→ missing node', missing:!Object.hasOwn(nodes, ref.value)})
  }
  return out
}

export function hoverAt(text, index, graph, pos) {
  const target = definitionAt(text, index, pos)
  if (!target) return null
  const node = graph?.nodes?.[target.id]
  const incoming = referencesTo(index, target.id).length
  return {id:target.id, kind:node?.kind ?? 'missing', title:preview(node), incoming, outgoing:node ? links(node).length : 0, start:graph?.entry === target.id}
}

// Parse and validate. Returns {graph|null, diagnostics:[{from,to,severity,message,code,node,field}]}.
export function diagnose(text, index = null) {
  let graph
  try {graph = JSON.parse(text)}
  catch (error) {
    const at = /position (\d+)/.exec(error.message)
    const pos = at ? Math.min(text.length, Number(at[1])) : text.length
    return {graph:null, diagnostics:[{from:Math.max(0, pos - 1), to:Math.min(text.length, pos + 1), severity:'error', code:'JSON_SYNTAX', message:error.message.replace(/^JSON\.parse: /, ''), node:null, field:''}]}
  }
  index ??= indexText(text)
  const result = validate(graph)
  const diagnostics = result.issues.map(issue => {
    const range = issue.node !== null && index.nodes.has(issue.node) ? fieldRange(text, index, issue.node, issue.field)
      : issue.field === 'entry' && index.entry ? {from:index.entry.from, to:index.entry.to} : {from:0, to:Math.min(1, text.length)}
    return {...range, severity:issue.severity, message:issue.message, code:issue.code, node:issue.node, field:issue.field}
  })
  return {graph, diagnostics, result}
}

// Quick fixes are descriptors; the host applies them through its own edit()/undo pipeline.
export function quickFixes(diagnostic, graph) {
  const fixes = []
  if (diagnostic.code === 'TARGET_MISSING' && diagnostic.node) {
    const node = graph?.nodes?.[diagnostic.node]
    const field = diagnostic.field.split('.')
    const target = field.reduce((value, key) => value?.[key], node)
    if (typeof target === 'string' && target) fixes.push({id:'create-line', label:'Create dialogue node “' + target + '”', node:diagnostic.node, field:diagnostic.field, target})
    fixes.push({id:'pick-target', label:'Choose an existing node…', node:diagnostic.node, field:diagnostic.field})
  }
  if (diagnostic.code === 'UNREACHABLE') fixes.push({id:'delete-node', label:'Delete unreachable node', node:diagnostic.node})
  if (diagnostic.code === 'NO_END_ROUTE' && graph?.nodes?.[diagnostic.node]?.kind === 'line') fixes.push({id:'route-to-end', label:'Send this line to a new ending', node:diagnostic.node})
  if (diagnostic.code === 'MIN_OPTIONS') fixes.push({id:'add-option', label:'Add an option', node:diagnostic.node})
  if (diagnostic.code === 'DUPLICATE_OPTION') fixes.push({id:'rename-option', label:'Make option ID unique', node:diagnostic.node, field:diagnostic.field})
  if (diagnostic.code === 'ENTRY_MISSING') fixes.push({id:'pick-entry', label:'Choose a start node…'})
  return fixes
}

// Applies a quick-fix descriptor to a mutable graph draft. Returns the node to reveal.
export function applyFix(graph, fix, newLineNode) {
  const node = graph.nodes[fix.node]
  if (fix.id === 'create-line') {
    graph.nodes[fix.target] = newLineNode()
    const endId = uniqueId(graph.nodes, fix.target + '.end')
    graph.nodes[endId] = {kind:'end'}
    graph.nodes[fix.target].next = endId
    return fix.target
  }
  if (fix.id === 'delete-node') {delete graph.nodes[fix.node]; return null}
  if (fix.id === 'route-to-end') {const endId = uniqueId(graph.nodes, fix.node + '.end'); graph.nodes[endId] = {kind:'end'}; node.next = endId; return endId}
  if (fix.id === 'add-option') {
    const ids = new Set(node.options.map(option => option.id))
    let n = node.options.length, id
    do id = String.fromCharCode(97 + (n++ % 26)) + (n > 26 ? n : ''); while (ids.has(id))
    node.options.push({id, label:'New option', next:node.options[0]?.next ?? graph.entry})
    return fix.node
  }
  if (fix.id === 'rename-option') {
    const index = Number(fix.field.split('.')[1]), ids = new Set(node.options.map(option => option.id))
    let n = 2, id
    do id = node.options[index].id + '-' + n++; while (ids.has(id))
    node.options[index].id = id
    return fix.node
  }
  return fix.node ?? null
}
function uniqueId(nodes, base) {
  let id = base, n = 2
  while (Object.hasOwn(nodes, id)) id = base + '-' + n++
  return id
}

// Document symbols for Ctrl+Shift+O and the minimap: one entry per node.
export function symbols(index, graph) {
  const nodes = isRecord(graph?.nodes) ? graph.nodes : {}
  return index.order.map(node => ({id:node.id, from:node.keyFrom, to:node.to, kind:nodes[node.id]?.kind ?? 'missing', detail:preview(nodes[node.id])}))
}
