import {el,button,kinds,shortText} from '../ui.mjs'
import {has,links} from '../domain/project.mjs'
const ns = 'http://www.w3.org/2000/svg'
function svg(tag, props) {
  const node = document.createElementNS(ns,tag)
  for (const [key,value] of Object.entries(props)) node.setAttribute(key,value)
  return node
}
const clamp = (value,min,max) => Math.min(max,Math.max(min,value))
const width = 192
const portY = index => index < 0 ? 91 : 89 + index * 24
export function mountCanvas(host, {project, selection:initialSelection, errors:initialErrors, edges, onSelect, onMove, onConnect, onView, onCenter, onLayout, onMulti, onIsolate, isolated}) {
  const {graph,layout,viewport} = project
  let nodes = graph.nodes, selection = new Set(initialSelection), errors = initialErrors
  const ids = isolated && selection.size ? [...new Set([...selection,...edges.filter(e => selection.has(e.from) || selection.has(e.to)).flatMap(e => [e.from,e.to])])] : Object.keys(nodes)
  const idSet = new Set(ids)
  const position = id => (has(layout,id) ? layout[id] : null) ?? {x:40,y:40}
  const view = {...viewport}
  const surface = el('div',{class:'canvas-surface','aria-label':'Node graph',tabindex:'0'})
  const cards = el('div',{class:'cards'})
  const wires = svg('svg',{class:'wires','aria-hidden':'true'})
  const mini = svg('svg',{class:'minimap',role:'img','aria-label':'Minimap'})
  const marquee = el('div',{class:'marquee',hidden:true})
  const track = svg('path',{class:'track',fill:'none'})
  const temp = new Map()
  const marked = id => selection.has(id)
  let interaction, frame
  let connectPending
  function setConnection(pending) {
    connectPending=pending
    surface.toggleAttribute('data-connecting',Boolean(pending))
    surface.setAttribute('aria-label',pending?'Choose target node for '+pending.id:'Node graph')
  }
  surface.addEventListener('keydown',event=>{
    if (event.key==='Escape' && connectPending) {event.stopPropagation();setConnection(null)}
  })
  const viewChanged = () => onView({...view})
  const zoom = (factor,cx = surface.clientWidth/2,cy = surface.clientHeight/2) => {
    const next = clamp(view.zoom*factor,.08,2)
    view.x = cx - (cx-view.x)*next/view.zoom
    view.y = cy - (cy-view.y)*next/view.zoom
    view.zoom = next
    render()
  }
  const controls = el('div',{class:'canvas-controls'},
    button('−',() => {zoom(.8);viewChanged()},{'aria-label':'Zoom out'}),
    el('output',{id:'zoom-value'}),
    button('+',() => {zoom(1.25);viewChanged()},{'aria-label':'Zoom in'}),
    button('Fit graph',() => {fit(ids);viewChanged()}),
    button('Fit selection',() => {fit([...selection]);viewChanged()}),
    button(isolated ? 'Show all' : 'Isolate branch',onIsolate,{'aria-pressed':String(isolated)}),
    button('Auto layout',onLayout))
  host.replaceChildren(surface)
  surface.append(wires,cards,marquee,controls,mini)
  const zoomOut = controls.querySelector('output')
  function bounds(items) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const id of items) {
      const p = position(id)
      left = Math.min(left,p.x); top = Math.min(top,p.y)
      right = Math.max(right,p.x+width); bottom = Math.max(bottom,p.y+132)
    }
    return items.length ? {left,top,right,bottom} : {left:0,top:0,right:width,bottom:132}
  }
  function fit(items) {
    const {left,top,right,bottom} = bounds(items)
    const w = Math.max(120,surface.clientWidth), h = Math.max(120,surface.clientHeight)
    view.zoom = clamp(Math.min((w-80)/(right-left),(h-112)/(bottom-top),1.1),.08,2)
    view.x = (w-(right+left)*view.zoom)/2
    view.y = (h-(bottom+top)*view.zoom)/2
    render()
  }
  const overview = bounds(ids)
  mini.setAttribute('viewBox',[overview.left,overview.top,overview.right-overview.left,overview.bottom-overview.top].join(' '))
  // A minimap thumbnail cannot resolve thousands of separate cards.
  const step=Math.max(1,Math.ceil(ids.length/224))
  const sample = new Map()
  const extra = new Map()
  const miniViewport = svg('rect',{class:'mini-view'})
  function miniCard(id) {
    const p = position(id)
    return svg('rect',{x:p.x,y:p.y,width,height:104,rx:12})
  }
  for (let index=0; index<ids.length; index+=step) {
    const id=ids[index], marker=miniCard(id)
    sample.set(id,marker)
    mini.append(marker)
  }
  mini.append(miniViewport)
  function markMinimap(previous) {
    for(const id of previous) if(!marked(id)) sample.get(id)?.classList.remove('mini-selected')
    for(const id of selection) sample.get(id)?.classList.add('mini-selected')
    const selectedIds = new Set()
    let count=0
    for(const id of selection) {
      if(count++===20) break
      if(idSet.has(id)&&!sample.has(id)) selectedIds.add(id)
    }
    for(const [id,marker] of extra) if(!selectedIds.has(id)) {marker.remove();extra.delete(id)}
    for(const id of selectedIds) if(!extra.has(id)) {
      const marker = miniCard(id)
      marker.classList.add('mini-selected')
      extra.set(id,marker)
      miniViewport.before(marker)
    }
  }
  markMinimap([])
  mini.addEventListener('click',event => {
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(mini.getScreenCTM().inverse())
    view.x = surface.clientWidth/2 - point.x*view.zoom
    view.y = surface.clientHeight/2 - point.y*view.zoom
    render();viewChanged()
  })
  const offset = id => temp.get(id) ?? position(id)
  function screen(point) {
    return {x:point.x*view.zoom+view.x,y:point.y*view.zoom+view.y}
  }
  function path(from,to) {
    const bend = Math.max(33,Math.abs(to.x-from.x)*.50)
    return 'M'+from.x+','+from.y+' C'+(from.x+bend)+','+from.y+' '+(to.x-bend)+','+to.y+' '+to.x+','+to.y
  }
  const cache = new Map()
  const visibleWires = []
  const arrow = svg('marker',{id:'arrow',viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'})
  arrow.append(svg('path',{d:'M0 0 L8 4 L0 8Z',fill:'#a08fae'}))
  const defs = svg('defs',{})
  defs.append(arrow)
  const kindLabel = (id,node) => (graph.entry===id?'◆ Start · ':'')+kinds[node.kind]+(errors.has(id)?' · Has errors':'')
  const title = node => node.kind==='line' ? node.speaker || 'Speaker' : node.kind==='choice' ? 'Branch' : 'End scene'
  const excerpt = node => shortText(node) || 'No content'
  const activeEdge = edge => marked(edge.from)||marked(edge.to)
  function card(id) {
    const node = nodes[id]
    const card = el('article',{class:'node-card '+node.kind+(marked(id)?' selected':'')+(graph.entry===id?' entry':''),'data-node':id})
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
  function render() {
    const w = surface.clientWidth, h = surface.clientHeight
    const visible = new Set()
    cards.style.transform = 'translate('+view.x+'px,'+view.y+'px) scale('+view.zoom+')'
    for (const id of ids) {
      const p = offset(id), {x,y} = screen(p)
      const visibleHeight = (nodes[id].kind === 'choice' ? Math.max(110,76+24*nodes[id].options.length) : 110)*view.zoom
      if (x > w+100 || y > h+100 || x+width*view.zoom < -100 || y+visibleHeight < -100) continue
      visible.add(id)
      const element = cache.get(id) ?? card(id)
      element.style.left = p.x+'px'
      element.style.top = p.y+'px'
      element.style.minHeight = visibleHeight/view.zoom+'px'
      if (!element.isConnected) cards.append(element)
    }
    for (const [id,node] of cache) if (!visible.has(id)) {node.remove();cache.delete(id)}
    visibleWires.length=0
    wires.replaceChildren(defs)
    for (const edge of edges) {
      if (!idSet.has(edge.from) || !idSet.has(edge.to)) continue
      const a = offset(edge.from), b = offset(edge.to)
      const from = screen({x:a.x+width,y:a.y+portY(edge.index)})
      const to = screen({x:b.x,y:b.y+39})
      if (edge.from === edge.to && !visible.has(edge.from)) continue
      if ((Math.max(from.x,to.x)<-100)||(Math.min(from.x,to.x)>w+100)||(Math.max(from.y,to.y)<-100)||(Math.min(from.y,to.y)>h+100)) continue
      const curve = edge.from === edge.to
        ? 'M'+from.x+','+from.y+' C'+(from.x+70)+','+(from.y-145)+' '+(to.x-70)+','+(to.y-95)+' '+to.x+','+to.y
        : path(from,to)
      const wire = svg('path',{d:curve,class:'wire'+(activeEdge(edge)?' active':''),'marker-end':'url(#arrow)'})
      visibleWires.push({edge,wire})
      wires.append(wire)
    }
    if (interaction?.mode === 'connect' && interaction.point) {
      const p = offset(interaction.id)
      track.setAttribute('d',path(screen({x:p.x+width,y:p.y+portY(interaction.index)}),interaction.point))
      wires.append(track)
    }
    zoomOut.value = Math.round(view.zoom*100)+'%'
    for (const [key,value] of Object.entries({x:-view.x/view.zoom,y:-view.y/view.zoom,width:w/view.zoom,height:h/view.zoom})) miniViewport.setAttribute(key,value)
    surface.dataset.visibleCards = visible.size
    surface.dataset.visibleEdges = visibleWires.length
  }
  surface.addEventListener('wheel',event => {
    if (event.target.closest('.canvas-controls')) return
    event.preventDefault()
    const rect = surface.getBoundingClientRect()
    zoom(event.deltaY > 0 ? .9 : 1.11,event.clientX-rect.left,event.clientY-rect.top)
    viewChanged()
  },{passive:false})
  surface.addEventListener('pointerdown',event => {
    if (event.button !== 0 || event.target.closest('.canvas-controls,.minimap')) return
    const item = event.target.closest('[data-node]')
    const port = event.target.closest('[data-port]')
    interaction = {mode:port?'connect':item?'move':event.shiftKey?'marquee':'pan',id:item?.dataset.node,
      index:Number(port?.dataset.port),x:event.clientX,y:event.clientY,view:{...view},moved:false}
  })
  surface.addEventListener('pointermove',event => {
    if (!interaction || event.buttons !== 1) return
    const current = interaction, dx = event.clientX-current.x, dy = event.clientY-current.y
    if (!current.moved && Math.hypot(dx,dy)<5) return
    if (!current.moved) surface.setPointerCapture(event.pointerId)
    current.moved = true
    const rect = surface.getBoundingClientRect()
    current.point = {x:event.clientX-rect.left,y:event.clientY-rect.top}
    if (current.mode === 'pan') { view.x=current.view.x+dx;view.y=current.view.y+dy }
    if (current.mode === 'move') for (const id of marked(current.id) ? selection : [current.id]) {
      const p = position(id)
      temp.set(id,{x:p.x+dx/view.zoom,y:p.y+dy/view.zoom})
    }
    if (current.mode === 'marquee') {
      const x0=current.x-rect.left,y0=current.y-rect.top
      const {x,y}=current.point
      current.box={left:Math.min(x0,x),top:Math.min(y0,y),right:Math.max(x0,x),bottom:Math.max(y0,y)}
      marquee.hidden=false
      Object.assign(marquee.style,{left:current.box.left+'px',top:current.box.top+'px',width:Math.abs(x-x0)+'px',height:Math.abs(y-y0)+'px'})
    }
    if (!frame) frame=requestAnimationFrame(() => {frame=0;render()})
  })
  surface.addEventListener('pointerup',event => {
    if (!interaction) return
    const current = interaction
    interaction = null
    if (!current.moved) return
    const suppress = event => event.stopImmediatePropagation()
    surface.addEventListener('click',suppress,{once:true,capture:true})
    setTimeout(()=>{surface.removeEventListener('click',suppress,true);setConnection(null)},0)
    if (current.mode==='move') onMove(temp)
    if (current.mode==='pan') viewChanged()
    if (current.mode==='connect') {
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-node]')
      if (target) onConnect(current.id,current.index,target.dataset.node)
    }
    if (current.mode==='marquee') {
      marquee.hidden=true
      const box=current.box
      onMulti(ids.filter(id => {
        const p=screen(position(id))
        return p.x <= box.right && p.x+width*view.zoom >= box.left && p.y <= box.bottom && p.y+110*view.zoom >= box.top
      }))
    }
    temp.clear()
    render()
  })
  surface.addEventListener('pointercancel',() => {interaction=null; temp.clear();marquee.hidden=true;render()})
  const resize = new ResizeObserver(render)
  resize.observe(surface)
  render()
  return {
    close() {resize.disconnect();if(frame) cancelAnimationFrame(frame)},
    setSelection(next) {
      const previous=selection
      selection=new Set(next)
      if(connectPending)setConnection(null)
      for (const [id,card] of cache) if(previous.has(id)!==marked(id)) {
        card.classList.toggle('selected',marked(id))
        card.querySelector('.node-pick').setAttribute('aria-pressed',String(marked(id)))
      }
      for(const {edge,wire} of visibleWires) wire.classList.toggle('active',activeEdge(edge))
      markMinimap(previous)
    },
    updateNode(id,nextNodes) {
      nodes=nextNodes
      const card=cache.get(id)
      if(!card)return
      card.querySelector('strong').textContent=title(nodes[id])
      card.querySelector('.node-excerpt').textContent=excerpt(nodes[id])
    },
    setErrors(next) {
      const previous=errors
      errors=next
      for(const [id,card] of cache) if(previous.has(id)!==errors.has(id)) {
        card.querySelector('.node-kind').textContent=kindLabel(id,nodes[id])
      }
    },
    center(id) {
      const p=position(id)
      const drawer=document.querySelector('#inspector')
      const overlap=window.matchMedia('(max-width:1024px)').matches?(drawer?.offsetWidth??0):0
      view.x=Math.max(40,(surface.clientWidth-overlap)/2)-(p.x+width/2)*view.zoom
      view.y=surface.clientHeight/2-(p.y+50)*view.zoom
      render()
      onCenter({...view})
    }
  }
}
