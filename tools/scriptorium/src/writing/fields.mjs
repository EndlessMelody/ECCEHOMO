import {el,button,kinds} from '../ui.mjs'
import {has,mediaFields,links} from '../domain/project.mjs'
const mediaNames = {background:'Background',actor:'Character',bgm:'Music',voice:'Voice',video:'Video'}

export function writingFields({graph,id,update,live,showMedia = false}) {
  const node = graph.nodes[id]
  const stack = el('div',{class:'fields'})
  function field(label,key,tag,value,props={},onChange) {
    const control = el(tag,{'data-field':key,value: typeof value === 'object' ? '' : value,...props})
    control.addEventListener('change',() => onChange(control.value))
    return el('label',{},el('span',{text:label}),control)
  }
  const ids = Object.keys(graph.nodes)
  function target(label,key,value,onChange) {
    if (ids.length > 300) {
      const listId = 'targets-' + crypto.randomUUID()
      const row = field(label,key,'input',value,{list:listId,placeholder:'Enter target node ID',autocomplete:'off'},onChange)
      const input = row.querySelector('input')
      const list = el('datalist',{id:listId})
      const suggest = () => {
        const query = input.value.toLocaleLowerCase('en')
        list.replaceChildren(...ids.filter(id=>!query||id.toLocaleLowerCase('en').includes(query)).slice(0,70)
          .map(id=>el('option',{value:id,text:kinds[graph.nodes[id].kind]})))
      }
      input.addEventListener('focus',suggest)
      input.addEventListener('input',suggest)
      row.append(list)
      return row
    }
    const row = field(label,key,'select',null,{},onChange)
    const select = row.querySelector('select')
    select.append(el('option',{value:'',text:'Not connected'}))
    if (typeof value === 'string' && value && !has(graph.nodes,value)) select.append(el('option',{value,text:'Missing · '+value}))
    for (const key of ids) select.append(el('option',{value:key,text:key+' · '+kinds[graph.nodes[key].kind]}))
    select.value = typeof value === 'string' ? value : ''
    return row
  }
  function text(label,key,tag,value,mutate,props={}) {
    const row = el('label',{},el('span',{text:label}))
    const control = el(tag,{'data-field':key,value:typeof value === 'string'?value:'',...props})
    let token = Symbol()
    const counter = tag === 'textarea' ? el('small',{class:'counter',text:control.value.length+' characters'}) : null
    let composing = false
    const type = () => {
      if (composing) return
      if (counter) counter.textContent=control.value.length+' characters'
      live(id,token,draft=>mutate(draft,control.value),control)
    }
    control.addEventListener('compositionstart',() => {composing=true})
    control.addEventListener('compositionend',() => {composing=false;type()})
    control.addEventListener('input',type)
    control.addEventListener('blur',() => {token=Symbol()})
    row.append(control)
    if (counter) row.append(counter)
    return row
  }

  if (node.kind === 'end') return el('p',{class:'muted',text:'The route ends here.'})
  if (node.kind === 'line') {
    stack.append(text('Speaker','speaker','input',node.speaker,(n,v)=>n.speaker=v,{maxlength:64}),
      text('Dialogue','text','textarea',node.text,(n,v)=>n.text=v,{rows:showMedia?5:9}),
      target('Next node','next',node.next,value=>update(id,n=>n.next=value)))
    if (showMedia) {
      const media = el('details',{class:'subsection'},el('summary',{text:'Assets and cues'}))
      const assets = el('datalist',{id:'media-refs'},...Object.keys(graph.assets).map(value=>el('option',{value})))
      media.append(assets,el('p',{class:'muted',text:'Leave blank when no asset is needed.'}))
      for (const key of mediaFields) media.append(field(mediaNames[key],key,'input',node[key],{list:'media-refs',maxlength:128,placeholder:'None'},value=>update(id,n=>n[key]=value||null)))
      node.cues.forEach((cue,index) => {
        const prefix='cues.'+index+'.'
        media.append(el('fieldset',{},el('legend',{text:'Cue '+(index+1)}),
          field('Cue ID',prefix+'id','input',cue.id,{},v=>update(id,n=>n.cues[index].id=v)),
          field('Milliseconds',prefix+'atMs','input',String(cue.atMs??''),{type:'number',min:0,step:1},v=>update(id,n=>n.cues[index].atMs=v===''?null:Number(v))),
          field('Assets',prefix+'assetId','input',cue.assetId,{list:'media-refs',placeholder:'None'},v=>update(id,n=>n.cues[index].assetId=v||null)),
          button('Remove cue',()=>update(id,n=>n.cues.splice(index,1)))))
      })
      media.append(button('Add cue',()=>update(id,n=>n.cues.push({id:'cue-'+crypto.randomUUID().slice(0,8),atMs:0,assetId:null}))))
      stack.append(media)
    }
    return stack
  }
  node.options.forEach((option,index) => {
    const prefix='options.'+index+'.'
    const move = offset => update(id,n=>{
      const next=index+offset
      ;[n.options[index],n.options[next]]=[n.options[next],n.options[index]]
    })
    stack.append(el('fieldset',{class:'option-editor'},el('legend',{text:'Option '+(index+1)}),
      text('Choice label',prefix+'label','textarea',option.label,(n,v)=>n.options[index].label=v,{rows:2}),
      field('Option ID',prefix+'id','input',option.id,{maxlength:64},v=>update(id,n=>n.options[index].id=v)),
      target('Target node',prefix+'next',option.next,v=>update(id,n=>n.options[index].next=v)),
      el('div',{class:'button-row'},
        button('↑',()=>move(-1),{disabled:index===0,'aria-label':'Move option '+(index+1)+' up'}),
        button('↓',()=>move(1),{disabled:index===node.options.length-1,'aria-label':'Move option '+(index+1)+' down'}),
        button('Remove option',()=>update(id,n=>n.options.splice(index,1))))))
  })
  stack.append(button('Add option',()=>update(id,n=>n.options.push({id:'opt-'+crypto.randomUUID().slice(0,8),label:'',next:''}))))
  return stack
}

export function assetUses(graph) {
  const uses=new Map()
  function add(asset,id) {
    if (typeof asset !== 'string' || !asset) return
    if (!uses.has(asset)) uses.set(asset,new Set())
    uses.get(asset).add(id)
  }
  for (const [id,node] of Object.entries(graph.nodes)) {
    if (node.kind!=='line') continue
    for (const field of mediaFields) add(node[field],id)
    for (const cue of node.cues) add(cue.assetId,id)
  }
  return uses
}

export const incomingLinks = (graph,id) => Object.entries(graph.nodes).flatMap(([from,node]) =>
  links(node).filter(link=>link.to===id).map(link=>({from,...link})))
