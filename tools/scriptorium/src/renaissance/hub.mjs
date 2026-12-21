import {el,button} from '../ui.mjs'
import {makeProject,newNode} from '../domain/project.mjs'

export const templates = Object.freeze([
  {id:'blank',name:'Blank story',detail:'Start with one ending and connect your own route.'},
  {id:'linear',name:'Linear visual novel',detail:'Two lines of dialogue lead to one ending.'},
  {id:'branching',name:'Branching story',detail:'Two choices lead to separate endings.'},
  {id:'psychological',name:'Psychological drama',detail:'A dialogue scene with notes on character motivation.'}
])

export function fromTemplate(id,title) {
  if(!templates.some(template=>template.id===id)) throw new Error('Template not found.')
  const line=(speaker,text,next)=>({...newNode('line'),speaker,text,next})
  const end={kind:'end'}
  const graphs={
    blank:{entry:'end',nodes:{end}},
    linear:{entry:'arrival',nodes:{
      arrival:line('NAR','Rain pools on the porch.','reply'),
      reply:line('An','I was waiting for those footsteps.','end'),end
    }},
    branching:{entry:'choice',nodes:{
      choice:{kind:'choice',options:[{id:'stay',label:'Stay and listen to the rain',next:'stay'},{id:'leave',label:'Head to the station before dawn',next:'leave'}]},
      stay:end,leave:{kind:'end'}
    }},
    psychological:{entry:'room',nodes:{
      room:line('NAR','The chair across from her is still empty.','question'),
      question:line('An','What if I remember it wrong?','end'),end
    }}
  }
  const next=makeProject({schema:1,seed:0,assets:{},...graphs[id]},title.trim().slice(0,96)||templates.find(row=>row.id===id).name)
  next.notes[next.graph.entry]='Non-canon starter template.'
  if(id==='psychological') next.editorial.push({
    id:'fixture-an',type:'Character',name:'An',status:'Proposed',details:'Suggested motivation: An wants to verify a memory before retelling it.',
    node:'question',related:''
  })
  return next
}

export function mountHub(container,{project,status,recent,open,create,importFile,recover,settings,extensions,docs}) {
  let current=true
  const title=el('input',{maxlength:96,placeholder:'New project name',id:'hub-project-name'})
  const list=el('div',{class:'ren-list',role:'status'},el('p',{text:'Loading local projects…'}))
  const name=project().title
  const data=status()
  const cards=templates.map(template=>el('article',{class:'ren-template'},
    el('h3',{text:template.name}),el('p',{class:'muted',text:template.detail}),
    button('Create from '+template.name,()=>void create(template.id,title.value),{'data-template':template.id})))
  container.replaceChildren(el('div',{class:'ren-page ren-hub'},
    el('header',{class:'ren-page-head'},el('div',{},el('h1',{text:'Project Hub'}),el('p',{class:'muted',text:'Open a local draft or start from a non-canon template.'})),button('Import project',importFile,{class:'primary'})),
    el('div',{class:'ren-hub-grid'},
      el('section',{class:'ren-panel'},el('h2',{text:'Current project'}),el('h3',{class:'ren-current-title',text:name}),
        el('p',{text:data.nodes+' nodes · '+data.errors+' validation errors · '+data.revision}),
        el('div',{class:'button-row'},button('Keep editing',()=>open(null)),button('Recover draft',recover),button('Project settings',settings))),
      el('section',{class:'ren-panel'},el('h2',{text:'Recent projects'}),list)),
    el('section',{class:'ren-panel'},el('h2',{text:'Create from a template'}),el('label',{for:'hub-project-name',class:'ren-field'},'Project name',title),
      el('div',{class:'ren-templates'},...cards)),
    el('div',{class:'button-row'},button('Extension Manager',extensions),button('User guide',docs))))
  Promise.resolve().then(recent).then(rows=>{
    if(!current)return
    list.replaceChildren(...rows.map(row=>el('div',{class:'ren-recent'},
      el('span',{},el('strong',{text:row.title}),el('small',{text:row.nodes+' nodes · '+(row.active?'Open now':'Saved locally')})),
      button(row.active?'Continue':'Open',()=>void open(row.active?null:row.id),{'aria-label':'Open '+row.title}))))
    if(!rows.length)list.append(el('p',{class:'muted',text:'Saved projects will appear here.'}))
  }).catch(()=>{if(current)list.replaceChildren(el('p',{class:'warning',text:'Could not load local projects.'}))})
  return ()=>{current=false}
}
