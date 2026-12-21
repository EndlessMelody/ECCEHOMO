const editorViews = [
  {id:'graph',label:'Graph',kind:'graph',icon:'◇'},
  {id:'script',label:'Script',kind:'script',icon:'¶'},
  {id:'json',label:'JSON',kind:'json',icon:'{}'},
  {id:'manuscript',label:'Manuscript',kind:'manuscript',icon:'❡'},
  {id:'preview',label:'Playtest',kind:'preview',icon:'▷'},
  {id:'editorial',label:'Editorial',kind:'editorial',icon:'▤'},
  {id:'assets',label:'Assets',kind:'assets',icon:'▧'}
]
const studioPages = ['tools','story','qa','production']
const kinds = new Set([...editorViews.map(view=>view.kind),'hub','extensions','developer','settings','gallery','docs',...studioPages])
const pageTitles = {hub:'Project Hub',extensions:'Extension Manager',developer:'Developer tools',settings:'Appearance',gallery:'Component gallery',docs:'User guide',
  tools:'Writing tools',story:'Story structure',qa:'Playtest & QA',production:'Production'}
const pages = new Set(['hub','extensions','developer','settings','gallery','docs',...studioPages])
const limits = {tabs:24,history:80,recent:16}
const storagePrefix = 'eccehomo:scriptorium:v1:desk:'
const bounded = (value,max) => typeof value==='string' && value.trim() && value.length<=max
const direction = value => ['vertical','horizontal'].includes(value)?value:'none'
const presentation = value => ['focus','zen'].includes(value)?value:'normal'
const size = value => Number.isFinite(value)?Math.max(20,Math.min(80,Math.round(value))):50
const equals = (left,right) => Boolean(left && right && left.id===right.id && left.kind===right.kind && left.node===right.node)

function descriptor(value) {
  if (!bounded(value?.id,256) || !bounded(value.label,200) || !kinds.has(value.kind)) return null
  const tab={id:value.id,label:value.label,kind:value.kind}
  if (bounded(value.node,128)) tab.node=value.node
  if (value.pinned===true) tab.pinned=true
  else if (value.preview===true) tab.preview=true
  return tab
}
function descriptors(values,max) {
  return Array.isArray(values)?values.slice(-max).map(descriptor).filter(Boolean):[]
}
function unique(tabs) {
  return [...new Map(tabs.map(tab=>[tab.id,tab])).values()]
}
const pinnedFirst = tabs => [...tabs.filter(tab=>tab.pinned),...tabs.filter(tab=>!tab.pinned)]
const firstTab = () => descriptor(editorViews[0])

export function normaliseDesk(value) {
  const data=value?.schema===1?value:{}
  const tabs=unique(descriptors(data.tabs,limits.tabs))
  if (!tabs.length) tabs.push(firstTab())
  const preview=tabs.find(tab=>tab.preview&&tab.id===data.active)??tabs.find(tab=>tab.preview)
  const ordered=pinnedFirst(tabs).filter(tab=>!tab.preview||tab.id===preview.id)
  const active=ordered.some(tab=>tab.id===data.active)?data.active:ordered[0].id
  const history=descriptors(data.history,limits.history)
  if (!history.length) history.push(ordered.find(tab=>tab.id===active))
  const cursor=Number.isInteger(data.cursor)?Math.min(history.length-1,Math.max(0,data.cursor)):history.length-1
  return {schema:1,tabs:ordered,active,history,cursor,recent:unique(descriptors(data.recent,limits.recent)),
    split:direction(data.split),ratio:size(data.ratio),mode:presentation(data.mode)}
}

