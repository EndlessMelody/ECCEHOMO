// Production: asset manifest, voice scripts, localisation and the Kickstarter demo slice. Pure functions.
import {outgoing,reachableFrom} from './story.mjs'
import {textEntries} from './writing.mjs'

const has = (map,id) => typeof id === 'string' && Object.hasOwn(map,id)
const media = ['background','actor','bgm','voice','video']
export const assetStatuses = ['missing','brief','commissioned','delivered']

// Every asset the story references or defines, with where it is used and its production status.
// No files are created: `assets-empty/` stays empty and a status is only a record.
export function assetManifest(graph,records = {}) {
  const rows = new Map()
  const row = id => {
    if (!rows.has(id)) rows.set(id,{id,kinds:new Set(),uses:0,nodes:[],defined:has(graph.assets ?? {},id)})
    return rows.get(id)
  }
  for (const id of Object.keys(graph.assets ?? {})) row(id)
  for (const [nodeId,node] of Object.entries(graph.nodes)) {
    if (node.kind !== 'line') continue
    for (const field of media) if (typeof node[field] === 'string' && node[field]) {
      const r = row(node[field]); r.kinds.add(field); r.uses++; if (r.nodes.length < 20) r.nodes.push(nodeId)
    }
    for (const cue of Array.isArray(node.cues) ? node.cues : []) if (typeof cue?.assetId === 'string' && cue.assetId) {
      const r = row(cue.assetId); r.kinds.add('cue'); r.uses++; if (r.nodes.length < 20) r.nodes.push(nodeId)
    }
  }
  return [...rows.values()].map(r => ({...r,kinds:[...r.kinds],status:records[r.id]?.status ?? 'missing',note:records[r.id]?.note ?? ''}))
    .sort((a,b) => assetStatuses.indexOf(a.status)-assetStatuses.indexOf(b.status) || b.uses-a.uses || a.id.localeCompare(b.id))
}

// Story order: breadth-first from the start, then anything unreachable in file order.
export function storyOrder(graph) {
  const order = [...reachableFrom(graph,graph.entry)]
  const seen = new Set(order)
  for (const id of Object.keys(graph.nodes)) if (!seen.has(id)) order.push(id)
  return order
}

// Voice script rows: one per spoken line, in story order, with the line before it as context.
export function voiceScript(graph,{scenes = [],notes = {},speaker = null,narrators = ['NAR']} = {}) {
  const sceneOf = new Map()
  for (const scene of scenes) for (const id of scene.nodes) if (!sceneOf.has(id)) sceneOf.set(id,scene.name)
  const previous = new Map()
  for (const [id,node] of Object.entries(graph.nodes)) for (const link of outgoing(node)) if (has(graph.nodes,link.to) && !previous.has(link.to) && node.kind === 'line') previous.set(link.to,id)
  const rows = []
  for (const id of storyOrder(graph)) {
    const node = graph.nodes[id]
    if (node.kind !== 'line' || !String(node.text ?? '').trim()) continue
    if (speaker ? node.speaker !== speaker : narrators.includes(node.speaker)) continue
    const before = previous.get(id)
    rows.push({id,scene:sceneOf.get(id) ?? '',speaker:node.speaker,text:node.text,direction:typeof notes[id] === 'string' ? notes[id] : '',
      context:before ? (graph.nodes[before].speaker+': '+graph.nodes[before].text) : '',voice:node.voice ?? '',file:suggestVoiceFile(node.speaker,id)})
  }
  return rows
}
const slug = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'x'
export const suggestVoiceFile = (speaker,id) => 'vo_'+slug(speaker)+'_'+id.replace(/[^A-Za-z0-9._-]/g,'_')

// Matches recorded file names back to lines: "vo_eliora_c12.b0.3.wav" or "c12.b0.3.ogg".
export function matchVoiceFiles(graph,names) {
  const lines = Object.entries(graph.nodes).filter(([,n]) => n.kind === 'line')
  const byFile = new Map(lines.map(([id,n]) => [suggestVoiceFile(n.speaker,id).toLowerCase(),id]))
  const byId = new Map(lines.map(([id]) => [id.toLowerCase(),id]))
  const matched = [], unmatched = []
  for (const name of names) {
    const base = name.replace(/\.(wav|ogg|mp3|opus|m4a|flac)$/i,'').toLowerCase()
    const id = byFile.get(base) ?? byId.get(base)
    if (id) matched.push({file:name,id}); else unmatched.push(name)
  }
  return {matched,unmatched}
}

