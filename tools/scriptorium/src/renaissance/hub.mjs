import {el,button} from '../ui.mjs'
import {makeProject,newNode} from '../domain/project.mjs'

export const templates = Object.freeze([
  {id:'blank',name:'Blank story',detail:'Start with one ending and connect your own route.'},
  {id:'linear',name:'Linear visual novel',detail:'Two lines of dialogue lead to one ending.'},
  {id:'branching',name:'Branching story',detail:'Two choices lead to separate endings.'},
  {id:'psychological',name:'Psychological drama',detail:'A dialogue scene with notes on character motivation.'},
  {id:'sample-vi',name:'Mẫu: Chuông chiều (tiếng Việt)',detail:'A short Vietnamese sample with choices, endings, media and scenes to try every tool.'},
  {id:'sample-en',name:'Sample: The Evening Bell (English)',detail:'The same sample in English.'}
])

// A small, non-canon story that exercises the studio: speakers, a choice that rejoins, two endings,
// background/music IDs and a cue (records only, no files), and scenes.
const bellStory = {
  vi:{title:'Chuông chiều',bell:'Chuông chiều vọng qua mái vòm. Gió mang mùi mưa.',
    q1:'Tiếng gõ cửa vang lên ba lần.',eliora1:'Có ai ngoài đó không?',open:'Mở cửa',wait:'Chờ thêm một chút',
    stranger:'Ta đến để trả lại chiếc chìa khóa.',eliora2:'Chiếc chìa khóa đã mất từ mùa đông năm ấy…',
    silence:'Tiếng gõ dừng lại. Chỉ còn tiếng mưa.',eliora3:'Có lẽ chỉ là gió.',
    join:'Ngọn nến lay động. Một quyết định đang chờ.',q2:'Giữ chiếc chìa khóa?',keep:'Giữ lại',give:'Trao cho Cassian',
    cassian:'Vậy thì cánh cửa sẽ mãi mở với em.',endKeep:'Eliora khóa cửa và ngồi đợi bình minh.',endGive:'Cassian bước vào cơn mưa, mang theo chiếc chìa khóa.',
    s1:'Mở đầu',s2:'Người lạ',s3:'Quyết định'},
  en:{title:'The Evening Bell',bell:'The evening bell rolls across the dome. The wind smells of rain.',
    q1:'Someone knocks three times.',eliora1:'Is anyone there?',open:'Open the door',wait:'Wait a little longer',
    stranger:'I came to return the key.',eliora2:'That key was lost the winter it all began…',
    silence:'The knocking stops. Only the rain remains.',eliora3:'Perhaps it was only the wind.',
    join:'The candle flickers. A decision is waiting.',q2:'Keep the key?',keep:'Keep it',give:'Give it to Cassian',
    cassian:'Then the door will always be open to you.',endKeep:'Eliora locks the door and waits for dawn.',endGive:'Cassian walks into the rain, carrying the key.',
    s1:'Opening',s2:'The stranger',s3:'The decision'}
}
function sampleStory(lang,line) {
  const t = bellStory[lang]
  const media = (node,extra) => ({...node,...extra})
  return {entry:'s1.bell',assets:{'bg.nave':{},'bgm.evening':{}},nodes:{
    's1.bell':media(line('NAR',t.bell,'s1.knock'),{background:'bg.nave',bgm:'bgm.evening'}),
    's1.knock':media(line('NAR',t.q1,'s1.ask'),{cues:[{id:'knock',atMs:400,assetId:'sfx.knock'}]}),
    's1.ask':line('Eliora',t.eliora1,'s1.q'),
    's1.q':{kind:'choice',options:[{id:'open',label:t.open,next:'s2.stranger'},{id:'wait',label:t.wait,next:'s2.silence'}]},
    's2.stranger':media(line('Cassian',t.stranger,'s2.memory'),{actor:'actor.cassian'}),
    's2.memory':line('Eliora',t.eliora2,'s3.join'),
    's2.silence':line('NAR',t.silence,'s2.wind'),
    's2.wind':line('Eliora',t.eliora3,'s3.join'),
    's3.join':line('NAR',t.join,'s3.q'),
    's3.q':{kind:'choice',options:[{id:'keep',label:t.keep,next:'s3.keep'},{id:'give',label:t.give,next:'s3.cassian'}]},
    's3.keep':line('NAR',t.endKeep,'end.keep'),
    's3.cassian':line('Cassian',t.cassian,'s3.give'),
    's3.give':line('NAR',t.endGive,'end.give'),
    'end.keep':{kind:'end'},'end.give':{kind:'end'}
  }}
}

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
    'sample-vi':sampleStory('vi',line),'sample-en':sampleStory('en',line),
    psychological:{entry:'room',nodes:{
      room:line('NAR','The chair across from her is still empty.','question'),
      question:line('An','What if I remember it wrong?','end'),end
    }}
  }
  const next=makeProject({schema:1,seed:0,assets:{},...graphs[id]},title.trim().slice(0,96)||templates.find(row=>row.id===id).name)
  next.notes[next.graph.entry]='Non-canon starter template.'
  if(id==='sample-vi'||id==='sample-en') {
    const t=bellStory[id==='sample-vi'?'vi':'en'], ids=Object.keys(next.graph.nodes)
    next.studio.scenes=[['s1',t.s1],['s2',t.s2],['s3',t.s3]].map(([prefix,name],i)=>({id:'scene-'+prefix,name,status:i?'draft':'revised',
      nodes:ids.filter(nodeId=>nodeId.startsWith(prefix+'.')||(prefix==='s3'&&nodeId.startsWith('end.')))}))
    next.notes['s2.memory']=id==='sample-vi'?'Thì thầm, nghẹn lại ở cuối câu.':'Whispered, catching at the end.'
  }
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