export function createDeskModel(initial) {
  let data=normaliseDesk(initial)
  const active=()=>data.tabs.find(tab=>tab.id===data.active)
  function record(tab) {
    if (equals(data.history[data.cursor],tab)) {
      data.history[data.cursor]={...tab}
      return
    }
    data.history=[...data.history.slice(0,data.cursor+1),{...tab}].slice(-limits.history)
    data.cursor=data.history.length-1
  }
  function remove(id,recent=true) {
    const index=data.tabs.findIndex(tab=>tab.id===id)
    if (index<0) return
    const [tab]=data.tabs.splice(index,1)
    if (recent) data.recent=[{...tab,preview:false},...data.recent.filter(item=>item.id!==id)].slice(0,limits.recent)
    if (data.active===id) data.active=(data.tabs[Math.min(index,data.tabs.length-1)]??firstTab()).id
    if (!data.tabs.length) data.tabs.push(firstTab())
  }
  function visit(value,remember=true) {
    const tab=descriptor(value)
    if (!tab) return null
    const existing=data.tabs.find(item=>item.id===tab.id)
    if (existing) {
      if (existing.pinned) {tab.pinned=true;delete tab.preview}
      if (!existing.preview) delete tab.preview
    }
    if (tab.preview) {
      const other=data.tabs.find(item=>item.preview&&item.id!==tab.id)
      if (other) remove(other.id,false)
    }
    if (!existing&&data.tabs.length>=limits.tabs) {
      const expendable=data.tabs.find(item=>!item.pinned&&item.id!==data.active)
      if (!expendable) return null
      remove(expendable.id)
    }
    const current=data.tabs.findIndex(item=>item.id===tab.id)
    if (current>=0) data.tabs[current]=tab
    else data.tabs.push(tab)
    data.tabs=pinnedFirst(data.tabs)
    data.active=tab.id
    data.recent=data.recent.filter(item=>item.id!==tab.id)
    if (remember) record(tab)
    return {...tab}
  }
  function traverse(delta) {
    const next=data.cursor+delta
    if (next<0||next>=data.history.length) return null
    const tab=visit(data.history[next],false)
    if (tab) data.cursor=next
    return tab
  }
  function close(id=data.active) {
    if (!data.tabs.some(tab=>tab.id===id)) return null
    const wasActive=data.active===id
    remove(id)
    if (wasActive) record(active())
    return {tab:{...active()},wasActive}
  }
  function pin(id=data.active) {
    const tab=data.tabs.find(item=>item.id===id)
    if (!tab) return
    if (tab.pinned) delete tab.pinned
    else {tab.pinned=true;delete tab.preview}
    data.tabs=pinnedFirst(data.tabs)
  }
  function move(id,offset) {
    if (!Number.isInteger(offset) || !offset) return false
    const index=data.tabs.findIndex(tab=>tab.id===id)
    const destination=index+offset
    if (index<0||destination<0||destination>=data.tabs.length) return false
    if (Boolean(data.tabs[index].pinned)!==Boolean(data.tabs[destination].pinned)) return false
    const [tab]=data.tabs.splice(index,1)
    data.tabs.splice(destination,0,tab)
    return true
  }
  return {
    visit,close,pin,move,back:()=>traverse(-1),forward:()=>traverse(1),active:()=>({...active()}),
    reopen:(id=data.recent[0]?.id)=>{const tab=data.recent.find(item=>item.id===id);return tab?visit({...tab,preview:false}):null},
    split:(next,ratio=data.ratio)=>{data.split=direction(next);data.ratio=size(ratio)},
    mode:next=>{data.mode=presentation(next)},
    reset:()=>{data=normaliseDesk()},
    state:()=>structuredClone(data)
  }
}