// ---------- localisation ----------
export function l10nRows(graph,table = {}) {
  const order = new Map(storyOrder(graph).map((id,i) => [id,i]))
  return textEntries(graph).sort((a,b) => (order.get(a.node) ?? 0)-(order.get(b.node) ?? 0))
    .map(entry => ({...entry,target:has(table,entry.key) ? table[entry.key] : ''}))
}
export function l10nProgress(graph,table = {}) {
  const rows = textEntries(graph)
  const done = rows.filter(r => has(table,r.key) && table[r.key].trim()).length
  return {total:rows.length,done,ratio:rows.length ? done/rows.length : 1}
}
const xml = text => String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
export function toXliff(graph,table,{source = 'vi',target}) {
  const units = l10nRows(graph,table).map(r => '      <trans-unit id="'+xml(r.key)+'"'+(r.speaker ? ' resname="'+xml(r.speaker)+'"' : '')+'>\n'+
    '        <source>'+xml(r.text)+'</source>\n        <target'+(r.target ? '' : ' state="new"')+'>'+xml(r.target)+'</target>\n'+
    '        <note>'+xml(r.node+' · '+r.field)+'</note>\n      </trans-unit>')
  return '<?xml version="1.0" encoding="UTF-8"?>\n<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">\n'+
    '  <file original="graph" source-language="'+source+'" target-language="'+target+'" datatype="plaintext">\n    <body>\n'+units.join('\n')+'\n    </body>\n  </file>\n</xliff>\n'
}
const unxml = text => text.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&')
// Returns {key: target} for keys that exist in the graph; reports unknown keys.
export function fromXliff(text,graph) {
  const keys = new Set(textEntries(graph).map(e => e.key)), out = {}, unknown = []
  for (const match of text.matchAll(/<trans-unit\b[^>]*\bid="([^"]*)"[^>]*>([\s\S]*?)<\/trans-unit>/g)) {
    const key = unxml(match[1]), target = /<target\b[^>]*>([\s\S]*?)<\/target>/.exec(match[2])
    if (!keys.has(key)) {unknown.push(key); continue}
    if (target && target[1].trim()) out[key] = unxml(target[1])
  }
  return {table:out,unknown}
}
export function fromCsvRows(rows,graph) {
  const keys = new Set(textEntries(graph).map(e => e.key)), out = {}, unknown = []
  const head = rows[0]?.map(h => h.trim().toLowerCase()) ?? []
  const k = head.indexOf('key'), t = head.indexOf('target')
  if (k < 0 || t < 0) throw Error('The CSV needs “key” and “target” columns.')
  for (const row of rows.slice(1)) {
    const key = row[k]
    if (!keys.has(key)) {if (key) unknown.push(key); continue}
    if (row[t]?.trim()) out[key] = row[t]
  }
  return {table:out,unknown}
}

// ---------- Kickstarter demo slice ----------
// Everything reachable from the start without going past a stop node. Stops stay in the demo; any link
// that leaves the cut is redirected to a generated ending (optionally after a thank-you line).
export function demoCut(graph,stops = []) {
  const stop = new Set(stops), cut = new Set(), queue = has(graph.nodes,graph.entry) ? [graph.entry] : []
  for (const id of queue) {
    if (cut.has(id) || !has(graph.nodes,id)) continue
    cut.add(id)
    if (stop.has(id)) continue
    for (const link of outgoing(graph.nodes[id])) if (!cut.has(link.to)) queue.push(link.to)
  }
  return [...cut]
}
export function sliceGraph(graph,cut,{thanks = ''} = {}) {
  const keep = new Set(cut)
  const endId = (() => {let id = 'demo.end', n = 2; while (has(graph.nodes,id)) id = 'demo.end.'+n++; return id})()
  const thanksId = thanks ? (() => {let id = 'demo.thanks', n = 2; while (has(graph.nodes,id)) id = 'demo.thanks.'+n++; return id})() : null
  const exit = thanksId ?? endId
  const nodes = {}
  let redirected = 0
  for (const id of cut) {
    if (!has(graph.nodes,id)) continue
    const node = structuredClone(graph.nodes[id])
    // Only links into the rest of the story are cut; a broken link stays broken so validation still reports it.
    const leaves = target => has(graph.nodes,target) && !keep.has(target)
    if (node.kind === 'line' && leaves(node.next)) {node.next = exit; redirected++}
    if (node.kind === 'choice') for (const option of node.options) if (leaves(option.next)) {option.next = exit; redirected++}
    nodes[id] = node
  }
  if (redirected) {
    if (thanksId) nodes[thanksId] = {kind:'line',speaker:'NAR',text:thanks,next:endId,background:null,actor:null,bgm:null,voice:null,video:null,cues:[]}
    nodes[endId] = {kind:'end'}
  }
  // Keep only the assets the demo uses, so the demo build does not ship the whole manifest.
  const used = new Set()
  for (const node of Object.values(nodes)) if (node.kind === 'line') {
    for (const field of media) if (typeof node[field] === 'string' && node[field]) used.add(node[field])
    for (const cue of node.cues ?? []) if (cue?.assetId) used.add(cue.assetId)
  }
  const assets = Object.fromEntries(Object.entries(graph.assets ?? {}).filter(([id]) => used.has(id)))
  return {graph:{schema:graph.schema,seed:graph.seed,entry:graph.entry,assets,nodes},redirected,endId:redirected ? endId : null}
}
