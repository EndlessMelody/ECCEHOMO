import {el,button,download} from '../ui.mjs'
import {parseUnique} from '../domain/project.mjs'
import {SDKError,apiVersion,checkedJSON,fingerprint,validateManifest} from '../sdk/index.mjs'

const jobLabels={queued:'Queued',running:'Running',succeeded:'Completed',failed:'Error',cancelled:'Cancelled','timed-out':'Timed out'}
const moduleLabels={idle:'Inactive',activating:'Activating',active:'Active',failed:'Activation failed',disabled:'Disabled'}
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:1})
const clock=new Intl.DateTimeFormat('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit'})
const duration=value=>Number.isFinite(value)?number.format(value)+' ms':'—'
const clockTime=value=>Number.isFinite(value)?clock.format(value):'—'
const liveJob=job=>job.status==='queued'||job.status==='running'
const appendLabel=(label,value)=>[el('dt',{text:label}),el('dd',{text:value})]

export function checkPlayground(kind,text) {
  if(typeof text!=='string'||!text.trim()||text.length>65_536)throw new SDKError('BAD_PAYLOAD','Enter JSON between 1 and 65,536 characters.')
  const parsed=checkedJSON(parseUnique(text))
  let value=parsed
  if(kind==='manifest')value=validateManifest(parsed)
  else if(kind==='request') {
    if (!parsed || Array.isArray(parsed) || typeof parsed!=='object' ||
        Object.keys(parsed).length!==3 || !Object.hasOwn(parsed,'payload') ||
        parsed.v!==apiVersion || typeof parsed.id!=='string' || !parsed.id.trim() || parsed.id.length>128) {
      throw new SDKError('BAD_PAYLOAD','A request must have v = 1, a valid ID, and a JSON payload.')
    }
  } else if(kind!=='json')throw new SDKError('BAD_PAYLOAD','Choose an SDK check type.')
  return {value,fingerprint:fingerprint(value)}
}

export function diagnosticReport({modules,rows,info,safeMode,developmentMode}) {
  const version=info?.contentVersion??info?.version
  const revision=info?.persistedRevision??info?.revision
  return {
    schema:1,sdkApiVersion:apiVersion,safeMode:Boolean(safeMode),developmentMode:Boolean(developmentMode),
    contentVersion:Number.isSafeInteger(version)?version:null,
    persistedRevision:Number.isSafeInteger(revision)?revision:null,
    modules:modules.map(module=>({
      id:module.id,version:module.version,state:module.state,approved:module.approved,
      activationMs:module.timing,errorCode:module.error?.code??null
    })),
    jobs:rows.map(job=>({id:job.id,owner:job.owner,status:job.status,progress:job.progress,elapsedMs:job.elapsedMs}))
  }
}

function subheading(text) {return el('h2',{text})}
function table(headings,body,label,modifier='') {
  const table=el('table',{class:'ren-dev-table '+modifier,'aria-label':label},
    el('thead',{},el('tr',{},...headings.map(text=>el('th',{scope:'col',text})))),
    el('tbody',{},...body))
  return el('div',{class:'ren-table-scroll'},table)
}
function emptyRow(text,columns) {
  return el('tr',{},el('td',{colspan:columns,class:'muted',text}))
}
function paragraph(text,props={}) {return el('p',{text,...props})}

