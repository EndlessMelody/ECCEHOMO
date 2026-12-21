import {el,button,kinds,shortText} from '../ui.mjs'
import {has,links} from '../domain/project.mjs'

// Scriptorium graph surface.
// Three levels of detail share one spatial index so that a 20,000-node story stays interactive:
//   detail   (zoom >= DETAIL)   interactive DOM cards and SVG wires, bounded by the viewport
//   scene    (zoom >= SCENE)    canvas cards with speaker and kind, curved wires
//   overview (below SCENE)      canvas blocks and straight wires, click to select, double-click to dive in
// Everything outside the viewport is culled through a uniform grid before any drawing happens.
const ns = 'http://www.w3.org/2000/svg'
function svg(tag, props) {
  const node = document.createElementNS(ns,tag)
  for (const [key,value] of Object.entries(props)) node.setAttribute(key,value)
  return node
}
const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
const width = 192
const portY = index => index < 0 ? 91 : 89 + index * 24
const cardHeight = node => node?.kind === 'choice' ? Math.max(110,76+24*node.options.length) : 110
export const ZOOM_MIN = .01, ZOOM_MAX = 2, DETAIL = .42, SCENE = .16
const MAX_DOM_CARDS = 420
const CELL = 1600
// Edges longer than this are drawn as labelled stubs, so wrapped bands do not cross the whole map.
const LONG_EDGE = 2600

const hues = new Map()
export function speakerColor(name = '',palette) {
  if (palette?.length) {
    let hash = 2166136261
    for (let i = 0; i < name.length; i++) hash = Math.imul(hash ^ name.charCodeAt(i),16777619)
    return palette[(hash >>> 0) % palette.length]
  }
  let hue = hues.get(name)
  if (hue === undefined) {
    let hash = 2166136261
    for (let i = 0; i < name.length; i++) hash = Math.imul(hash ^ name.charCodeAt(i),16777619)
    hue = (hash >>> 0) % 360
    hues.set(name,hue)
  }
  return 'hsl('+hue+' 55% 66%)'
}

export function levelOf(zoom) {return zoom >= DETAIL ? 'detail' : zoom >= SCENE ? 'scene' : 'overview'}

// A uniform grid over node rectangles and edge bounding boxes.
export function buildIndex(ids,position,nodes,edges) {
  const cells = new Map(), long = [], key = (x,y) => x+','+y
  const rects = new Map()
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  const put = (x0,y0,x1,y1,item,list) => {
    for (let cx = Math.floor(x0/CELL); cx <= Math.floor(x1/CELL); cx++)
      for (let cy = Math.floor(y0/CELL); cy <= Math.floor(y1/CELL); cy++) {
        const k = key(cx,cy)
        let cell = cells.get(k)
        if (!cell) cells.set(k,cell = {nodes:[],edges:[]})
        cell[list].push(item)
      }
  }
  for (const id of ids) {
    const p = position(id), h = cardHeight(nodes[id])
    rects.set(id,{x:p.x,y:p.y,w:width,h})
    left = Math.min(left,p.x); top = Math.min(top,p.y); right = Math.max(right,p.x+width); bottom = Math.max(bottom,p.y+h)
    put(p.x,p.y,p.x+width,p.y+h,id,'nodes')
  }
  const kept = [], adjacent = new Map()
  const touch = (id,edge) => {let list = adjacent.get(id); if (!list) adjacent.set(id,list = []); list.push(edge)}
  for (const edge of edges) {
    const a = rects.get(edge.from), b = rects.get(edge.to)
    if (!a || !b) continue
    kept.push(edge)
    touch(edge.from,edge); if (edge.to !== edge.from) touch(edge.to,edge)
    const x0 = Math.min(a.x+width,b.x)-80, x1 = Math.max(a.x+width,b.x)+80
    const y0 = Math.min(a.y,b.y)-150, y1 = Math.max(a.y+a.h,b.y+b.h)
    if ((x1-x0)/CELL*(y1-y0)/CELL > 48) {long.push(edge);continue}
    put(x0,y0,x1,y1,edge,'edges')
  }
  if (!ids.length) {left = 0; top = 0; right = width; bottom = 132}
  return {
    rects, edges:kept, long, adjacent, bounds:{left,top,right,bottom},
    query(x0,y0,x1,y1) {
      const seenNodes = new Set(), seenEdges = new Set(long)
      for (let cx = Math.floor(x0/CELL); cx <= Math.floor(x1/CELL); cx++)
        for (let cy = Math.floor(y0/CELL); cy <= Math.floor(y1/CELL); cy++) {
          const cell = cells.get(key(cx,cy))
          if (!cell) continue
          for (const id of cell.nodes) seenNodes.add(id)
          for (const edge of cell.edges) seenEdges.add(edge)
        }
      return {nodes:seenNodes,edges:seenEdges}
    },
    hit(x,y) {
      const cell = cells.get(key(Math.floor(x/CELL),Math.floor(y/CELL)))
      if (!cell) return undefined
      for (let i = cell.nodes.length-1; i >= 0; i--) {
        const r = rects.get(cell.nodes[i])
        if (x >= r.x && x <= r.x+r.w && y >= r.y && y <= r.y+r.h) return cell.nodes[i]
      }
      return undefined
    }
  }
}