export function createDesk({by,el,button,select,split,reset,notify,activities=editorViews}) {
  let model=createDeskModel(),projectId,menuFor,signature='',trailSignature='',dragged
  const narrowScreen=window.matchMedia('(max-width:800px)')
  const stacked=()=>narrowScreen.matches
  let crumbSignature=''
  const activityItems=activities.filter(item=>descriptor(item))
  function persist() {
    if (!projectId) return
    try { window.localStorage.setItem(storagePrefix+encodeURIComponent(projectId),JSON.stringify(model.state())) }
    catch { /* Workspace storage is independent of project content. */ }
  }
  function update(tab,activate=true) {
    persist();render()
    if (tab && activate) select(tab)
    return tab
  }
  function findTab(id) {return [...by('desk-tabs').querySelectorAll('[data-desk-tab]')].find(tab=>tab.dataset.deskTab===id)}
  function restore(id,{activate=true}={}) {
    let saved
    projectId=bounded(id,250)?id:null
    try {if(projectId)saved=JSON.parse(window.localStorage.getItem(storagePrefix+encodeURIComponent(projectId))??'null')}
    catch {saved=null}
    // A tab title is UI metadata. Relabel restored tabs without altering what they point to.
    for(const list of [saved?.tabs,saved?.history,saved?.recent]) {
      if(!Array.isArray(list))continue
      for(const tab of list) {
        if(!tab||typeof tab!=='object'||Array.isArray(tab))continue
        const title=activityItems.find(item=>item.kind===tab.kind)?.label??
          editorViews.find(item=>item.kind===tab.kind)?.label??
          (Object.hasOwn(pageTitles,tab.kind)?pageTitles[tab.kind]:null)
        if(title)tab.label=tab.node&&tab.id===tab.kind+':'+tab.node?tab.node:title
      }
    }
    model=createDeskModel(saved)
    menuFor=undefined
    signature='';trailSignature='';crumbSignature=''
    updateMode()
    const state=model.state()
    split(state.split,state.ratio)
    render()
    if (activate) select(model.active())
    return state
  }
  function visit(value,{activate=true}={}) {
    const current=model.active()
    if (!activate&&equals(value,current)&&value.label===current.label&&(!current.preview||value.preview===true)) return current
    const accepted=model.visit(value)
    if (!accepted) return
    return update(accepted,activate)
  }
  function close(id=model.active().id) {
    const outcome=model.close(id)
    if (!outcome) return
    menuFor=undefined
    update(outcome.tab,outcome.wasActive)
    findTab(outcome.tab.id)?.focus()
  }
  function pin(id=model.active().id) {
    model.pin(id)
    menuFor=undefined
    update()
    findTab(id)?.focus()
  }
  function reorder(id,offset) {
    if (!model.move(id,offset)) return
    menuFor=undefined
    update()
    findTab(id)?.focus()
  }
  function setSplit(next,ratio) {
    model.split(next,ratio)
    const state=model.state()
    update()
    split(state.split,state.ratio)
  }
  function updateMode() {
    const name=model.state().mode
    by('workspace')?.setAttribute('data-desk-mode',name)
    document.documentElement.dataset.deskMode=name
  }
  function mode(next) {
    if (next===undefined) return model.state().mode
    model.mode(next)
    updateMode()
    update()
  }
  function resetDesk() {
    model.reset()
    menuFor=undefined
    updateMode()
    reset?.()
    const state=model.state()
    split(state.split,state.ratio)
    update(model.active())
    notify?.('Workspace reset.')
  }
  function openMenu(id) {
    menuFor=id
    render()
    by('desk-actions').querySelector('[role="menuitem"]:not(:disabled)')?.focus()
  }
  function menuKeys(event,tabter) {
    const items=[...event.currentTarget.querySelectorAll('[role="menuitem"]:not(:disabled)')]
    const index=items.indexOf(event.target)
    const next=event.key==='Home'?0:event.key==='End'?items.length-1:
      event.key==='ArrowDown'?(index+1)%items.length:event.key==='ArrowUp'?(index-1+items.length)%items.length:null
    if(event.key==='Tab') {
      queueMicrotask(()=>{if(menuFor===tabter){menuFor=undefined;render()}})
      return
    }
    if (next!==null || event.key==='Escape') {
      event.preventDefault();event.stopPropagation()
      if (event.key==='Escape') {menuFor=undefined;render();findTab(tabter)?.focus()}
      else items[next]?.focus()
    }
  }
  function tabKeys(event,tab) {
    const state=model.state()
    const index=state.tabs.findIndex(item=>item.id===tab.id)
    const next=event.key==='Home'?0:event.key==='End'?state.tabs.length-1:
      event.key==='ArrowLeft'?(index-1+state.tabs.length)%state.tabs.length:
      event.key==='ArrowRight'?(index+1)%state.tabs.length:null
    if (event.key==='Delete' || next!==null || event.key==='ContextMenu' || event.shiftKey&&event.key==='F10') {
      event.preventDefault();event.stopPropagation()
      if (event.key==='Delete') close(tab.id)
      else if (next!==null) {
        if (event.altKey&&['ArrowLeft','ArrowRight'].includes(event.key)) reorder(tab.id,event.key==='ArrowLeft'?-1:1)
        else {
          const target=findTab(state.tabs[next].id)
          for(const control of by('desk-tabs').querySelectorAll('[data-desk-tab]'))control.tabIndex=control===target?0:-1
          target?.focus()
        }
      } else openMenu(tab.id)
    }
  }
  function renderTabs(state) {
    const host=by('desk-tabs')
    if (!host) return
    const scene=by('scene')
    host.setAttribute('role','tablist')
    host.setAttribute('aria-label','Editor tabs')
    const key=JSON.stringify([state.tabs.map(({id,label,pinned,preview})=>[id,label,pinned,preview]),state.active])
    if (key===signature) return
    signature=key
    const focused=document.activeElement?.dataset.deskTab
    host.replaceChildren(...state.tabs.map((tab,index)=>{
      const current=tab.id===state.active
      const control=button(tab.label,()=>{menuFor=undefined;visit(tab)},{
        id:'desk-tab-'+index,class:'desk-tab'+(tab.preview?' is-preview':'')+(tab.pinned?' is-pinned':''),
        role:'tab','aria-selected':String(current),'aria-controls':pages.has(tab.kind)?'desk-page':'scene','aria-label':tab.label+(tab.pinned?', pinned':tab.preview?', preview':''),
        tabindex:current?'0':'-1','data-desk-tab':tab.id,draggable:'true',title:tab.label
      })
      control.addEventListener('keydown',event=>tabKeys(event,tab))
      control.addEventListener('focusout',event=>{
        if(event.relatedTarget?.closest?.('#desk-tabs'))return
        const selected=model.active().id
        for(const item of host.querySelectorAll('[data-desk-tab]'))item.tabIndex=item.dataset.deskTab===selected?0:-1
      })
      control.addEventListener('contextmenu',event=>{event.preventDefault();openMenu(tab.id)})
      control.addEventListener('dragstart',event=>{dragged=tab.id;event.dataTransfer?.setData('application/x-scriptorium-tab','tab')})
      control.addEventListener('dragend',()=>{dragged=undefined})
      control.addEventListener('dragover',event=>{if(dragged&&dragged!==tab.id)event.preventDefault()})
      control.addEventListener('drop',event=>{
        if(!dragged||dragged===tab.id)return
        event.preventDefault()
        const index=state.tabs.findIndex(item=>item.id===dragged)
        reorder(dragged,state.tabs.indexOf(tab)-index)
        dragged=undefined
      })
      return control
    }))
    scene?.setAttribute('role','tabpanel')
    const selectedIndex=state.tabs.findIndex(tab=>tab.id===state.active)
    const activePanel=pages.has(state.tabs[selectedIndex]?.kind)?by('desk-page'):scene
    activePanel?.setAttribute('role','tabpanel')
    activePanel?.setAttribute('aria-labelledby','desk-tab-'+selectedIndex)
    if(focused)findTab(focused)?.focus({preventScroll:true})
  }
  function render() {
    const state=model.state()
    const active=model.active()
    const rail=by('desk-activity')
    const trail=by('desk-breadcrumb')
    const actions=by('desk-actions')
    if (!rail || !trail || !actions) return
    const nextTrail=JSON.stringify([active.kind,state.mode,state.split,state.cursor>0,state.cursor<state.history.length-1,
      state.recent.map(tab=>[tab.id,tab.label]),menuFor,state.tabs.map(tab=>[tab.id,tab.pinned]),state.active])
    renderTabs(state)
    const nextCrumb=JSON.stringify([active.kind,active.label,active.node])
    if(nextCrumb!==crumbSignature){
      crumbSignature=nextCrumb
      const parent=activityItems.find(item=>item.kind===active.kind)
      trail.replaceChildren(
        parent&&active.node?button(parent.label,()=>visit(parent),{class:'desk-crumb','aria-label':'Back to '+parent.label}):el('span',{class:'desk-crumb',text:parent?.label??active.label}),
        ...(active.node?[el('span',{class:'desk-crumb-node',text:active.node,title:active.node})]:[]))
    }
    const divider=by('desk-splitter')
    if (divider) {
      divider.hidden=state.split==='none'
      divider.setAttribute('aria-orientation',(state.split==='horizontal'||stacked())?'horizontal':'vertical')
      divider.setAttribute('aria-valuenow',state.ratio)
    }
    if (nextTrail===trailSignature) return
    trailSignature=nextTrail
    const focusKey=document.activeElement?.dataset.deskControl
    rail.replaceChildren(...activityItems.map(item=>button(item.icon??item.label,()=>visit(item),{
      class:'desk-rail-item',title:item.label,'aria-label':item.label, 'aria-pressed':String(active.kind===item.kind),
      'data-desk-control':'rail-'+item.id
    })))
    const action=(label,fn,key,props={})=>button(label,fn,{class:'desk-action','data-desk-control':key,...props})
    const menuTab=state.tabs.find(tab=>tab.id===menuFor)
    const where=menuTab?state.tabs.indexOf(menuTab):-1
    const movable=offset=>Boolean(state.tabs[where+offset])&&Boolean(menuTab.pinned)===Boolean(state.tabs[where+offset].pinned)
    const menu=menuTab?el('div',{class:'desk-tab-menu',role:'menu','aria-label':'Tab actions for '+menuTab.label,
      onkeydown:event=>menuKeys(event,menuTab.id)},
      action(menuTab.pinned?'Unpin':'Pin tab',()=>pin(menuTab.id),'pin',{role:'menuitem'}),
      action('Move tab left',()=>reorder(menuTab.id,-1),'left',{role:'menuitem',disabled:!movable(-1)}),
      action('Move tab right',()=>reorder(menuTab.id,1),'right',{role:'menuitem',disabled:!movable(1)}),
      action('Close tab',()=>close(menuTab.id),'close',{role:'menuitem'}),
      action('Split side by side',()=>{menuFor=undefined;setSplit('vertical');findTab(menuTab.id)?.focus()},'split-side',{role:'menuitem'}),
      action('Split top and bottom',()=>{menuFor=undefined;setSplit('horizontal');findTab(menuTab.id)?.focus()},'split-stack',{role:'menuitem'}),
      ...state.recent.slice(0,5).map(tab=>action('Reopen '+tab.label,()=>{menuFor=undefined;update(model.reopen(tab.id));findTab(tab.id)?.focus()},'reopen-'+tab.id,{role:'menuitem'})),
      action('Reset workspace',resetDesk,'reset',{role:'menuitem'})):null
    actions.replaceChildren(
      action('←',()=>update(model.back()),'back',{'aria-label':'Go back',disabled:state.cursor<=0}),
      action('→',()=>update(model.forward()),'forward',{'aria-label':'Go forward',disabled:state.cursor>=state.history.length-1}),
      action(state.split==='none'?'Split editor':'Close split',()=>setSplit(state.split==='none'?'vertical':'none'),'split'),
      action(state.mode==='focus'?'Exit focus mode':'Focus mode',()=>mode(state.mode==='focus'?'normal':'focus'),'focus',{'aria-pressed':String(state.mode==='focus')}),
      action(state.mode==='zen'?'Exit Zen mode':'Zen mode',()=>mode(state.mode==='zen'?'normal':'zen'),'zen',{'aria-pressed':String(state.mode==='zen')}),
      action('⋯',()=>{if(menuFor){menuFor=undefined;render()}else openMenu(active.id)},'menu',{'aria-label':'Tab actions','aria-haspopup':'menu','aria-expanded':String(Boolean(menu))}),...(menu?[menu]:[]))
    if (focusKey) for (const region of [actions,rail]) {
      [...region.querySelectorAll('[data-desk-control]')].find(item=>item.dataset.deskControl===focusKey&&!item.disabled)?.focus({preventScroll:true})
    }
  }
  narrowScreen.addEventListener('change',render)
  const divider=by('desk-splitter')
  if (divider) {
    divider.setAttribute('role','separator')
    divider.setAttribute('aria-label','Editor pane size')
    divider.setAttribute('aria-controls','scene')
    divider.setAttribute('aria-valuemin','20')
    divider.setAttribute('aria-valuemax','80')
    divider.tabIndex=0
    divider.addEventListener('keydown',event=>{
      const current=model.state()
      const horizontal=current.split==='horizontal'||stacked()
      const offset=event.key===(horizontal?'ArrowUp':'ArrowLeft')?-5:event.key===(horizontal?'ArrowDown':'ArrowRight')?5:0
      if(!offset&&event.key!=='Home'&&event.key!=='End')return
      event.preventDefault();event.stopPropagation()
      setSplit(current.split,event.key==='Home'?20:event.key==='End'?80:current.ratio+offset)
    })
    let pointer
    divider.addEventListener('pointerdown',event=>{
      const current=model.state()
      if(current.split==='none'||event.button!==0)return
      const box=divider.parentElement?.getBoundingClientRect()
      const horizontal=current.split==='horizontal'||stacked()
      const span=horizontal?box?.height:box?.width
      if(!span)return
      pointer={...current,horizontal,span,position:horizontal?event.clientY:event.clientX}
      divider.setPointerCapture?.(event.pointerId)
    })
    divider.addEventListener('pointermove',event=>{
      if(!pointer)return
      const delta=(pointer.horizontal?event.clientY:event.clientX)-pointer.position
      setSplit(pointer.split,pointer.ratio+100*delta/pointer.span)
    })
    for(const eventName of ['pointerup','pointercancel','lostpointercapture']) divider.addEventListener(eventName,()=>{pointer=undefined})
  }
  document.addEventListener('pointerdown',event=>{
    if (!menuFor || by('desk-actions')?.contains(event.target) || by('desk-tabs')?.contains(event.target)) return
    menuFor=undefined;render()
  })
  document.addEventListener('keydown',event=>{
    if (event.defaultPrevented || event.key!=='Escape' || by('dialog')?.open || model.state().mode==='normal') return
    mode('normal')
    findTab(model.active().id)?.focus()
  })
  return {restore,visit,render,close,pin,move:reorder,mode,setSplit,reset:resetDesk,state:()=>model.state(),
    back:()=>update(model.back()),forward:()=>update(model.forward()),reopen:id=>update(model.reopen(id))}
}