export function mountDeveloper(container,{host,jobs,documentInfo,safeMode=false,openExtensions,coreCommands=()=>[]}) {
  let alive=true,developmentMode=false,previousSignature
  const numbers=el('dl',{class:'ren-dev-metrics'})
  const moduleTable=el('div')
  const commandSearch=el('input',{type:'search','aria-label':'Filter commands and events',placeholder:'Search by command ID or event…'})
  const inspection=el('div',{class:'ren-dev-grid'})
  const timeline=[]
  const lastStates=new Map()
  let lastVersion
  commandSearch.addEventListener('input',()=>{previousSignature=undefined;update()})
  const inspectors=el('section',{class:'ren-panel',hidden:true},subheading('Commands, events, and performance'),
    paragraph('The session log records only command IDs, revisions, and states.'),
    commandSearch,inspection)
  const jobTable=el('div')
  const cancelActions=el('div',{class:'button-row'})
  const feedback=el('p',{class:'ren-feedback',role:'status',hidden:true})
  const devToggle=el('input',{type:'checkbox','aria-label':'Developer mode'})
  const sample=el('select',{'aria-label':'SDK sample data'})
  const mode=el('select',{'aria-label':'SDK check type'},
    el('option',{value:'manifest',text:'Extension manifest'}),
    el('option',{value:'request',text:'Worker v1 request'}),
    el('option',{value:'json',text:'JSON value'}))
  const source=el('textarea',{rows:13,spellcheck:'false','aria-label':'SDK playground JSON input'})
  const outcome=el('p',{class:'ren-feedback',role:'status'})
  const formatted=el('pre',{class:'ren-manifest',hidden:true})
  const playground=el('section',{class:'ren-panel ren-sdk-playground',hidden:true},
    subheading('SDK playground'),
    paragraph('Validate data with the public @scriptorium/extension-sdk v'+apiVersion+'. Input is parsed as JSON only.',{class:'muted'}),
    el('div',{class:'button-row'},
      el('label',{},'Check type ',mode),el('label',{},'Reference sample ',sample),
      button('Load sample',loadSample)),
    el('label',{class:'fields'},el('span',{text:'JSON input'}),source),
    el('div',{class:'button-row'},
      button('Validate data',validate,{class:'primary'}),
      button('Clear input',()=>{source.value='';outcome.textContent='';formatted.hidden=true;source.focus()})),
    outcome,formatted)

  const page=el('section',{class:'ren-page ren-developer'},
    el('header',{class:'ren-page-head'},
      el('div',{},el('h1',{text:'Developer tools',tabindex:'-1'}),
        paragraph('Job progress, extension status, and the local SDK.',{class:'muted'})),
      el('div',{class:'button-row'},button('Extension catalog',()=>openExtensions()),button('Download diagnostics report',exportReport))),
    safeMode?paragraph('Safe Mode is active. Enable developer mode to validate local data in the SDK playground.',{class:'warning',role:'status'}):null,
    feedback,
    el('div',{class:'ren-dev-grid'},
      el('section',{class:'ren-panel'},subheading('Session'),numbers,
        el('label',{class:'module-switch'},devToggle,el('span',{text:'Developer mode'})),
        paragraph('Developer mode opens the data playground. The reviewed catalog still controls extension code and permissions.',{class:'muted'})),
      el('section',{class:'ren-panel'},subheading('Extension status'),moduleTable)),
    el('section',{class:'ren-panel'},subheading('Background jobs'),cancelActions,jobTable),
    inspectors,playground)
  container.replaceChildren(page)

  function report(text,problem=false) {
    feedback.hidden=false
    feedback.textContent=text
    feedback.classList.toggle('warning',problem)
  }
  function exportReport() {
    const snapshot=diagnosticReport({modules:host.modules(),rows:jobs.list(),info:documentInfo(),safeMode,developmentMode})
    download('scriptorium-chan-doan.json',JSON.stringify(snapshot,null,2)+'\n')
    report('Extension and job status report ready.')
  }
  function sampleChoices() {
    const choice=mode.value
    const sources=choice==='manifest'?host.modules().map(module=>[module.id,module.name,module.manifest]):
      choice==='request'?[['request','Worker v1 request',{v:1,id:'fixture:1',payload:{seed:42119}}]]:
      [['json','JSON value',{schema:1,notes:['This is sample data.']}]]
    return sources
  }
  function fillSampleList() {
    sample.replaceChildren(...sampleChoices().map(([value,text])=>el('option',{value,text})))
  }
  function loadSample() {
    const found=sampleChoices().find(([id])=>id===sample.value)
    if(!found)return
    source.value=JSON.stringify(found[2],null,2)
    outcome.textContent=''
    formatted.hidden=true
  }
  function validate() {
    try {
      const result=checkPlayground(mode.value,source.value)
      outcome.textContent='Valid · '+result.fingerprint
      outcome.classList.remove('warning')
      formatted.textContent=JSON.stringify(result.value,null,2)
      formatted.hidden=false
    } catch(error) {
      outcome.textContent=(error.code??'JSON')+' · '+error.message
      outcome.classList.add('warning')
      formatted.hidden=true
    }
  }
  mode.addEventListener('change',()=>{
    fillSampleList()
    outcome.textContent=''
    formatted.hidden=true
  })
  source.addEventListener('input',()=>{outcome.textContent='';formatted.hidden=true})
  devToggle.addEventListener('change',()=>{
    developmentMode=devToggle.checked
    playground.hidden=!developmentMode
    inspectors.hidden=!developmentMode
    previousSignature=undefined
    update()
    if(developmentMode && !source.value)loadSample()
  })
  fillSampleList()

  function update() {
    if (!alive) return
    const modules=host.modules()
    const rows=jobs.list()
    const info=documentInfo()??{}
    const version=info.contentVersion??info.version
    const revision=info.persistedRevision??info.revision
    const queued=rows.filter(row=>row.status==='queued').length
    const running=rows.filter(row=>row.status==='running').length
    const activeOwners=[...new Set(rows.filter(liveJob).map(row=>row.owner))]
    const subset=rows.slice(-30).reverse()
    const signature=JSON.stringify([safeMode,version,revision,queued,running,modules,subset])
    if(signature===previousSignature)return
    previousSignature=signature
    const focusOwner=document.activeElement?.dataset.jobOwner
    if(developmentMode){
      const add=(type,code)=>{timeline.push({time:Date.now(),type,code});if(timeline.length>120)timeline.shift()}
      if(version!==lastVersion) {if(lastVersion!==undefined)add('document.changed','v'+version);lastVersion=version}
      for(const module of modules)if(lastStates.get(module.id)!==module.state){
        lastStates.set(module.id,module.state)
        add('activation',module.id+' · '+(moduleLabels[module.state]??module.state))
      }
      const query=commandSearch.value.trim().toLocaleLowerCase('en')
      const match=(...values)=>!query||values.join(' ').toLocaleLowerCase('en').includes(query)
      const commands=[...coreCommands(),...host.commands()].filter(command=>match(command.id,command.title)).slice(0,100)
      const events=timeline.filter(event=>match(event.type,event.code)).slice(-35).reverse()
      const navigation=performance.getEntriesByType('navigation')[0]
      inspection.replaceChildren(
        el('div',{},subheading('Commands'),table(['Command ID','Available'],commands.length?
          commands.map(command=>el('tr',{},el('td',{text:command.id}),el('td',{text:command.enabled?'Yes':'No'}))):
          [emptyRow('No matching commands.',2)],'Commands')),
        el('div',{},subheading('Event and activation timeline'),table(['Time','Event','Details'],events.length?
          events.map(event=>el('tr',{},el('td',{text:clockTime(event.time)}),el('td',{text:event.type}),el('td',{text:event.code}))):
          [emptyRow('No events observed in this session yet.',3)],'Event log'),
          paragraph('Page load time: '+duration(navigation?.duration)+'.', {class:'muted'})))
    }
    numbers.replaceChildren(...appendLabel('Extension API','v'+apiVersion),
      ...appendLabel('Content revision',Number.isSafeInteger(version)?String(version):'—'),
      ...appendLabel('Local save',Number.isSafeInteger(revision)?String(revision):'—'),
      ...appendLabel('Queued / running',queued+' / '+running))
    moduleTable.replaceChildren(table(['Extensions','Status','Activate'],
      modules.length?modules.map(module=>el('tr',{},
        el('th',{scope:'row'},el('span',{text:module.name}),el('small',{text:module.id})),
        el('td',{},el('span',{class:'ren-status','data-state':module.state,text:moduleLabels[module.state]??module.state}),
          module.error?el('small',{class:'warning',text:module.error.code+' · '+module.error.message}):null),
        el('td',{text:duration(module.timing)}))):[emptyRow('The catalog has no extensions yet.',3)],'Extension status'))
    jobTable.replaceChildren(table(['Job','Status','Progress','Started','Duration'],
      subset.length?subset.map(row=>el('tr',{},
        el('th',{scope:'row'},el('span',{text:row.id}),el('small',{text:row.owner})),
        el('td',{},el('span',{class:'ren-status','data-state':row.status,text:jobLabels[row.status]??row.status}),
          row.error?el('small',{class:'warning',text:row.error}):null),
        el('td',{},el('progress',{max:1,value:row.progress,'aria-label':'Progress '+row.id}),
          el('small',{text:Math.round(row.progress*100)+'%'})),
        el('td',{text:clockTime(row.startedAt)}),el('td',{text:duration(row.elapsedMs)}))):[emptyRow('No background jobs in this session yet.',5)],'Background jobs','ren-jobs-table'))
    cancelActions.replaceChildren(...activeOwners.map(owner=>button('Cancel jobs for '+(modules.find(module=>module.id===owner)?.name??owner),()=>{
      const count=jobs.cancelOwner(owner)
      report(count?'Cancelled '+count+' jobs.':'The job has ended.')
      update()
    },{'data-job-owner':owner})))
    if(focusOwner) [...cancelActions.children].find(node=>node.dataset.jobOwner===focusOwner)?.focus({preventScroll:true})
  }
  const subscription=host.subscribe(update)
  const timer=setInterval(update,500)
  update()
  return ()=>{alive=false;subscription.dispose();clearInterval(timer)}
}