function palette(surface) {
  const style = getComputedStyle(surface)
  const read = (name,fallback) => style.getPropertyValue(name).trim() || fallback
  return {
    line:read('--node-background','#322a3c'), choice:read('--node-choice','#402d3c'), end:read('--node-end','#372f33'),
    border:read('--border','#484152'), wire:read('--graph-line','#aa94b3'), active:read('--graph-active','#e3a8bf'),
    ink:read('--ink','#efe8dc'), muted:read('--muted','#b7adbf'), gold:read('--gold','#e4c58f'), error:read('--error','#f3a0a9'),
    rose:read('--rose','#e0aebe'), panel:read('--panel','#211e2a'),
    edgeLine:read('--edge-line','#aa94b3'), edgeChoice:read('--edge-choice','#e0aebe'), edgeEnd:read('--edge-end','#e4c58f'),
    speakers:read('--speakers','').split(/\s+/).filter(Boolean),
    font:read('--font-ui','"Segoe UI",system-ui,sans-serif'), mono:read('--font-mono','ui-monospace,Consolas,monospace')
  }
}

export function mountCanvas(host, {project, selection:initialSelection, errors:initialErrors, edges, onSelect, onMove, onConnect, onView, onCenter, onLayout, onMulti, onIsolate, isolated}) {
  const {graph,layout,viewport} = project
  let nodes = graph.nodes, selection = new Set(initialSelection), errors = initialErrors
  const ids = isolated && selection.size ? [...new Set([...selection,...edges.filter(e => selection.has(e.from) || selection.has(e.to)).flatMap(e => [e.from,e.to])])] : Object.keys(nodes)
  const idSet = new Set(ids)
  const position = id => (has(layout,id) ? layout[id] : null) ?? {x:40,y:40}
  const index = buildIndex(ids,position,nodes,edges.filter(e => idSet.has(e.from) && idSet.has(e.to)))
  const view = {x:viewport.x,y:viewport.y,zoom:clamp(viewport.zoom,ZOOM_MIN,ZOOM_MAX)}
  const surface = el('div',{class:'canvas-surface','aria-label':'Node graph',tabindex:'0','aria-roledescription':'story graph',
    'aria-keyshortcuts':'ArrowUp ArrowDown ArrowLeft ArrowRight + - 0 F'})
  const layer = el('canvas',{class:'graph-layer','aria-hidden':'true'})
  const cards = el('div',{class:'cards'})
  const wires = svg('svg',{class:'wires','aria-hidden':'true'})
  const marquee = el('div',{class:'marquee',hidden:true})
  const track = svg('path',{class:'track',fill:'none'})
  const hud = el('div',{class:'canvas-hud',role:'status','aria-live':'off'})
  const temp = new Map()
  const marked = id => selection.has(id)
  let interaction, frame, colors = palette(host), hover
  let connectPending
  function setConnection(pending) {
    connectPending=pending
    surface.toggleAttribute('data-connecting',Boolean(pending))
    surface.setAttribute('aria-label',pending?'Choose target node for '+pending.id:'Node graph')
    schedule()
  }
  const viewChanged = () => onView({...view})
  const zoom = (factor,cx = surface.clientWidth/2,cy = surface.clientHeight/2) => {
    const next = clamp(view.zoom*factor,ZOOM_MIN,ZOOM_MAX)
    view.x = cx - (cx-view.x)*next/view.zoom
    view.y = cy - (cy-view.y)*next/view.zoom
    view.zoom = next
    schedule()
  }
  const levelButtons = el('div',{class:'lod-switch',role:'group','aria-label':'Detail level'},
    button('Overview',() => {fit(ids);viewChanged()},{title:'Whole story (0)'}),
    button('Scenes',() => {zoomTo(.24);viewChanged()},{title:'Scene cards'}),
    button('Cards',() => {zoomTo(.78);viewChanged()},{title:'Editable cards'}))
  const controls = el('div',{class:'canvas-controls'},
    button('−',() => {zoom(.8);viewChanged()},{'aria-label':'Zoom out'}),
    el('output',{id:'zoom-value'}),
    button('+',() => {zoom(1.25);viewChanged()},{'aria-label':'Zoom in'}),
    button('Fit graph',() => {fit(ids);viewChanged()}),
    button('Fit selection',() => {fit([...selection]);viewChanged()}),
    button(isolated ? 'Show all' : 'Isolate branch',onIsolate,{'aria-pressed':String(isolated)}),
    button('Auto layout',onLayout),
    levelButtons)
  const miniWrap = el('div',{class:'minimap-wrap'})
  const miniCanvas = el('canvas',{class:'minimap-layer','aria-hidden':'true'})
  const mini = svg('svg',{class:'minimap',role:'img','aria-label':'Minimap. Click to move the view.'})
  miniWrap.append(miniCanvas,mini)
  host.replaceChildren(surface)
  surface.append(layer,wires,cards,marquee,controls,miniWrap,hud)
  const zoomOut = controls.querySelector('output')

  function bounds(items) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const id of items) {
      const r = index.rects.get(id)
      if (!r) continue
      left = Math.min(left,r.x); top = Math.min(top,r.y)
      right = Math.max(right,r.x+width); bottom = Math.max(bottom,r.y+r.h)
    }
    return left < Infinity ? {left,top,right,bottom} : {left:0,top:0,right:width,bottom:132}
  }
  function fit(items) {
    const {left,top,right,bottom} = bounds(items)
    // Keep the fitted map clear of the toolbar at the top and the status pill at the bottom.
    const inset = (controls.offsetHeight || 34)+24, w = Math.max(120,surface.clientWidth), h = Math.max(120,surface.clientHeight-inset-40)
    view.zoom = clamp(Math.min((w-80)/(right-left),(h-24)/(bottom-top),1.1),ZOOM_MIN,ZOOM_MAX)
    view.x = (w-(right+left)*view.zoom)/2
    view.y = inset+(h-(bottom+top)*view.zoom)/2
    schedule()
  }
  function zoomTo(level) {
    const target = selection.size ? index.rects.get(selection.values().next().value) : undefined
    const cx = surface.clientWidth/2, cy = surface.clientHeight/2
    const world = target ? {x:target.x+width/2,y:target.y+target.h/2} : {x:(cx-view.x)/view.zoom,y:(cy-view.y)/view.zoom}
    view.zoom = clamp(level,ZOOM_MIN,ZOOM_MAX)
    view.x = cx-world.x*view.zoom
    view.y = cy-world.y*view.zoom
    schedule()
  }

  // Minimap: every node is painted once into a cached bitmap; each frame only blits it and the viewport.
  const overview = index.bounds
  const ow = Math.max(1,overview.right-overview.left), oh = Math.max(1,overview.bottom-overview.top)
  mini.setAttribute('viewBox',[overview.left,overview.top,ow,oh].join(' '))
  mini.setAttribute('preserveAspectRatio','none')
  const miniViewport = svg('rect',{class:'mini-view'})
  mini.append(miniViewport)
  let miniBitmap
  function paintMinimap() {
    const w = miniCanvas.clientWidth || 142, h = miniCanvas.clientHeight || 91, dpr = devicePixelRatio || 1
    miniCanvas.width = Math.round(w*dpr); miniCanvas.height = Math.round(h*dpr)
    const sx = w/ow, sy = h/oh
    const off = document.createElement('canvas')
    off.width = miniCanvas.width; off.height = miniCanvas.height
    const ctx = off.getContext('2d')
    ctx.scale(dpr,dpr)
    for (const kind of ['line','choice','end']) {
      ctx.fillStyle = kind === 'line' ? colors.edgeLine : kind === 'choice' ? colors.edgeChoice : colors.edgeEnd
      ctx.globalAlpha = kind === 'line' ? .55 : .95
      for (const [id,r] of index.rects) {
        if (nodes[id]?.kind !== kind) continue
        const size = kind === 'line' ? 1 : 2
        ctx.fillRect((r.x-overview.left)*sx,(r.y-overview.top)*sy,Math.max(size,r.w*sx),Math.max(size,r.h*sy))
      }
    }
    miniBitmap = off
  }
  const extra = new Map()
  function markMinimap() {
    const chosen = new Set()
    for (const id of selection) {if (chosen.size === 20) break; if (idSet.has(id)) chosen.add(id)}
    for (const [id,marker] of extra) if (!chosen.has(id)) {marker.remove();extra.delete(id)}
    for (const id of chosen) if (!extra.has(id)) {
      const r = index.rects.get(id)
      const marker = svg('rect',{x:r.x,y:r.y,width:Math.max(width,ow/90),height:Math.max(104,oh/60),rx:12,class:'mini-selected'})
      extra.set(id,marker)
      miniViewport.before(marker)
    }
  }
  markMinimap()
  mini.addEventListener('pointerdown',event => {
    event.stopPropagation()
    const move = e => {
      const rect = mini.getBoundingClientRect()
      const x = overview.left+(e.clientX-rect.left)/rect.width*ow, y = overview.top+(e.clientY-rect.top)/rect.height*oh
      view.x = surface.clientWidth/2 - x*view.zoom
      view.y = surface.clientHeight/2 - y*view.zoom
      schedule()
    }
    move(event)
    mini.setPointerCapture(event.pointerId)
    mini.onpointermove = e => {if (e.buttons === 1) move(e)}
    mini.onpointerup = () => {mini.onpointermove = null; viewChanged()}
  })

  const offset = id => temp.get(id) ?? index.rects.get(id) ?? position(id)
  const screen = point => ({x:point.x*view.zoom+view.x,y:point.y*view.zoom+view.y})
  const world = (x,y) => ({x:(x-view.x)/view.zoom,y:(y-view.y)/view.zoom})
  function path(from,to) {
    const bend = Math.max(33,Math.abs(to.x-from.x)*.50)
    return 'M'+from.x+','+from.y+' C'+(from.x+bend)+','+from.y+' '+(to.x-bend)+','+to.y+' '+to.x+','+to.y
  }
  const cache = new Map()
  const visibleWires = []
  const arrow = svg('marker',{id:'arrow',viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'})
  arrow.append(svg('path',{d:'M0 0 L8 4 L0 8Z',class:'arrow-head'}))
  const defs = svg('defs',{})
  defs.append(arrow)
  const kindLabel = (id,node) => (graph.entry===id?'◆ Start · ':'')+kinds[node.kind]+(errors.has(id)?' · Has errors':'')
  const title = node => node.kind==='line' ? node.speaker || 'Speaker' : node.kind==='choice' ? 'Branch' : 'End scene'
  const excerpt = node => shortText(node) || 'No content'
  const activeEdge = edge => marked(edge.from)||marked(edge.to)
  const isLong = (a,b) => Math.abs(b.x-a.x) > LONG_EDGE || Math.abs(b.y-a.y) > LONG_EDGE
  function card(id) {
    const node = nodes[id]
    const card = el('article',{class:'node-card '+node.kind+(marked(id)?' selected':'')+(graph.entry===id?' entry':'')+(errors.has(id)?' has-error':''),'data-node':id})
    card.append(button('',event => {
      if (connectPending) {
        const {id:source,index} = connectPending
        setConnection(null)
        onConnect(source,index,id)
      } else onSelect(id,event.shiftKey)
    },{class:'node-pick','aria-label':'Select node '+id,'aria-pressed':String(marked(id))}))
    card.append(el('span',{class:'node-kind',text:kindLabel(id,node)}),
      el('strong',{text:title(node)}),
      el('span',{class:'node-id',text:id}),
      el('span',{class:'node-excerpt',text:excerpt(node)}))
    for (const {index,port} of links(node)) {
      const handle = button('→',() => {
        setConnection(connectPending?.id === id && connectPending.index === index ? null : {id,index})
      },{class:'port','aria-label':'Connect '+id+' · '+port,'data-port':index,title:'Drag to a target node or select it with the keyboard'})
      handle.style.top = (portY(index)-9)+'px'
      card.append(handle)
      if (index >= 0) {
        const label = el('span',{class:'port-label',text:port || String(index+1)})
        label.style.top = (portY(index)-8)+'px'
        card.append(label)
      }
    }
    cache.set(id,card)
    return card
  }

  // Canvas drawing for scene and overview levels.
  const ctx = layer.getContext('2d')
  function sizeLayer(w,h) {
    const dpr = devicePixelRatio || 1
    if (layer.width !== Math.round(w*dpr) || layer.height !== Math.round(h*dpr)) {layer.width = Math.round(w*dpr); layer.height = Math.round(h*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0)
  }
  function fitText(c,text,max) {
    if (c.measureText(text).width <= max) return text
    let lo = 0, hi = text.length
    while (lo < hi) {const mid = (lo+hi+1)>>1; if (c.measureText(text.slice(0,mid)+'…').width <= max) lo = mid; else hi = mid-1}
    return text.slice(0,lo)+'…'
  }
  // Draws wires and nodes through transform `t` into `c`. Selection-dependent marks are left to drawOverlay,
  // so the result can be cached while the selection changes.
  function drawLayer(c,t,level,visible,edgeSet,w,h) {
    const z = t.zoom, sc = p => ({x:p.x*z+t.x,y:p.y*z+t.y})
    const idle = new Path2D(), stub = new Path2D()
    let drawn = 0
    for (const edge of edgeSet) {
      const a = offset(edge.from), b = offset(edge.to)
      const from = sc({x:a.x+width,y:a.y+(level==='overview'?(a.h??110)/2:portY(edge.index))})
      const to = sc({x:b.x,y:b.y+(level==='overview'?(b.h??110)/2:39)})
      if (Math.max(from.x,to.x) < -40 || Math.min(from.x,to.x) > w+40 || Math.max(from.y,to.y) < -40 || Math.min(from.y,to.y) > h+40) continue
      drawn++
      if (isLong(a,b)) {
        const len = Math.max(10,40*z)
        stub.moveTo(from.x,from.y); stub.lineTo(from.x+len,from.y)
        stub.moveTo(to.x-len,to.y); stub.lineTo(to.x,to.y)
        continue
      }
      idle.moveTo(from.x,from.y)
      if (level === 'overview' || edge.from === edge.to) idle.lineTo(to.x,to.y)
      else {
        const bend = Math.max(33*z,Math.abs(to.x-from.x)*.5)
        idle.bezierCurveTo(from.x+bend,from.y,to.x-bend,to.y,to.x,to.y)
      }
    }
    c.lineCap = 'round'
    c.globalAlpha = level === 'overview' ? .55 : .8
    c.strokeStyle = colors.wire
    c.lineWidth = level === 'overview' ? 1 : 1.3
    c.stroke(idle)
    c.setLineDash([4,4]); c.stroke(stub); c.setLineDash([])
    c.globalAlpha = 1
    // Nodes, grouped by fill to minimise state changes.
    const fills = {line:new Path2D(),choice:new Path2D(),end:new Path2D()}
    const rects = []
    for (const id of visible) {
      const r = offset(id), node = nodes[id]
      if (!node) continue
      const s = sc(r), rw = width*z, rh = (r.h??cardHeight(node))*z
      if (s.x > w || s.y > h || s.x+rw < 0 || s.y+rh < 0) continue
      rects.push({id,node,x:s.x,y:s.y,w:rw,h:rh})
      if (fills[node.kind].roundRect && level === 'scene') fills[node.kind].roundRect(s.x,s.y,rw,rh,Math.min(10*z,4))
      else fills[node.kind].rect(s.x,s.y,Math.max(rw,1.5),Math.max(rh,1.5))
    }
    for (const kind of ['line','choice','end']) {
      c.fillStyle = level === 'overview' ? (kind === 'line' ? colors.edgeLine : kind === 'choice' ? colors.edgeChoice : colors.edgeEnd) : colors[kind]
      c.globalAlpha = level === 'overview' && kind === 'line' ? .75 : 1
      c.fill(fills[kind])
    }
    c.globalAlpha = 1
    // Outlines and labels only where they can be read. Each speaker keeps one stripe colour.
    if (level === 'scene') {
      for (const r of rects) {
        if (r.node.kind !== 'line') continue
        c.fillStyle = speakerColor(r.node.speaker,colors.speakers)
        c.fillRect(r.x,r.y+3*z,Math.max(2,5*z),r.h-6*z)
      }
      c.lineWidth = 1
      for (const r of rects) {
        c.beginPath()
        if (c.roundRect) c.roundRect(r.x,r.y,r.w,r.h,Math.min(10*z,4)); else c.rect(r.x,r.y,r.w,r.h)
        c.strokeStyle = r.node.kind === 'choice' ? colors.edgeChoice : r.node.kind === 'end' ? colors.edgeEnd : graph.entry === r.id ? colors.gold : colors.border
        c.stroke()
      }
      if (z >= .2 && rects.length < 2500) {
        c.textBaseline = 'top'
        for (const r of rects) {
          const pad = 10*z
          c.fillStyle = r.node.kind === 'line' ? colors.muted : colors.gold
          c.font = Math.round(11*z*1.6)+'px '+colors.font
          c.fillText(fitText(c,(graph.entry===r.id?'◆ ':'')+kinds[r.node.kind],r.w-pad*2),r.x+pad,r.y+pad)
          c.fillStyle = colors.ink
          c.font = '600 '+Math.round(17*z*1.5)+'px '+colors.font
          c.fillText(fitText(c,title(r.node),r.w-pad*2),r.x+pad,r.y+pad+22*z)
          if (z >= .28) {
            c.fillStyle = colors.muted
            c.font = Math.round(11*z*1.5)+'px '+colors.mono
            c.fillText(fitText(c,r.id,r.w-pad*2),r.x+pad,r.y+pad+52*z)
          }
        }
      }
    }
    const gap = level === 'overview' ? 2 : 3
    for (const r of rects) {
      if (errors.has(r.id)) ring(c,r,colors.error,2,gap)
      if (graph.entry === r.id) ring(c,r,colors.gold,2,gap+1)
    }
    return {cards:rects.length,edges:drawn}
  }
  function ring(c,r,color,lineWidth,gap) {
    c.strokeStyle = color; c.lineWidth = lineWidth
    c.strokeRect(r.x-gap,r.y-gap,Math.max(r.w,2)+gap*2,Math.max(r.h,2)+gap*2)
  }
  const box = (id,t) => {
    const r = offset(id)
    return r && {x:r.x*t.zoom+t.x,y:r.y*t.zoom+t.y,w:width*t.zoom,h:(r.h??110)*t.zoom}
  }
  // Selection, its wires and hover: small, redrawn every frame on top of the (possibly cached) layer.
  function drawOverlay(c,level,w,h) {
    const z = view.zoom, gap = level === 'overview' ? 2 : 3
    if (selection.size && selection.size <= 2000) {
      const hot = new Path2D(), seen = new Set()
      for (const id of selection) for (const edge of index.adjacent.get(id) ?? []) {
        if (seen.has(edge)) continue
        seen.add(edge)
        const a = offset(edge.from), b = offset(edge.to)
        const from = screen({x:a.x+width,y:a.y+(level==='overview'?(a.h??110)/2:portY(edge.index))})
        const to = screen({x:b.x,y:b.y+(level==='overview'?(b.h??110)/2:39)})
        hot.moveTo(from.x,from.y)
        if (level === 'overview' || isLong(a,b)) hot.lineTo(to.x,to.y)
        else {const bend = Math.max(33*z,Math.abs(to.x-from.x)*.5); hot.bezierCurveTo(from.x+bend,from.y,to.x-bend,to.y,to.x,to.y)}
      }
      c.strokeStyle = colors.active; c.lineWidth = 2; c.stroke(hot)
      for (const id of selection) {
        const r = box(id,view)
        if (r && r.x < w && r.y < h && r.x+r.w > 0 && r.y+r.h > 0) ring(c,r,colors.rose,level === 'overview' ? 3 : 2.5,gap+2)
      }
    }
    if (hover) {const r = box(hover,view); if (r) ring(c,r,colors.ink,1,gap)}
    // Small selections stay findable at the lowest zoom.
    if (level === 'overview' && selection.size && selection.size <= 20) {
      for (const id of selection) {
        const r = box(id,view)
        if (!r) continue
        c.beginPath(); c.arc(r.x+r.w/2,r.y+r.h/2,9,0,Math.PI*2)
        c.strokeStyle = colors.rose; c.lineWidth = 2; c.stroke()
      }
    }
  }
  // At overview zoom the whole map is rendered once into a bitmap and then only blitted while panning.
  // While zooming the bitmap is scaled, and redrawn sharp once the wheel settles.
  let cached, rebuild, errorsVersion = 0, nodesVersion = 0
  const CACHE_MAX = 4096
  const canCache = level => {
    const dpr = devicePixelRatio || 1, z = view.zoom
    return level === 'overview' && !temp.size && (ow*z+32)*dpr <= CACHE_MAX && (oh*z+32)*dpr <= CACHE_MAX
  }
  function drawCanvas(level,found,w,h) {
    sizeLayer(w,h)
    ctx.clearRect(0,0,w,h)
    const dpr = devicePixelRatio || 1, z = view.zoom, pad = 16
    const cacheable = canCache(level)
    let stats
    if (cacheable) {
      const key = errorsVersion+':'+nodesVersion+':'+colors.wire+colors.line
      const build = () => {
        const cw = ow*z+pad*2, ch = oh*z+pad*2
        const off = cached?.canvas ?? document.createElement('canvas')
        off.width = Math.ceil(cw*dpr); off.height = Math.ceil(ch*dpr)
        const c = off.getContext('2d')
        c.setTransform(dpr,0,0,dpr,0,0)
        const t = {x:pad-overview.left*z,y:pad-overview.top*z,zoom:z}
        const drawnStats = drawLayer(c,t,'overview',index.rects.keys(),index.edges,cw,ch)
        cached = {canvas:off,zoom:z,key,stats:drawnStats}
      }
      if (!cached || cached.key !== key || Number.isNaN(cached.zoom)) build()
      else if (cached.zoom !== z) {
        clearTimeout(rebuild)
        rebuild = setTimeout(() => {if (cached && levelOf(view.zoom) === 'overview') {cached.zoom = NaN; schedule()}},140)
      }
      const s = z/cached.zoom
      const x = view.x+(overview.left-pad/cached.zoom)*z, y = view.y+(overview.top-pad/cached.zoom)*z
      ctx.imageSmoothingEnabled = s !== 1
      ctx.drawImage(cached.canvas,x,y,cached.canvas.width/dpr*s,cached.canvas.height/dpr*s)
      stats = {cards:found.nodes.size,edges:found.edges.size}
    } else stats = found.whole ? drawLayer(ctx,view,level,index.rects.keys(),index.edges,w,h) : drawLayer(ctx,view,level,found.nodes,found.edges,w,h)
    drawOverlay(ctx,level,w,h)
    return stats
  }

  function render() {
    frame = 0
    const w = surface.clientWidth, h = surface.clientHeight
    const level = levelOf(view.zoom)
    const margin = 140/view.zoom
    const topLeft = world(0,0), bottomRight = world(w,h)
    // The cached overview covers the whole map, so it needs no spatial query.
    const whole = canCache(level)
    const found = whole ? {nodes:{size:index.rects.size},edges:{size:index.edges.length},whole:true}
      : index.query(topLeft.x-margin,topLeft.y-margin,bottomRight.x+margin,bottomRight.y+margin)
    if (!whole) for (const id of temp.keys()) found.nodes.add(id)
    let domLevel = level === 'detail' && found.nodes.size <= MAX_DOM_CARDS*1.4
    const visible = new Set()
    cards.style.transform = 'translate('+view.x+'px,'+view.y+'px) scale('+view.zoom+')'
    visibleWires.length = 0
    wires.replaceChildren(defs)
    let stats
    if (domLevel) {
      if (layer.width) {ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,layer.width,layer.height)}
      for (const id of found.nodes) {
        const p = offset(id), {x,y} = screen(p)
        const visibleHeight = cardHeight(nodes[id])*view.zoom
        if (x > w+100 || y > h+100 || x+width*view.zoom < -100 || y+visibleHeight < -100) continue
        if (visible.size >= MAX_DOM_CARDS) break
        visible.add(id)
        const element = cache.get(id) ?? card(id)
        element.style.left = p.x+'px'
        element.style.top = p.y+'px'
        element.style.minHeight = cardHeight(nodes[id])+'px'
        if (!element.isConnected) cards.append(element)
      }
      for (const edge of found.edges) {
        const a = offset(edge.from), b = offset(edge.to)
        const from = screen({x:a.x+width,y:a.y+portY(edge.index)})
        const to = screen({x:b.x,y:b.y+39})
        if (edge.from === edge.to && !visible.has(edge.from)) continue
        if ((Math.max(from.x,to.x)<-100)||(Math.min(from.x,to.x)>w+100)||(Math.max(from.y,to.y)<-100)||(Math.min(from.y,to.y)>h+100)) continue
        let curve
        if (edge.from === edge.to) curve = 'M'+from.x+','+from.y+' C'+(from.x+70)+','+(from.y-145)+' '+(to.x-70)+','+(to.y-95)+' '+to.x+','+to.y
        else if (isLong(a,b)) {
          const len = 40*view.zoom
          curve = 'M'+from.x+','+from.y+' h'+len+' M'+(to.x-len)+','+to.y+' H'+to.x
        } else curve = path(from,to)
        const wire = svg('path',{d:curve,class:'wire'+(activeEdge(edge)?' active':'')+(isLong(a,b)?' wrapped':''),'marker-end':'url(#arrow)'})
        if (isLong(a,b)) {const tip = svg('title',{}); tip.textContent = edge.from+' → '+edge.to; wire.append(tip)}
        visibleWires.push({edge,wire})
        wires.append(wire)
      }
      stats = {cards:visible.size,edges:visibleWires.length}
    } else {
      stats = drawCanvas(level,found,w,h)
    }
    for (const [id,node] of cache) if (!visible.has(id)) {node.remove();cache.delete(id)}
    if (interaction?.mode === 'connect' && interaction.point) {
      const p = offset(interaction.id)
      track.setAttribute('d',path(screen({x:p.x+width,y:p.y+portY(interaction.index)}),interaction.point))
      wires.append(track)
    }
    zoomOut.value = Math.round(view.zoom*1000)/10+'%'
    surface.dataset.level = domLevel ? 'detail' : level === 'detail' ? 'scene' : level
    for (const button of levelButtons.children) button.setAttribute('aria-pressed',String(
      (button.textContent === 'Overview' && level === 'overview') || (button.textContent === 'Scenes' && (level === 'scene' || (level === 'detail' && !domLevel))) ||
      (button.textContent === 'Cards' && domLevel)))
    // Minimap
    const mw = miniCanvas.clientWidth, mh = miniCanvas.clientHeight
    if (mw && (!miniBitmap || miniBitmap.width !== Math.round(mw*(devicePixelRatio||1)))) paintMinimap()
    if (miniBitmap) {
      const m = miniCanvas.getContext('2d')
      m.setTransform(1,0,0,1,0,0)
      m.clearRect(0,0,miniCanvas.width,miniCanvas.height)
      m.drawImage(miniBitmap,0,0)
    }
    for (const [key,value] of Object.entries({x:-view.x/view.zoom,y:-view.y/view.zoom,width:w/view.zoom,height:h/view.zoom})) miniViewport.setAttribute(key,value)
    const levelName = domLevel ? 'Cards' : level === 'overview' ? 'Overview' : 'Scenes'
    hud.textContent = ids.length.toLocaleString('en-US')+' nodes · '+(found.whole ? 'whole story' : stats.cards.toLocaleString('en-US')+' in view')+' · '+levelName+
      (domLevel ? '' : ' — click to select, double-click to open')
    surface.dataset.visibleCards = stats.cards
    surface.dataset.visibleEdges = stats.edges
  }
  const schedule = () => {if (!frame) frame = requestAnimationFrame(render)}

  surface.addEventListener('keydown',event => {
    if (event.key==='Escape' && connectPending) {event.stopPropagation();setConnection(null);return}
    if (event.target !== surface) return
    const stepPan = 80
    const actions = {
      ArrowLeft:() => {view.x += stepPan}, ArrowRight:() => {view.x -= stepPan},
      ArrowUp:() => {view.y += stepPan}, ArrowDown:() => {view.y -= stepPan},
      '+':() => zoom(1.25), '=':() => zoom(1.25), '-':() => zoom(.8), '0':() => fit(ids), f:() => fit([...selection]), F:() => fit([...selection])
    }
    const action = actions[event.key]
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    action(); schedule(); viewChanged()
  })
  surface.addEventListener('wheel',event => {
    if (event.target.closest('.canvas-controls')) return
    event.preventDefault()
    const rect = surface.getBoundingClientRect()
    // Wheel zooms around the pointer. Shift+wheel pans sideways along the story.
    if (event.shiftKey) {view.x -= event.deltaY || event.deltaX; schedule()}
    else zoom(Math.exp(-clamp(event.deltaY,-120,120)*.0011),event.clientX-rect.left,event.clientY-rect.top)
    viewChanged()
  },{passive:false})
  const canvasHit = event => {
    if (levelOf(view.zoom) === 'detail' && surface.dataset.level === 'detail') return undefined
    const rect = surface.getBoundingClientRect()
    const p = world(event.clientX-rect.left,event.clientY-rect.top)
    return index.hit(p.x,p.y)
  }
  surface.addEventListener('pointerdown',event => {
    if (event.button !== 0 || event.target.closest('.canvas-controls,.minimap-wrap')) return
    const item = event.target.closest('[data-node]')?.dataset.node ?? canvasHit(event)
    const port = event.target.closest('[data-port]')
    // At overview zoom a node is a few pixels wide: dragging always pans there, a click still selects.
    const movable = item && levelOf(view.zoom) !== 'overview'
    interaction = {mode:port?'connect':movable?'move':event.shiftKey?'marquee':'pan',id:item,
      index:Number(port?.dataset.port),x:event.clientX,y:event.clientY,view:{...view},moved:false,canvas:!event.target.closest('[data-node]')}
  })
  surface.addEventListener('pointermove',event => {
    if (!interaction || event.buttons !== 1) {
      if (!interaction && surface.dataset.level !== 'detail') {
        const next = canvasHit(event)
        if (next !== hover) {hover = next; surface.style.cursor = next ? 'pointer' : ''; surface.title = next ? next+' · '+excerpt(nodes[next]).slice(0,80) : ''; schedule()}
      }
      return
    }
    const current = interaction, dx = event.clientX-current.x, dy = event.clientY-current.y
    if (!current.moved && Math.hypot(dx,dy)<5) return
    if (!current.moved) surface.setPointerCapture(event.pointerId)
    current.moved = true
    const rect = surface.getBoundingClientRect()
    current.point = {x:event.clientX-rect.left,y:event.clientY-rect.top}
    if (current.mode === 'pan') { view.x=current.view.x+dx;view.y=current.view.y+dy }
    if (current.mode === 'move') for (const id of marked(current.id) ? selection : [current.id]) {
      const p = index.rects.get(id) ?? position(id)
      temp.set(id,{x:p.x+dx/view.zoom,y:p.y+dy/view.zoom,w:width,h:p.h})
    }
    if (current.mode === 'marquee') {
      const x0=current.x-rect.left,y0=current.y-rect.top
      const {x,y}=current.point
      current.box={left:Math.min(x0,x),top:Math.min(y0,y),right:Math.max(x0,x),bottom:Math.max(y0,y)}
      marquee.hidden=false
      Object.assign(marquee.style,{left:current.box.left+'px',top:current.box.top+'px',width:Math.abs(x-x0)+'px',height:Math.abs(y-y0)+'px'})
    }
    schedule()
  })
  surface.addEventListener('pointerup',event => {
    if (!interaction) return
    const current = interaction
    interaction = null
    if (!current.moved) {
      // Canvas levels have no DOM cards: a click on a drawn node selects it.
      if (current.canvas && current.id && current.mode !== 'connect') {
        if (connectPending) {const {id:source,index} = connectPending; setConnection(null); onConnect(source,index,current.id)}
        else onSelect(current.id,event.shiftKey)
      }
      return
    }
    const suppress = event => event.stopImmediatePropagation()
    surface.addEventListener('click',suppress,{once:true,capture:true})
    setTimeout(()=>{surface.removeEventListener('click',suppress,true);setConnection(null)},0)
    if (current.mode==='move') onMove(new Map([...temp].map(([id,p]) => [id,{x:Math.round(p.x),y:Math.round(p.y)}])))
    if (current.mode==='pan') viewChanged()
    if (current.mode==='connect') {
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-node]')?.dataset.node ?? canvasHit(event)
      if (target) onConnect(current.id,current.index,target)
    }
    if (current.mode==='marquee') {
      marquee.hidden=true
      const box=current.box, a=world(box.left,box.top), b=world(box.right,box.bottom)
      const found=index.query(a.x,a.y,b.x,b.y).nodes
      onMulti([...found].filter(id => {
        const r=index.rects.get(id)
        return r.x <= b.x && r.x+width >= a.x && r.y <= b.y && r.y+r.h >= a.y
      }))
    }
    temp.clear()
    schedule()
  })
  surface.addEventListener('dblclick',event => {
    const id = canvasHit(event)
    if (!id) return
    const r = index.rects.get(id)
    view.zoom = .8
    view.x = surface.clientWidth/2-(r.x+width/2)*view.zoom
    view.y = surface.clientHeight/2-(r.y+r.h/2)*view.zoom
    schedule(); viewChanged()
  })
  surface.addEventListener('pointerleave',() => {if (hover) {hover = undefined; schedule()}})
  surface.addEventListener('pointercancel',() => {interaction=null; temp.clear();marquee.hidden=true;schedule()})
  const resize = new ResizeObserver(() => {miniBitmap = undefined; render()})
  resize.observe(surface)
  const themeWatch = new MutationObserver(() => {colors = palette(host); miniBitmap = undefined; cached = undefined; schedule()})
  themeWatch.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','style']})
  render()
  return {
    close() {clearTimeout(rebuild);resize.disconnect();themeWatch.disconnect();if(frame) cancelAnimationFrame(frame);frame=-1},
    setSelection(next) {
      const previous=selection
      selection=new Set(next)
      if(connectPending)setConnection(null)
      for (const [id,card] of cache) if(previous.has(id)!==marked(id)) {
        card.classList.toggle('selected',marked(id))
        card.querySelector('.node-pick').setAttribute('aria-pressed',String(marked(id)))
      }
      for(const {edge,wire} of visibleWires) wire.classList.toggle('active',activeEdge(edge))
      markMinimap()
      if (surface.dataset.level !== 'detail') schedule()
    },
    updateNode(id,nextNodes) {
      nodes=nextNodes
      nodesVersion++
      const card=cache.get(id)
      if(!card) {if (surface.dataset.level === 'scene') schedule(); return}
      card.querySelector('strong').textContent=title(nodes[id])
      card.querySelector('.node-excerpt').textContent=excerpt(nodes[id])
    },
    setErrors(next) {
      const previous=errors
      errors=next
      errorsVersion++
      for(const [id,card] of cache) if(previous.has(id)!==errors.has(id)) {
        card.querySelector('.node-kind').textContent=kindLabel(id,nodes[id])
        card.classList.toggle('has-error',errors.has(id))
      }
      if (surface.dataset.level !== 'detail') schedule()
    },
    center(id) {
      const r=index.rects.get(id) ?? {...position(id),h:110}
      const drawer=document.querySelector('#inspector')
      const overlap=window.matchMedia('(max-width:1024px)').matches?(drawer?.offsetWidth??0):0
      // Jumping to a node from the outline or diagnostics should land on a readable card.
      if (view.zoom < DETAIL) view.zoom = .78
      view.x=Math.max(40,(surface.clientWidth-overlap)/2)-(r.x+width/2)*view.zoom
      view.y=surface.clientHeight/2-(r.y+50)*view.zoom
      render()
      onCenter({...view})
    }
  }
}
