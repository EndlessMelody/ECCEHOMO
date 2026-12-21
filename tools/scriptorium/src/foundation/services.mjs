import {SDKError,checkedJSON} from '../sdk/index.mjs'
const fail = (code,message)=>{throw new SDKError(code,message)}
const own=(obj,key)=>Object.hasOwn(obj,key)

export function createCommands() {
  const entries=new Map(), keys=new Map()
  return {
    register(def) {
      if(typeof def.id!=='string'||!def.id.includes('.')||typeof def.title!=='string'||typeof def.run!=='function')fail('BAD_PAYLOAD','Invalid command.')
      if(entries.has(def.id)||def.key&&keys.has(def.key))fail('DUPLICATE_ID','Duplicate command or shortcut.')
      entries.set(def.id,def)
      if(def.key)keys.set(def.key,def)
    },
    list(){return [...entries.values()].map(def=>({id:def.id,title:def.title,enabled:def.when?.()??true}))},
    execute(id){
      const def=entries.get(id)
      if(!def||def.when&&!def.when())return false
      return def.run()
    },
    shortcut(event,context) {
      // A focused code editor that already handled the key (chords such as Ctrl+K Ctrl+0) keeps it.
      if(event.isComposing||event.keyCode===229||context.modal||event.defaultPrevented)return false
      const key=(event.ctrlKey||event.metaKey?'mod+':'')+(event.shiftKey?'shift+':'')+(event.altKey?'alt+':'')+event.key.toLowerCase()
      const def=keys.get(key)
      if(!def||context.editable&&def.context!=='global'||def.when&&!def.when())return false
      event.preventDefault()
      def.run()
      return true
    }
  }
}

export function applyEdits(graph,edits) {
  if(!Array.isArray(edits)||edits.length<1||edits.length>100)fail('BAD_PAYLOAD','Provide between 1 and 100 edits.')
  const draft=structuredClone(graph)
  const touched=new Set()
  for(const edit of edits) {
    if(!edit||typeof edit.node!=='string'||!own(draft.nodes,edit.node))fail('PRECONDITION','The node was deleted.')
    const node=draft.nodes[edit.node]
    const claim=field=>{
      const key=JSON.stringify([edit.node,field])
      if(touched.has(key))fail('PRECONDITION','Two edits target the same field.')
      touched.add(key)
    }
    if(edit.kind==='setLine') {
      if(node.kind!=='line'||!['speaker','text'].includes(edit.field)||typeof edit.value!=='string'||!edit.value.length||edit.value.length>(edit.field==='speaker'?64:100000))fail('BAD_PAYLOAD','Invalid dialogue or speaker.')
      claim(edit.field)
      node[edit.field]=edit.value
    } else if (edit.kind==='connect') {
      if(typeof edit.target!=='string'||!own(draft.nodes,edit.target))fail('PRECONDITION','The target node was deleted.')
      if(node.kind==='line'&&edit.optionId===undefined) {claim('next');node.next=edit.target}
      else if(node.kind==='choice'&&typeof edit.optionId==='string') {
        const matches=node.options.filter(option=>option.id===edit.optionId)
        if(matches.length!==1)fail('PRECONDITION','The option could not be identified uniquely.')
        claim('option:'+edit.optionId)
        matches[0].next=edit.target
      } else fail('BAD_PAYLOAD','The link does not match the node type.')
    } else fail('BAD_PAYLOAD','Unsupported edit.')
  }
  return draft
}

export function createPreferences(storage=globalThis.localStorage) {
  const key='eccehomo:scriptorium:v1:foundation'
  const defaults=()=>({version:1,disabled:[],lowEffects:false,modules:{},projects:{}})
  let state=defaults(),raw
  try {
    raw=storage?.getItem(key)
    if(raw) {
      const parsed=checkedJSON(JSON.parse(raw))
      if(parsed.version!==1||!Array.isArray(parsed.disabled)||parsed.disabled.some(id=>typeof id!=='string')
        ||typeof parsed.lowEffects!=='boolean'||!parsed.modules||Array.isArray(parsed.modules)||typeof parsed.modules!=='object'
        ||!parsed.projects||Array.isArray(parsed.projects)||typeof parsed.projects!=='object') {
        storage.setItem(key+':backup',raw)
      } else state=parsed
    }
  } catch {
    try {if(raw)storage?.setItem(key+':backup',raw)} catch { /* Draft storage is independent. */ }
  }
  const written=new Map()
  function persist(){try {storage?.setItem(key,JSON.stringify(state));return true}catch{return false}}
  return {
    disabled:()=>state.disabled.slice(),
    setDisabled(ids){state.disabled=[...new Set(ids)];return persist()},
    lowEffects:()=>state.lowEffects,
    setLowEffects(value){state.lowEffects=Boolean(value);return persist()},
    // Geometry lives in its own keys so a 20,000-node layout is not re-serialised with every
    // preference, and a pan writes only the small viewport record.
    geometry(id){
      try {
        const view=storage?.getItem(key+':view:'+id), layout=storage?.getItem(key+':layout:'+id)
        if(view&&layout)return {viewport:JSON.parse(view),layout:JSON.parse(layout)}
      } catch { /* Fall back to the legacy record. */ }
      return own(state.projects,id)?state.projects[id]:null
    },
    setGeometry(id,geometry){
      if(!storage)return false
      try {
        if(written.get(id)!==geometry.layout) {
          storage.setItem(key+':layout:'+id,JSON.stringify(geometry.layout))
          written.set(id,geometry.layout)
        }
        storage.setItem(key+':view:'+id,JSON.stringify(geometry.viewport))
      } catch {return false}
      const recent=(Array.isArray(state.geometry)?state.geometry:[]).filter(item=>item!==id)
      recent.push(id)
      while(recent.length>10) {
        const old=recent.shift()
        try {storage.removeItem(key+':layout:'+old);storage.removeItem(key+':view:'+old)} catch { /* Best effort. */ }
        written.delete(old)
      }
      const changed=own(state.projects,id)||String(state.geometry)!==String(recent)
      if(own(state.projects,id))delete state.projects[id]
      state.geometry=recent
      return changed?persist():true
    },
    get(owner,name){return own(state.modules,owner)&&own(state.modules[owner],name)?checkedJSON(state.modules[owner][name]):null},
    set(owner,name,value){
      if(!own(state.modules,owner))state.modules[owner]={}
      Object.defineProperty(state.modules[owner],name,{value:checkedJSON(value),enumerable:true,configurable:true,writable:true})
      return persist()
    }
  }
}

export function searchSidecars(project,query) {
  const results=[]
  const match=text=>typeof text==='string'&&text.toLocaleLowerCase('en').normalize('NFC').includes(query)
  for(const [node,note] of Object.entries(project.notes))if(match(note))results.push({node,label:'Notes',detail:note})
  for(const row of project.editorial)if(match(row.name)||match(row.details))results.push({node:row.node,label:row.name,detail:row.details})
  for(const row of project.facts??[])if(match(row.fact)||match(row.subject))results.push({node:row.node,label:row.fact,detail:row.subject})
  for(const row of project.checkpoints)if(match(row.name))results.push({node:row.trail.at(-1)?.id,label:row.name,detail:'Playtest checkpoint'})
  return results.slice(0,80)
}
