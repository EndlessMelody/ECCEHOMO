import {el,button,kinds,shortText,download,safeName} from './ui.mjs'
import {autoLayout,has,importProject,links,makeProject,newNode,parseUnique,renameNode,runtimeText,sanitizeStudio} from './domain/project.mjs'
import {applyFix} from './code/language.mjs'
import {mountWritingTools,commentSection,renderManuscript,buildSnippet} from './studio/writing-ui.mjs'
import {snippets as snippetList} from './studio/writing.mjs'
import {mountStoryTools} from './studio/story-ui.mjs'
import {mountQa} from './studio/qa-ui.mjs'
import {mountProduction} from './studio/production-ui.mjs'
import {quickPick,startTour} from './studio/ide.mjs'
import {outgoing} from './studio/story.mjs'
import {themes,applyTheme} from './renaissance/appearance.mjs'
import {speakerColor} from './graph/canvas.mjs'
import {validate} from './domain/validate.mjs'
import {createDraft} from './domain/draft.mjs'
import {mountCanvas} from './graph/canvas.mjs'
import {writingFields,incomingLinks,assetUses} from './writing/fields.mjs'
import {mountPreview,validTrail} from './preview/index.mjs'
import {renderFacts} from './preview/facts.mjs'
import {openLibrary} from './library/storage.mjs'
import {SDKError,fingerprint} from './sdk/index.mjs'
import {createHost} from './foundation/host.mjs'
import {createJobPool} from './foundation/jobs.mjs'
import {createWorkspace} from './foundation/workspace.mjs'
import {createWorkbench} from './foundation/workbench.mjs'
import {applyEdits,createCommands,createPreferences,searchSidecars} from './foundation/services.mjs'
import {catalog} from './extensions/catalog.mjs'
import {createDesk} from './renaissance/desk.mjs'
import {mountHub,fromTemplate} from './renaissance/hub.mjs'
import {restoreTheme,mountSettings,mountGallery} from './renaissance/appearance.mjs'

const by = id => document.getElementById(id)
const errorCount = () => result.issues.filter(issue=>issue.severity==='error').length
const scene = by('scene'), dialog = by('dialog'), outline = by('outline')
let project, result, selection = new Set(), selected, mode = 'graph', canvas
let previewStart, previewTrail, isolated = false, crumb, clipboard, camera
let library, current, revision = 0, busy = false, dirty = false, conflict = false, saveError = ''
let savePending
let timer, validationTimer, dirtySince, group, retainedDraft, outlineCache
let undo = [], redo = []
const OUTLINE_ROW=52
let outlineRows=[], outlineWindow, outlineFrame
let contentVersion=0, workspaceId, layoutTimer, workbench, paletteOrigin
const searchableNodes=new WeakMap()
let deskPage, pageCleanup, pageSequence=0, switching=false, splitDirection='none'
const commands=createCommands()
let localPreferences
try {localPreferences=window.localStorage}catch {localPreferences=null}
const preferences=createPreferences(localPreferences)
const workspaceLayout=createWorkspace({by,el,button,dialog:showDialog,note:notice,onReset:()=>workbench?.suspend(),
  onPreset:preset=>{
    switchMode(preset==='focus'?'script':'graph')
    if(preset==='compact')validateNow()
  }})
const jobs=createJobPool({changed:()=>workbench?.later()})
const safeMode=new URLSearchParams(location.search).get('safe')==='1'
const disabled=preferences.disabled()
const hostOptions={
  catalog:catalog.map(item=>({...item,enabled:!disabled.includes(item.manifest.id)})),jobs,safeMode,
  changed:()=>workbench?.later(),
  tokens:{surface:'#211a2b',text:'#f6eef4',muted:'#bcadc8',accent:'#e3a8bf',entry:'#ead0a1',focus:'#eab2d0'},
  settings:{
    get:(owner,key)=>preferences.get(project.studioId+'.'+owner,key)??preferences.get(owner,key),
    set:(owner,key,value)=>{
      preferences.set(project.studioId+'.'+owner,key,value)
      advanceContent()
    }
  },
  documents:{
    snapshot:()=>({projectId:project.studioId,documentId:project.studioId+':graph',contentVersion,persistedRevision:revision,
      graph:project.graph,
      sidecars:{notes:project.notes,editorial:project.editorial,checkpoints:project.checkpoints,facts:project.facts??[],
        extensions:project.extensions??{}},settings:project.extensionSettings??{}}),
    selection:()=>selected??null,
    focus:({node,field})=>locate(node,field),
    apply:proposal=>{
      const next=applyEdits(project.graph,proposal.edits)
      return edit(draft=>{draft.graph=next})
    }
  }
}
let host
try {host=createHost(hostOptions)}
catch(error) {
  host=createHost({...hostOptions,catalog:[],safeMode:true})
  queueMicrotask(()=>notice('Could not load the extension catalog. You can continue editing. '+error.message))
}
workbench=createWorkbench({by,el,button,dialog:showDialog,note:notice,workspace:workspaceLayout,host,jobs,preferences,locate,
  project:()=>({graph:project.graph,version:contentVersion})})
document.documentElement.classList.toggle('low-effects',preferences.lowEffects())
restoreTheme()

const activities=[
  {id:'hub',kind:'hub',label:'Project Hub',icon:'⌂'},
  {id:'graph',kind:'graph',label:'Project graph',icon:'◇'},
  {id:'script',kind:'script',label:'Writing',icon:'≡'},
  {id:'editorial',kind:'editorial',label:'Characters',icon:'♙'},
  {id:'tools',kind:'tools',label:'Writing tools',icon:'✎'},
  {id:'story',kind:'story',label:'Story structure',icon:'⑂'},
  {id:'qa',kind:'qa',label:'Playtest & QA',icon:'✓'},
  {id:'production',kind:'production',label:'Production',icon:'▦'},
  {id:'extensions',kind:'extensions',label:'Extension Manager',icon:'⊞'},
  {id:'developer',kind:'developer',label:'Developer tools',icon:'>_'},
  {id:'settings',kind:'settings',label:'Appearance',icon:'⚙'}
]
const desk=createDesk({by,el,button,activities,select:selectDesk,split:setSplit,reset:()=>workspaceLayout.configure(),notify:notice})
const pageKinds=new Set(['hub','extensions','developer','settings','gallery','docs','tools','story','qa','production'])

function setSplit(direction,ratio=50) {
  splitDirection=direction
  const pair=by('editor-desk')
  pair.dataset.split=direction
  pair.style.setProperty('--split-ratio',(Number.isFinite(ratio)?ratio:50)+'%')
  by('desk-splitter').hidden=direction==='none'
  renderSplit()
}
let splitContent='fields'
function renderSplit() {
  const pane=by('split-scene')
  if(splitDirection==='none'){pane.hidden=true;if(jsonHost&&pane.contains(jsonHost))jsonHost.remove();return}
  pane.hidden=false
  // JSON beside the graph: moving the cursor selects the node on the canvas, selecting on the canvas scrolls the JSON.
  const toggle=mode!=='json'?el('div',{class:'button-row split-toggle'},
    button('Fields',()=>{splitContent='fields';renderSplit()},{'aria-pressed':String(splitContent==='fields')}),
    button('JSON',()=>{splitContent='json';renderSplit()},{'aria-pressed':String(splitContent==='json')})):null
  if(splitContent==='json'&&mode!=='json'){
    if(!jsonHost||!pane.contains(jsonHost)){
      pane.replaceChildren(el('div',{class:'panel-head'},el('h2',{text:'JSON'}),toggle,button('Close secondary editor',()=>desk.setSplit('none'))))
      mountJsonInto(pane)
    } else {jsonEditor?.sync(project.graph);if(selected!==undefined)jsonEditor?.reveal(selected)}
    return
  }
  if(jsonHost&&pane.contains(jsonHost))jsonHost.remove()
  const node=selected!==undefined&&has(project?.graph?.nodes??{},selected)?project.graph.nodes[selected]:null
  const header=el('div',{class:'panel-head'},el('h2',{text:mode==='script'?'Reading pane':'Split editor'}),toggle,
    button('Close secondary editor',()=>desk.setSplit('none')))
  pane.replaceChildren(header)
  if(!node){pane.append(paragraphs('Select a node to view its content.'));return}
  const body=el('section',{class:'ren-split-body'},el('p',{class:'muted',text:selected+' · '+kinds[node.kind]}))
  if(mode==='script')body.append(el('p',{class:'ren-reading','data-live-reading':'',text:shortText(node)}))
  else body.append(writingFields({graph:project.graph,id:selected,update,live}))
  pane.append(body)
}
function descriptor(kind,node) {
  const label=activities.find(row=>row.kind===kind)?.label??viewNames[kind]??({gallery:'Component gallery',docs:'User guide'})[kind]??kind
  return {kind,id:node===undefined?kind:kind+':'+node,label:node===undefined?label:node,node}
}
function openDesk(kind) {
  desk.visit(descriptor(kind))
}
function recordDesk(kind,node,preview=false) {
  desk.visit({...descriptor(kind,node),preview},{activate:false})
}
function showEditor() {
  if(!deskPage)return
  deskPage=undefined
  pageSequence++
  pageCleanup?.()
  pageCleanup=undefined
  by('desk-page').replaceChildren()
  by('desk-page').hidden=true
  by('editor-desk').hidden=false
  delete by('workspace').dataset.renaissancePage
}
function selectDesk(tab) {
  if(pageKinds.has(tab.kind)){void showDeskPage(tab.kind);return}
  showEditor()
  if(tab.node!==undefined&&has(project.graph.nodes,tab.node)){
    selected=tab.node
    selection=new Set([selected])
  }
  if(tab.kind==='preview'&&mode!=='preview'){previewStart=project.graph.entry;previewTrail=undefined}
  if(Object.hasOwn(viewNames,tab.kind))mode=tab.kind
  draw()
}

async function showDeskPage(kind) {
  const sequence=++pageSequence
  pageCleanup?.()
  pageCleanup=undefined
  deskPage=kind
  const pane=by('desk-page')
  by('editor-desk').hidden=true
  pane.hidden=false
  pane.scrollTop=0
  by('workspace').dataset.renaissancePage=kind
  pane.replaceChildren(paragraphs('Opening…'))
  if(kind==='hub'){
    pageCleanup=mountHub(pane,{project:()=>project,
      status:()=>({nodes:Object.keys(project.graph.nodes).length,errors:errorCount(),revision:by('save-state').textContent}),
      recent:()=>library?.listProjects()??[],open:id=>id?switchProject(id):switchMode('graph'),
      create:(id,title)=>switchProject(null,fromTemplate(id,title)),importFile:()=>by('file').click(),
      recover:showRecovery,settings:showRecovery,extensions:()=>openDesk('extensions'),docs:()=>openDesk('docs')})
  } else if(kind==='tools') pageCleanup=mountWritingTools(pane,studioCtx)
  else if(kind==='story') mountStoryTools(pane,studioCtx)
  else if(kind==='qa') mountQa(pane,studioCtx)
  else if(kind==='production') mountProduction(pane,studioCtx)
  else if(kind==='settings') mountSettings(pane,{preset:workspaceLayout.configure,reset:()=>desk.reset(),gallery:()=>openDesk('gallery')})
  else if(kind==='gallery') mountGallery(pane,{dialog:showDialog,notify:notice})
  else if(kind==='docs') {
    pane.replaceChildren(el('section',{class:'ren-page'},el('header',{class:'ren-page-head'},el('h1',{text:'User guide'})),
      el('section',{class:'ren-panel'},el('h2',{text:'New here?'}),paragraphs('A one-minute tour of the outline, views, graph, inspector and studio pages.'),button('Take the tour',runTour,{class:'primary'})),
      el('section',{class:'ren-panel'},el('h2',{text:'Writing and playtesting'}),
        paragraphs('Select a node in the Outline. Use Writing to edit dialogue or connect nodes in the Graph. Playtest each route before exporting.')),
      el('section',{class:'ren-panel'},el('h2',{text:'Keyboard and workspace'}),
        paragraphs('Press Ctrl or Cmd + K to open the command palette. Use Tab and the arrow keys to navigate tabs. Open the tab menu to split the editor or pin a tab.')),
      el('section',{class:'ren-panel'},el('h2',{text:'Projects and recovery'}),
        paragraphs('Save keeps the current draft on this device. Select the project name to recover an earlier revision or resolve a conflict. Reopen saved projects from the Project Hub.'))))
  } else {
    try {
      const module=kind==='extensions'?await import('./renaissance/extensions.mjs'):await import('./renaissance/developer.mjs')
      if(sequence!==pageSequence)return
      if(kind==='extensions')pageCleanup=module.mountExtensions(pane,{host,preferences,safeMode,
        openView:id=>{switchMode('graph');return workbench.open(id)},notice,openDeveloper:()=>openDesk('developer'),jobs})
      else pageCleanup=module.mountDeveloper(pane,{host,jobs,safeMode,coreCommands:()=>commands.list(),openExtensions:()=>openDesk('extensions'),
        documentInfo:()=>({projectId:project.studioId,documentId:project.studioId+':graph',version:contentVersion,contentVersion,
          persistedRevision:revision,revision,nodes:Object.keys(project.graph.nodes).length,dirty,conflict,savedAt:current?.savedAt??null,selected:selected??null})})
    } catch(error) {
      if(sequence===pageSequence)pane.replaceChildren(el('section',{class:'ren-page'},el('h1',{text:'Could not open page'}),paragraphs(error.message),button('Back to graph',()=>switchMode('graph'))))
    }
  }
}

async function switchProject(id,template) {
  if(switching||busy){notice('The project is saving. Try again when it finishes.');return}
  if(!library||conflict){notice('Resolve the current save before switching projects.');showRecovery();return}
  switching=true
  const workspace=by('workspace')
  workspace.inert=true
  by('top').inert=true
  try {
    if(dirty)await save(true)
    if(dirty||conflict||saveError)throw new Error('The current draft could not be saved.')
    const saved=id?await library.readProject(id):null
    if(id&&!saved)throw new Error('Saved project not found. The current project was kept.')
    const next=identify(saved?importProject(JSON.stringify(saved.project),saved.project.title):template,true)
    const checked=saved?{id,savedAt:saved.savedAt,revision:saved.revision}:null
    const record=await library.activate(revision,next,checked)
    current=record
    revision=record.revision
    dirty=false
    replace(next,false)
    switchMode('graph')
    notice('Opened '+next.title+'.')
  } catch(error) {
    if(error.name==='ConflictError'){conflict=true;updateHeader()}
    notice('Could not switch projects. '+error.message)
  } finally {
    switching=false
    workspace.inert=false
    by('top').inert=false
  }
}

function identify(next,create=false) {
  // Projects saved before studio data existed (or restored from storage) get sanitized defaults.
  if(!next.studio||next.studio.fit===undefined)next={...next,studio:sanitizeStudio(next.studio)}
  if(typeof next.studioId==='string'&&/^[a-zA-Z0-9:_-]{1,100}$/.test(next.studioId))return next
  const id=create?crypto.randomUUID():next.demo?'sample-v1':'legacy-'+fingerprint({title:next.title,seed:next.graph.seed??null})
  return {...next,studioId:id}
}
function advanceContent() {
  contentVersion++
  host.documentChanged()
}
function bindWorkspace() {
  if(workspaceId===project.studioId)return
  workspaceId=project.studioId
  desk.restore(workspaceId,{activate:false})
  const layout=workspaceLayout.restore(workspaceId)
  workbench.suspend()
  if(layout.viewId&&host.views().some(view=>view.id===layout.viewId&&view.enabled))void workbench.open(layout.viewId)
  else if(layout.viewId&&!safeMode)workbench.close(false)
}
function saveGeometry() {
  const {studioId,layout,viewport}=project
  clearTimeout(layoutTimer)
  layoutTimer=setTimeout(()=>preferences.setGeometry(studioId,{layout,viewport}),180)
}
function restoreGeometry(next) {
  const data=preferences.geometry(next.studioId)
  if(!data || !data.layout || !data.viewport)return next
  const {x,y,zoom}=data.viewport
  if(![x,y,zoom].every(Number.isFinite)||zoom<.01||zoom>2)return next
  const positions=Object.entries(data.layout).filter(([id,p])=>has(next.graph.nodes,id)&&Number.isFinite(p?.x)&&Number.isFinite(p?.y))
  return {...next,viewport:{x,y,zoom},layout:{...next.layout,...Object.fromEntries(positions)}}
}
const viewNames = {graph:'Graph',script:'Script',manuscript:'Manuscript',json:'JSON',preview:'Playtest',editorial:'Editorial',assets:'Assets'}
const demoNote = 'At q0, route A leaves the key on the altar and route B keeps it. The current line works on both routes. A line saying the key is still in hand would contradict route A.'

function notice(text) {
  by('notice').hidden=!text
  by('notice').textContent=text
}
function showDialog(title,...children) {
  dialog.replaceChildren(el('div',{class:'dialog-head'},el('h2',{text:title,id:'dialog-title'}),button('×',()=>dialog.close(),{'aria-label':'Close'})),...children.filter(child=>child!=null))
  if (!dialog.open) dialog.showModal()
}
const paragraphs = text => el('p',{text})
function confirmAction(title,text,label,action) {
  showDialog(title,paragraphs(text),el('div',{class:'button-row dialog-actions'},button('Cancel',()=>dialog.close()),
    button(label,()=>{dialog.close();action()},{class:'primary'})))
}
function filename(suffix) {return safeName(project.title)+suffix+'.json'}
function exportProject() {download(filename('.scriptorium'),JSON.stringify(project,null,2)+'\n')}
function readOnly(file,reason,text) {
  const path=()=>download(file,text)
  retainedDraft={name:file,text}
  updateHeader()
  showDialog('Open read-only',paragraphs(reason),el('pre',{class:'file-preview',text:text.slice(0,12000)}),
    button('Download original file',path))
}
function describeChanges() {
  if (!project.original) return 'New graph · '+Object.keys(project.graph.nodes).length+' nodes.'
  try {
    const prior=parseUnique(project.original)
    const current=project.graph
    const removed=Object.keys(prior.nodes).filter(id=>!has(current.nodes,id))
    const added=Object.keys(current.nodes).filter(id=>!has(prior.nodes,id))
    const updated=Object.keys(current.nodes).filter(id=>has(prior.nodes,id)&&JSON.stringify(prior.nodes[id])!==JSON.stringify(current.nodes[id]))
    const rows=[[added,'Added'],[updated,'Edited'],[removed,'Removed']].filter(([ids])=>ids.length)
      .map(([ids,label])=>label+' '+ids.length+' nodes ('+ids.slice(0,4).join(', ')+(ids.length>4?', …':'')+')')
    if (prior.entry!==current.entry) rows.push('Changed the start node to '+(current.entry||'unset'))
    if (prior.seed!==current.seed) rows.push('Changed the seed')
    if (JSON.stringify(prior.assets)!==JSON.stringify(current.assets)) rows.push('Changed the asset list')
    return rows.length?rows.join(' · '):'No graph content changed.'
  } catch {return 'Could not read the original file for comparison.'}
}
function showExport() {
  result=validate(project.graph)
  renderDiagnostics()
  const errors=errorCount()
  const assetCount=Object.keys(project.graph.assets).length
  const nodeCount=Object.keys(project.graph.nodes).length
  const notes=Object.keys(project.notes).length
  const retained=project.original
  const bytes=runtimeText(project)
  const unchanged=retained===bytes
  showDialog('Export draft',
    paragraphs(nodeCount+' nodes · '+assetCount+' assets · '+ errors+' format or route errors.'),
    paragraphs(describeChanges()),
    paragraphs(unchanged?'The graph matches the imported file.':'Editing the graph can change its hash and make older saves incompatible.'),
    paragraphs('The runtime file contains the graph. The Scriptorium project keeps the layout, '+notes+' notes, '+project.editorial.length+' editorial records, '+project.checkpoints.length+' playtest checkpoints, and '+(project.facts?.length??0)+' simulation rules.'),
    errors?paragraphs('Fix the issues in Diagnostics before downloading the runtime graph.'):null,
    el('div',{class:'button-row dialog-actions'},
      retained?button('Original file',()=>download(filename('.original'),retained)):null,
      button('Download project',exportProject),
      button('Download runtime graph',()=>{download(filename('.graph'),bytes);notice('Runtime graph ready to download.');dialog.close()},{class:'primary',disabled:errors>0})))
}

function updateHeader() {
  const title=project.title
  by('project').textContent=title
  by('save-state').textContent=conflict?'● Save conflict':busy?'● Saving…':saveError?'● Save failed':!library?'● Storage unavailable':dirty?'● Unsaved changes':current?'● Saved · r'+revision:'● Draft'
  by('save-state').classList.toggle('problem',Boolean(conflict||saveError||!library))
  by('undo').disabled=undo.length===0
  by('redo').disabled=redo.length===0
  by('save').disabled=busy||conflict
}
function schedule() {
  clearTimeout(timer)
  if (!library || conflict || saveError) return
  timer=setTimeout(()=>void save(),Math.max(0,Math.min(700,2400-(Date.now()-dirtySince))))
}
function markDirty() {
  if (!dirty) dirtySince=Date.now()
  dirty=true
  updateHeader()
  schedule()
}
function save(retry=false) {
  if(savePending)return savePending
  savePending=saveNow(retry).finally(()=>{savePending=undefined})
  return savePending
}
async function saveNow(retry) {
  clearTimeout(timer)
  if (busy || conflict) return
  if (retry) saveError=''
  if (!library) {
    try {library=await openLibrary();current=await library.read();revision=current?.revision??0
      if (current) {conflict=true;updateHeader();showRecovery();return}
    } catch {notice('Could not open local storage. Download the project to keep your draft.');return}
  }
  busy=true
  const snapshot=project
  const savingVersion=contentVersion
  updateHeader()
  try {
    current=await library.save('active',revision,snapshot)
    revision=current.revision
    dirty=contentVersion!==savingVersion
    if (dirty) schedule()
  } catch(error) {
    if (error.name==='ConflictError') {
      conflict=true
      notice('Another tab saved a newer revision. Select the project name to download your draft or load the saved revision.')
    } else {
      saveError=error.name
      notice('Could not save the draft ('+error.name+'). Download the project or try saving again.')
    }
  } finally {busy=false;updateHeader()}
}
async function openNewDraft(next) {
  if(switching)return
  switching=true
  by('workspace').inert=true
  by('top').inert=true
  try {
    if(savePending)await savePending
    if(dirty&&library)await save(true)
    if(dirty||conflict) {
      notice('The current draft could not be saved. Save or download it before opening another project.')
      return
    }
    // User-imported portable files can be older copies of an existing project.
    replace({...next,studioId:crypto.randomUUID()})
  } finally {
    switching=false
    by('workspace').inert=false
    by('top').inert=false
  }
}
function showRecovery(focusField) {
  const prefs=el('div',{class:'fields'})
  const input=el('input',{value:project.title,maxlength:'100','aria-label':'Project name'})
  const seed=el('input',{type:'number',value:String(project.graph.seed??''),min:0,max:4294967295,step:1,'aria-label':'Seed'})
  const entry=el('select',{'aria-label':'Start node'},el('option',{value:'',text:'Unset'}),
    ...Object.keys(project.graph.nodes).map(id=>el('option',{value:id,text:id})))
  entry.value=has(project.graph.nodes,project.graph.entry)?project.graph.entry:''
  prefs.append(el('label',{},el('span',{text:'Project name'}),input),
    el('label',{},el('span',{text:'Seed'}),seed),
    el('label',{},el('span',{text:'Start node'}),entry))
  function apply() {
    if(!input.value.trim() || !seed.value || !seed.checkValidity()) {
      notice('Enter a project name and a seed from 0 to 4294967295.');seed.reportValidity();return
    }
    const values={title:input.value.trim(),seed:Number(seed.value),entry:entry.value}
    const commit=()=>{edit(p=>{p.title=values.title;p.graph.seed=values.seed;p.graph.entry=values.entry});dialog.close()}
    if(project.graph.entry!==values.entry)confirmAction('Change start node','The playtest will start at '+(values.entry||'an unset node')+'.','Save changes',commit)
    else commit()
  }
  const active=current?.savedAt ? new Date(current.savedAt).toLocaleString('en-US') : 'No saved revision'
  showDialog('Local project',prefs,paragraphs('Last save · '+active),
    el('div',{class:'button-row'},
      button('Apply',apply),
      button('Download project',exportProject),
      retainedDraft?button('Download read-only file',()=>download(retainedDraft.name,retainedDraft.text)):null),
    el('div',{class:'button-row'},
      button('Load saved revision',()=>confirmAction('Load saved revision','Unsaved changes in this tab will be replaced.','Load revision',async()=>{
        try {
          const record=await library.read()
          if (!record) {notice('No saved revision yet.');return}
          const next=importProject(JSON.stringify(record.project),'Saved revision')
          current=record;revision=record.revision;conflict=false;saveError='';dirty=false
          replace(next,false);notice('Loaded revision r'+revision+'.')
        } catch {notice('Could not read local storage.')}
      }),{disabled:!library||busy}),
      button('Restore previous revision',()=>confirmAction('Restore previous revision','Restore r'+current.previous.revision+' as the current draft. You can undo this change.','Restore',()=>{
        try {
          const previous=importProject(JSON.stringify(current.previous.project),'Previous revision')
          remember();project=identify(previous);bindWorkspace();resetSelection();changed()
        } catch(error) {readOnly('previous.json',error.message,JSON.stringify(current.previous.project,null,2))}
      }),{disabled:!current?.previous||conflict||busy})))
  if(focusField==='seed')seed.focus()
  if(focusField==='entry')entry.focus()
}
function remember(content=true) {undo.push({project,content});if(undo.length>80)undo.shift();redo=[]}
function edit(action,content=true) {
  if(switching)return false
  const cow=createDraft(project)
  try {action(cow.draft)} catch(error) {notice(error.message);return false}
  remember(content)
  project=cow.finish()
  group=null
  if(content)changed()
  else {saveGeometry();draw()}
  return true
}
function update(id,mutation) {edit(draft=>mutation(draft.graph.nodes[id]))}
function live(id,token,mutation,control) {
  if(switching)return
  const node=structuredClone(project.graph.nodes[id])
  const before = control.dataset.field.split('.').reduce((value,key)=>value?.[key],node)
  if (before===control.value) return
  mutation(node)
  if (mode==='script'||splitDirection!=='none') for (const twin of document.querySelectorAll('#scene [data-field], #inspector [data-field], #split-scene [data-field]')) {
    if (twin!==control && twin.dataset.field===control.dataset.field && 'value' in twin) {
      twin.value=control.value
      const counter=twin.parentElement.querySelector('.counter')
      if(counter)counter.textContent=control.value.length+' characters'
    }
  }
  const reader=by('split-scene').querySelector('[data-live-reading]')
  if(reader)reader.textContent=shortText(node)
  if(group!==token) {remember();group=token}
  project={...project,graph:{...project.graph,nodes:{...project.graph.nodes,[id]:node}}}
  canvas?.updateNode(id,project.graph.nodes)
  if(mode==='json')jsonEditor?.syncNode(id,project.graph)
  advanceContent();markDirty()
  clearTimeout(validationTimer)
  validationTimer=setTimeout(()=>{
    result=validate(project.graph)
    renderOutline()
    renderDiagnostics()
    canvas?.setErrors(graphErrors())
  },260)
}
function changed() {
  clearTimeout(validationTimer)
  resetSelection(false)
  advanceContent();result=validate(project.graph);markDirty();draw()
}
function resetSelection(force=true) {
  if (force || !has(project.graph.nodes,selected)) selected=has(project.graph.nodes,project.graph.entry)?project.graph.entry:Object.keys(project.graph.nodes)[0]
  selection=new Set(force?(selected===undefined?[]:[selected]):[...selection].filter(id=>has(project.graph.nodes,id)))
  if (selected!==undefined && !selection.size) selection.add(selected)
}
function moveHistory(direction) {
  if(switching)return
  const from=direction===-1?undo:redo, to=direction===-1?redo:undo
  if (!from.length) return
  const previous=from.pop()
  to.push({project,content:previous.content});project=previous.project;group=null;camera=undefined
  bindWorkspace()
  if(previous.content)changed()
  else {saveGeometry();draw()}
}
function replace(next,asEdit=true) {
  if (asEdit) remember()
  else {undo=[];redo=[]}
  project=identify(next,asEdit);mode='graph';group=null;isolated=false;crumb=undefined;camera=undefined
  if(!asEdit)project=restoreGeometry(project)
  bindWorkspace();resetSelection()
  showEditor()
  if(asEdit||switching)recordDesk('graph')
  if(asEdit) changed()
  else {advanceContent();result=validate(project.graph);draw()}
}
function choose(id,multi=false,center=false) {
  if (!has(project.graph.nodes,id)) return
  const outlineFocused=document.activeElement?.dataset.outline===id
  const canvasFocused=document.activeElement?.classList.contains('node-pick')
  selected=id
  if (multi && selection.has(id)) {selection.delete(id);selected=selection.values().next().value}
  else if (multi) selection.add(id)
  else selection=new Set([id])
  if(!deskPage&&mode==='script')recordDesk('script',id,true)
  else if(!deskPage&&mode==='graph'&&!multi)desk.visit({...descriptor('graph'),node:id},{activate:false})
  drawSelection(center?id:undefined)
  window.dispatchEvent(new CustomEvent('scriptorium:selection',{detail:id}))
  if(splitContent==='json'&&splitDirection!=='none'&&mode!=='json')jsonEditor?.reveal(id)
  if(!outlineFocused)revealOutline(id)
  if (outlineFocused) [...outline.querySelectorAll('[data-outline]')].find(item=>item.dataset.outline===id)?.focus({preventScroll:true})
  if (canvasFocused) [...scene.querySelectorAll('[data-node]')].find(item=>item.dataset.node===id)?.querySelector('.node-pick')?.focus({preventScroll:true})
}
function connect(id,index,target) {
  update(id,node=>{
    if (index===-1) node.next=target
    else node.options[index].next=target
  })
}
function newId(nodes,prefix) {
  let n=1
  while(has(nodes,prefix+'-'+n)) n++
  return prefix+'-'+n
}
function addNode(kind) {
  const id=newId(project.graph.nodes,kind)
  const before=selected
  selected=id;selection=new Set([id])
  edit(p=>{
    p.graph.nodes[id]=newNode(kind)
    const pos=has(p.layout,before)?p.layout[before]:{x:40,y:-90}
    let y=pos.y+168
    const other=Object.values(p.layout)
    while(other.some(other=>Math.abs(other.x-pos.x)<196 && Math.abs(other.y-y)<130))y+=168
    p.layout[id]={x:pos.x,y}
    if (!has(p.graph.nodes,p.graph.entry)) p.graph.entry=id
  })
  canvas?.center(id)
}
function showAdd() {
  const line=selected!==undefined&&project.graph.nodes[selected]?.kind==='line'
  showDialog('Add node',el('div',{class:'button-row'},...Object.entries(kinds).map(([kind,label])=>button(label,()=>{dialog.close();addNode(kind)}))),
    el('h3',{text:'Snippets'}),el('p',{class:'muted',text:line?'Inserted after '+selected+'.':'Select a dialogue node to insert a snippet after it.'}),
    el('div',{class:'button-row'},...snippetList.map(s=>button(s.label,()=>{dialog.close();insertSnippet(s.id)},{disabled:!line}))))
}
// Inserts a snippet after the selected dialogue node and reconnects its old target to the snippet's end.
function insertSnippet(kind) {
  const anchor=selected
  if(anchor===undefined||project.graph.nodes[anchor]?.kind!=='line')return
  const counts=new Map()
  for(const node of Object.values(project.graph.nodes))if(node.kind==='line'&&node.speaker)counts.set(node.speaker,(counts.get(node.speaker)??0)+1)
  const speakers=[...counts].sort((a,b)=>b[1]-a[1]).map(([name])=>name)
  const narrator=speakers.find(name=>/^NAR$/i.test(name))??'NAR'
  const cast=[narrator,...speakers.filter(name=>name!==narrator)]
  const base=anchor.replace(/\.[^.]*$/,'')||anchor
  const snippet=buildSnippet(kind,base,Object.keys(project.graph.nodes),{speakers:cast,next:project.graph.nodes[anchor].next})
  if(edit(p=>{
    Object.assign(p.graph.nodes,snippet.nodes)
    p.graph.nodes[anchor].next=snippet.first
    const origin=has(p.layout,anchor)?p.layout[anchor]:{x:0,y:0}
    Object.keys(snippet.nodes).forEach((id,i)=>{p.layout[id]={x:origin.x+240*(1+Math.floor(i/4)),y:origin.y+(i%4)*168}})
  })){choose(snippet.first,false,true);notice('Inserted '+Object.keys(snippet.nodes).length+' nodes after '+anchor+'.')}
}
function deleteNodes() {
  if (!selection.size) return
  if (selection.has(project.graph.entry)) {notice('Choose another start node before deleting this one.');return}
  const ids=new Set(selection)
  const inbound=result.edges.filter(edge=>ids.has(edge.to)&&!ids.has(edge.from))
  confirmAction('Delete '+ids.size+' nodes','IDs: '+[...ids].slice(0,8).join(', ')+'. '+inbound.length+' links to these nodes will be cleared.','Delete nodes',()=>{
    edit(p=>{
      for (const id of ids) {delete p.graph.nodes[id];delete p.layout[id];delete p.notes[id]}
      for (const edge of inbound) {
        const node=p.graph.nodes[edge.from]
        if(edge.index<0)node.next=''
        else node.options[edge.index].next=''
      }
    })
  })
}
function copyNodes() {
  if (!selection.size) return
  clipboard=[...selection].map(id=>({id,node:structuredClone(project.graph.nodes[id]),position:has(project.layout,id)?project.layout[id]:{x:40,y:40}}))
  notice('Copied '+clipboard.length+' nodes in this session.')
}
function pasteNodes(items=clipboard) {
  if (!items?.length) return
  edit(p=>{
    const map=new Map()
    for (const {id,node,position} of items) {
      const copy=newId(p.graph.nodes,id.slice(0,111)+'-copy')
      map.set(id,copy)
      p.graph.nodes[copy]=structuredClone(node)
      p.layout[copy]={x:position.x+48,y:position.y+140}
    }
    for (const id of map.values()) {
      const node=p.graph.nodes[id]
      if (node.kind==='line' && map.has(node.next)) node.next=map.get(node.next)
      if (node.kind==='choice') for (const option of node.options) if(map.has(option.next))option.next=map.get(option.next)
    }
    selection=new Set(map.values());selected=selection.values().next().value
  })
  canvas?.center(selected)
}
function reorder(id,offset) {
  edit(p=>{
    const entries=Object.entries(p.graph.nodes)
    const index=entries.findIndex(([key])=>key===id)
    const next=index+offset
    if (next<0||next>=entries.length) return
    const [item]=entries.splice(index,1)
    entries.splice(next,0,item)
    p.graph.nodes=Object.fromEntries(entries)
  })
}
function switchMode(next) {
  if (next==='preview' && mode!=='preview') {previewStart=project.graph.entry;previewTrail=undefined}
  showEditor();mode=next;recordDesk(next);draw()
}
function play(start=project.graph.entry,trail) {
  showEditor();previewStart=start;previewTrail=trail;mode='preview';recordDesk('preview');draw()
}
function locate(id,field) {
  if (!has(project.graph.nodes,id)) return
  showEditor();mode='graph';recordDesk('graph');by('workspace').classList.add('inspect-open');by('workspace').classList.remove('hide-right')
  choose(id,false,true)
  const panel=by('inspector')
  const controls=[...panel.querySelectorAll('[data-field]')]
  const input=controls.find(control=>control.dataset.field===field)
  if(input) {const details=input.closest('details');if(details)details.open=true;input.focus()}
  else panel.querySelector('h2')?.focus()
}
function scriptReplace() {
  const before=el('input',{'aria-label':'Find text'}), after=el('input',{'aria-label':'Replace with'})
  const display=el('div',{class:'replacement-list'})
  showDialog('Find and replace dialogue',el('div',{class:'fields'},el('label',{},'Find text',before),el('label',{},'Replace with',after)),
    button('Preview changes',()=>{
      if (!before.value) {display.replaceChildren(paragraphs('Enter text to find.'));return}
      const changes=Object.entries(project.graph.nodes).filter(([,n])=>n.kind==='line'&&typeof n.text==='string'&&n.text.includes(before.value))
        .map(([id,n])=>({id,old:n.text,next:n.text.replaceAll(before.value,()=>after.value)}))
      display.replaceChildren(paragraphs(changes.length+' dialogue lines will change.'),...changes.slice(0,50).map(row=>el('div',{class:'diff'},el('strong',{text:row.id}),el('del',{text:row.old}),el('ins',{text:row.next}))),
        button('Apply changes',()=>{dialog.close();edit(p=>{for(const {id,next} of changes)p.graph.nodes[id].text=next})},{class:'primary',disabled:!changes.length}))
    }),display)
}
function searchableNode(id,node) {
  let entry=searchableNodes.get(node)
  if(entry?.id!==id) {
    entry={id,text:[id,node.speaker,shortText(node)].join(' ').toLocaleLowerCase('en').normalize('NFC')}
    searchableNodes.set(node,entry)
  }
  return entry.text
}
function paintOutlineWindow(force=false) {
  const list=outline.querySelector('.outline-virtual')
  if(!list)return
  const top=Math.max(0,Math.floor((outline.scrollTop-list.offsetTop)/OUTLINE_ROW)-6)
  const end=Math.min(outlineRows.length,top+Math.ceil((outline.clientHeight||600)/OUTLINE_ROW)+12)
  if(!force&&outlineWindow?.top===top&&outlineWindow.end===end)return
  outlineWindow={top,end}
  const entry=project.graph.entry, focused=document.activeElement?.dataset.outline
  const items=[]
  for(let i=top;i<end;i++) {
    const [id,n]=outlineRows[i], active=selection.has(id)
    const item=button('',event=>choose(id,event.shiftKey,mode==='graph'),{class:'outline-item'+(active?' selected':''),'aria-current':active?'true':null,
      'data-outline':id,role:'listitem','aria-posinset':i+1,'aria-setsize':outlineRows.length})
    item.style.top=i*OUTLINE_ROW+'px'
    item.append(el('span',{class:'kind-icon '+n.kind,text:id===entry?'◆':n.kind==='choice'?'⋔':n.kind==='end'?'◇':'≡'}),
      el('span',{},el('strong',{text:n.kind==='line'?(n.speaker||kinds.line):kinds[n.kind]}),el('small',{text:id})))
    items.push(item)
  }
  list.replaceChildren(...items)
  if(focused)items.find(item=>item.dataset.outline===focused)?.focus({preventScroll:true})
}
// Bring a node's outline row into view without moving the canvas.
function revealOutline(id) {
  const index=outlineRows.findIndex(([key])=>key===id), list=outline.querySelector('.outline-virtual')
  if(index<0||!list)return
  const y=list.offsetTop+index*OUTLINE_ROW
  if(y<outline.scrollTop||y+OUTLINE_ROW>outline.scrollTop+outline.clientHeight)outline.scrollTop=y-outline.clientHeight/2
  paintOutlineWindow()
}
outline.addEventListener('scroll',()=>{if(!outlineFrame)outlineFrame=requestAnimationFrame(()=>{outlineFrame=0;paintOutlineWindow()})},{passive:true})
function renderOutline() {
  const q=by('search').value.toLocaleLowerCase('en').normalize('NFC'), type=by('filter').value
  const graph=project.graph
  if(outlineCache?.nodes===graph.nodes && (!q||outlineCache.project===project) && outlineCache.q===q && outlineCache.type===type && outlineCache.demo===project.demo) {
    for(const item of outline.querySelectorAll('[data-outline]')) {
      const active=selection.has(item.dataset.outline)
      item.classList.toggle('selected',active)
      if(active)item.setAttribute('aria-current','true')
      else item.removeAttribute('aria-current')
    }
    return
  }
  outlineCache={nodes:graph.nodes,q,type,demo:project.demo,project}
  const all=Object.entries(graph.nodes), visible=all.filter(([id,n])=>(!type||n.kind===type)&&(!q||searchableNode(id,n).includes(q)))
  const previousTop=outline.scrollTop
  // Every matching node is listed. Only the rows in view exist in the DOM.
  outlineRows=visible;outlineWindow=undefined
  const list=el('div',{class:'outline-virtual',role:'list','aria-label':visible.length+' nodes'})
  list.style.height=visible.length*OUTLINE_ROW+'px'
  outline.replaceChildren(el('div',{class:'outline-group',text:project.demo?'Sample · Non-canon':'Project scenes'}),list)
  if(q)for(const hit of searchSidecars(project,q)){
    outline.append(button(hit.label+' · '+(hit.detail??'').slice(0,64),()=>locate(hit.node),{class:'outline-item sidecar-hit',disabled:!has(project.graph.nodes,hit.node)}))
  }
  if(!visible.length)outline.append(paragraphs('No matching nodes.'))
  outline.scrollTop=previousTop
  paintOutlineWindow(true)
  by('outline-foot').textContent=visible.length+' / '+all.length+' nodes'
}
function renderInspector() {
  const panel=by('inspector-content')
  if(selected===undefined||!has(project.graph.nodes,selected)) {panel.replaceChildren(el('div',{class:'panel-head'},el('h2',{text:'Node inspector'})),paragraphs('Select a node to edit.'));return}
  const id=selected, graph=project.graph, node=graph.nodes[id]
  const previousTop=panel.scrollTop
  const entry=graph.entry===id
  const rename=()=> {
    const input=el('input',{value:id,maxlength:128,'aria-label':'New node ID'})
    const affected=incomingLinks(graph,id).length
    showDialog('Rename node',paragraphs(affected+' incoming links will be updated.'+(entry?' The start node ID will also change.':'')),input,
      button('Rename',()=>{const next=input.value.trim();if(edit(p=>renameNode(p,id,next))){dialog.close();choose(next,false,true)}},{class:'primary'}))
  }
  const header=el('div',{class:'panel-head'},el('h2',{text:'Node inspector',tabindex:'-1'}),button('×',()=>by('workspace').classList.toggle('hide-right'),{title:'Hide inspector','aria-label':'Hide inspector'}))
  const linkList=el('section',{class:'inspector-section'},el('h3',{text:'Links'}))
  if(crumb&&crumb!==id&&has(graph.nodes,crumb))linkList.append(button('← '+crumb,()=>{const from=crumb;crumb=undefined;choose(from,false,true)}))
  const jumps=incomingLinks(graph,id).map(x=>({id:x.from,label:'← '+x.from}))
    .concat(links(node).filter(link=>has(graph.nodes,link.to)).map(x=>({id:x.to,label:'→ '+x.to})))
  linkList.append(...jumps.slice(0,50).map(target=>button(target.label,()=>{crumb=id;choose(target.id,false,true)})))
  if(!jumps.length)linkList.append(paragraphs('No links yet.'))
  const note=el('textarea',{rows:3,value:has(project.notes,id)?project.notes[id]:'','aria-label':'Node notes'})
  note.addEventListener('change',()=>edit(p=>{if(note.value)p.notes[id]=note.value;else delete p.notes[id]}))
  const order=Object.keys(graph.nodes)
  panel.replaceChildren(header,el('div',{class:'inspector-title'},el('div',{},el('small',{class:'node-kind',text:(entry?'◆ Start · ':'')+kinds[node.kind]}),el('h3',{text:id})),
      button('Rename',rename,{'data-field':'id'})),
    el('section',{class:'inspector-section'},writingFields({graph,id,update,live,showMedia:true})),
    linkList,commentSection(studioCtx,id),el('section',{class:'inspector-section'},el('h3',{text:'Editorial notes'}),note,
      project.demo&&id==='m1.0'?el('p',{class:'continuity',text:demoNote}):null),
    el('section',{class:'inspector-section button-row'},
      button('Set as start',()=>confirmAction('Change start node','The playtest will start at '+id+'.','Set start node',()=>edit(p=>p.graph.entry=id)),{disabled:entry}),
      button('Play from here',()=>play(id)),
      button('Duplicate',()=>pasteNodes([{id,node,position:has(project.layout,id)?project.layout[id]:{x:40,y:40}}])),
      button('Up',()=>reorder(id,-1),{disabled:order[0]===id}),
      button('Down',()=>reorder(id,1),{disabled:order.at(-1)===id}),
      button('Delete',deleteNodes,{class:'danger',disabled:entry})))
  panel.scrollTop=previousTop
}
function renderDiagnostics() {
  const errors=errorCount(), warnings=result.issues.length-errors
  const box=by('diagnostics')
  const count=result.count===null?(result.cyclic&&errors===0?'Unlimited':'Unknown'):formatCount(result.count)
  if (!box.hidden) {
    box.replaceChildren(el('div',{class:'panel-head'},el('h2',{text:'Graph diagnostics',tabindex:'-1'}),
      button('Close',()=>{box.hidden=true;renderDiagnostics();by('statusbar').querySelector('button')?.focus()})),
      el('p',{class:'diagnostic-summary',text:errors+' errors · '+warnings+' warnings · '+result.endings.length+' endings · '+count+' paths'}),
      ...result.issues.slice(0,120).map(issue=>button((issue.severity==='error'?'Error':'Warning')+' · '+(issue.node??'Graph')+(issue.field?' / '+issue.field:'')+' · '+issue.message,
        ()=>{if(issue.node!==null)locate(issue.node,issue.field);else showRecovery(issue.field)},{class:'issue '+issue.severity,title:issue.code})),
      ...(!result.issues.length?[paragraphs('Graph is valid.')]:[]),
      ...host.findings().slice(0,60).map(finding=>button(finding.owner+' · '+finding.code+' · '+finding.message,
        ()=>{if(finding.node)locate(finding.node,finding.field)},{class:'issue '+finding.severity,disabled:!finding.node})),
      ...[...result.witnesses].map(([ending,path])=>el('details',{},el('summary',{text:'Example path · '+ending}),paragraphs(path.join(' → ')))))
  }
  by('statusbar').replaceChildren(button(errors+' errors · '+warnings+' warnings',()=>{
    box.hidden=!box.hidden;renderDiagnostics()
    if(box.hidden)by('statusbar').querySelector('button')?.focus()
    else box.querySelector('h2')?.focus()
  },{class:errors?'problem':'','aria-expanded':String(!box.hidden)}),
    el('span',{text:count+' paths · '+result.endings.length+' endings'}),
    el('span',{class:'status-right',text:project.demo?'Non-canon sample':'Graph schema 1'}))
}
function renderScript() {
  const graph=project.graph
  const stack=el('section',{class:'script-view'},
    el('div',{class:'view-heading'},el('div',{},el('small',{text:'SCRIPT'}),el('h2',{text:selected??'Script'})),button('Find and replace',scriptReplace)))
  if(selected!==undefined&&has(graph.nodes,selected)) stack.append(writingFields({graph,id:selected,update,live}))
  scene.replaceChildren(stack)
}
// QA traces: an exact route plus the SHA-256 of the runtime file, matching the game's graphHash.
async function graphHash() {
  const bytes=new TextEncoder().encode(runtimeText(project))
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('')
}
function recordTrace(route) {
  const name=el('input',{value:'Trace to '+route.at(-1).id,maxlength:200,'aria-label':'Trace name'})
  const note=el('textarea',{rows:3,maxlength:4000,placeholder:'What went wrong? (optional)','aria-label':'Trace note'})
  showDialog('Record playtest trace',paragraphs(route.length+' steps from '+route[0].id+' to '+route.at(-1).id+'. Replays exactly, and turns into a bug report.'),name,note,
    button('Record',async()=>{
      const hash=await graphHash()
      const trace={id:crypto.randomUUID(),name:name.value.trim()||'Trace',graphHash:hash,at:new Date().toISOString(),
        steps:route.map(step=>step.via===undefined?{id:step.id}:{id:step.id,via:step.via}),...(note.value.trim()?{note:note.value.trim()}:{})}
      dialog.close()
      if(edit(p=>{p.studio.traces=[...p.studio.traces,trace].slice(-500)},true))notice('Recorded “'+trace.name+'”. See Playtest & QA.')
    },{class:'primary'}))
}
function runTour() {
  if(dialog.open)dialog.close()
  showEditor();switchMode('graph')
  startTour([
    {title:'Welcome to Scriptorium',text:'A narrative studio for ECCEHOMO. This tour takes a minute; press Escape to leave at any time.'},
    {selector:'#outline',title:'Outline',text:'Every node in the story. Search by ID, speaker or dialogue, and filter by kind.'},
    {selector:'#modes',title:'Views',text:'Graph for structure, Script and Manuscript for writing, JSON for the raw file, Playtest to play a route.'},
    {selector:'#scene',title:'Graph',text:'Click to select, double-click to open. Keyboard: A adds a line after the selected node, C a choice, L links it, Alt+arrows walk the story.'},
    {selector:'#inspector',title:'Inspector',text:'Edit the selected node, its media and links. Review comments live here too.'},
    {selector:'[aria-label="Writing tools"]',title:'Studio pages',text:'Writing tools, Story structure, Playtest & QA and Production: spelling, routes, endings, coverage, text fit, voice scripts, translation and the Kickstarter demo.'},
    {selector:'#statusbar',title:'Diagnostics',text:'Errors and warnings from the validator. Click to see and fix them.'},
    {title:'Command palette',text:'Press Ctrl+K anywhere: commands, views, themes and every node. Type > for commands only, # for nodes only.'}
  ])
}
// Keyboard-first graph editing: add, link and walk the story without the mouse.
function insertAfter(kind) {
  const id=selected
  if(id===undefined||!has(project.graph.nodes,id)){notice('Select a node first.');return}
  const node=project.graph.nodes[id]
  if(node.kind==='end'){notice('An ending has nothing after it. Select a line or choice.');return}
  const fresh=newId(project.graph.nodes,kind)
  edit(p=>{
    const source=p.graph.nodes[id]
    const created=newNode(kind)
    if(source.kind==='line'){
      if(kind==='line')created.next=source.next
      else created.options.forEach(option=>{option.next=source.next;option.label='…'})
      source.next=fresh
    } else {
      // On a choice, A adds an option that leads to the new line.
      const ids=new Set(source.options.map(option=>option.id))
      let n=source.options.length,oid
      do oid=String.fromCharCode(97+(n++%26))+(n>26?n:'');while(ids.has(oid))
      if(kind==='line')created.next=source.options[0]?.next??''
      source.options.push({id:oid,label:'New option',next:fresh})
    }
    p.graph.nodes[fresh]=created
    const pos=has(p.layout,id)?p.layout[id]:{x:0,y:0}
    p.layout[fresh]={x:pos.x+240,y:pos.y+(source.kind==='choice'?(source.options.length-1)*168:0)}
  })
  choose(fresh,false,true)
}
function linkSelected() {
  const id=selected,node=id!==undefined?project.graph.nodes[id]:null
  if(!node||node.kind==='end'){notice('Select a line or choice to link.');return}
  const pickTarget=(apply)=>quickPick({dialog:(title,...children)=>showDialog(title,...children),close:()=>dialog.close(),title:'Link '+id+' to…',label:'Find a node',
    placeholder:'Type a node ID, speaker or line',sources:query=>{
      const q=query.toLocaleLowerCase('vi'),out=[]
      for(const [target,n] of Object.entries(project.graph.nodes)){
        if(target===id)continue
        const text=n.kind==='line'?(n.speaker??'')+': '+(n.text??''):kinds[n.kind]
        if(!q||target.toLocaleLowerCase('vi').includes(q)||text.toLocaleLowerCase('vi').includes(q))out.push({id:'link:'+target,label:target,detail:text.slice(0,90),group:'Nodes',run:()=>apply(target)})
        if(out.length>=300)break
      }
      return out
    }})
  if(node.kind==='line')pickTarget(target=>edit(p=>{p.graph.nodes[id].next=target}))
  else quickPick({dialog:(title,...children)=>showDialog(title,...children),close:()=>dialog.close(),title:'Which option of '+id+'?',label:'Find an option',placeholder:'Pick the option to relink',
    sources:()=>node.options.map((option,i)=>({id:'opt:'+i,label:(option.label||option.id),detail:'→ '+option.next,group:'Options',
      run:()=>setTimeout(()=>pickTarget(target=>edit(p=>{p.graph.nodes[id].options[i].next=target})),0)}))})
}
function walk(direction) {
  const id=selected
  if(id===undefined||!has(project.graph.nodes,id))return
  const graph=project.graph
  if(direction==='next'){const target=outgoing(graph.nodes[id]).map(link=>link.to).find(to=>has(graph.nodes,to));if(target){crumb=id;choose(target,false,true)}}
  else if(direction==='back'){const from=crumb&&has(graph.nodes,crumb)?crumb:incomingLinks(graph,id)[0]?.from;if(from){crumb=undefined;choose(from,false,true)}}
  else {
    // Siblings: the other targets of the choice that leads here.
    const parent=incomingLinks(graph,id).map(link=>link.from).find(from=>graph.nodes[from]?.kind==='choice')
    if(!parent)return
    const targets=graph.nodes[parent].options.map(option=>option.next).filter(to=>has(graph.nodes,to))
    const at=targets.indexOf(id)
    const target=targets[(at+(direction==='down'?1:-1)+targets.length)%targets.length]
    if(target&&target!==id)choose(target,false,true)
  }
}
// Studio pages and views talk to the IDE only through this object.
const manuscriptState={start:undefined,picks:new Map(),limit:300}
const authorKey='eccehomo:scriptorium:studio:author'
const studioCtx={
  project:()=>project,
  edit:(action,content=true)=>edit(action,content),
  live:(id,token,mutation,control)=>live(id,token,mutation,control),
  locate:(id,field)=>locate(id,field),
  select:id=>choose(id,false,true),
  selected:()=>selected,
  notice:text=>notice(text),
  confirm:(title,text,label,action)=>confirmAction(title,text,label,action),
  dialog:(title,...children)=>showDialog(title,...children),
  closeDialog:()=>dialog.close(),
  play:(start,trail)=>play(start,trail),
  playRoute:start=>play(start),
  playTrail:start=>play(start),
  openManuscript:(start,picks)=>{manuscriptState.start=start;manuscriptState.picks=new Map(picks);manuscriptState.limit=300;switchMode('manuscript')},
  selection:()=>new Set(selection),
  issues:()=>result?.issues??[],
  graphHash:()=>graphHash(),
  checkpoints:()=>project.checkpoints,
  replay:trace=>{if(validTrail(project.graph,trace.steps))play(trace.steps.at(-1).id,trace.steps);else notice('The graph changed: this route no longer exists step by step.')},
  redraw:()=>draw(),
  insertSnippet:kind=>insertSnippet(kind),
  author:()=>{try{return localStorage.getItem(authorKey)||'Writer'}catch{return 'Writer'}},
  setAuthor:name=>{try{localStorage.setItem(authorKey,name)}catch{}},
  speakerColor:name=>speakerColor(name,getComputedStyle(document.documentElement).getPropertyValue('--speakers').split(/\s+/).filter(Boolean)),
  open:kind=>Object.hasOwn(viewNames,kind)?switchMode(kind):openDesk(kind),
  runtimeText:()=>runtimeText(project),
  filename:suffix=>filename(suffix)
}
// P-006: VS Code-style JSON editor. Loaded on first use; kept alive between visits so undo history,
// folds and scroll position survive switching views.
let jsonEditor, jsonHost, jsonLoading
function placeNewNodes(p,next) {
  const fresh=Object.keys(next.nodes).filter(id=>!has(p.layout,id))
  if(!fresh.length)return
  const ids=Object.keys(next.nodes), xs=Object.values(p.layout).map(v=>v.x)
  let x=(xs.length?Math.max(...xs.slice(0,50000)):0)+240, y=0
  for(const id of fresh){
    const parent=ids.find(other=>has(p.layout,other)&&links(next.nodes[other]).includes(id))
    p.layout[id]=parent?{x:p.layout[parent].x+240,y:p.layout[parent].y+(y++%4)*60}:{x,y:(y++)*168}
  }
}
const jsonApi={
  graph:()=>project.graph,
  speakers:()=>getComputedStyle(document.documentElement).getPropertyValue('--speakers').split(/\s+/).filter(Boolean),
  commit:next=>edit(p=>{placeNewNodes(p,next);for(const id of Object.keys(p.layout))if(!has(next.nodes,id))delete p.layout[id];p.graph=next}),
  applyFix:fix=>{let target=null;return edit(p=>{target=applyFix(p.graph,fix,()=>newNode('line'));placeNewNodes(p,p.graph)})?target:null},
  rename:(id,next)=>{const ok=edit(p=>renameNode(p,id,next));if(ok){selected=next;selection=new Set([next])};return ok},
  select:id=>{
    if(!has(project.graph.nodes,id)||selected===id)return
    selected=id;selection=new Set([id]);revealOutline?.(id);renderOutline();renderInspector()
    if(mode==='graph'&&canvas){canvas.setSelection(selection);canvas.center(id)}
  },
  showInGraph:id=>locate(id),
  play:id=>play(id),
  save:()=>void save(true),
  notice:message=>notice(message),
  savedGraph:()=>current?.previous?.project?.graph??null,
  originalText:()=>project.original??null,
  openSettings:()=>openDesk('settings')
}
function mountJsonInto(container) {
  if(!jsonHost)jsonHost=el('div',{class:'code-host'})
  if(jsonHost.parentNode!==container)container.append(jsonHost)
  if(jsonEditor){jsonEditor.sync(project.graph);if(selected!==undefined)jsonEditor.reveal(selected);return}
  loadJsonEditor()
}
function renderJson() {
  if(!jsonHost)jsonHost=el('div',{class:'code-host'})
  if(scene.firstChild!==jsonHost||scene.childNodes.length!==1)scene.replaceChildren(jsonHost)
  if(jsonEditor){jsonEditor.sync(project.graph);if(selected!==undefined)jsonEditor.reveal(selected);return}
  loadJsonEditor()
}
function loadJsonEditor() {
  if(jsonLoading)return
  jsonHost.replaceChildren(el('p',{class:'muted code-loading',text:'Opening the JSON editor…'}))
  const started=performance.now()
  jsonLoading=import('./code/editor.mjs').then(module=>module.mountJsonEditor(jsonHost,jsonApi)).then(editor=>{
    jsonEditor=editor
    window.__scriptoriumJson={editor,api:jsonApi,openedMs:performance.now()-started}
    if(selected!==undefined)editor.reveal(selected)
    if(mode!=='json'&&splitContent!=='json')editor.flush()
  }).catch(error=>{
    // P-006 failure case: a read-only view of the selected node (or the start), other views unaffected.
    const id=selected!==undefined&&has(project.graph.nodes,selected)?selected:project.graph.entry
    const text=has(project.graph.nodes,id)?JSON.stringify({[id]:project.graph.nodes[id]},null,2):''
    jsonHost.replaceChildren(el('section',{class:'script-view'},
      el('p',{class:'problem',text:'The JSON editor could not load ('+error.message+'). Showing node '+id+' read-only.'}),
      el('pre',{class:'file-preview code-sample',text}),
      el('div',{class:'button-row'},button('Retry',()=>{jsonHost=undefined;renderJson()}),
        button('Download runtime graph',()=>download(filename('.graph'),runtimeText(project))))))
  }).finally(()=>{jsonLoading=undefined})
}
function renderAssets() {
  const graph=project.graph, uses=assetUses(graph)
  const ids=new Set([...Object.keys(graph.assets),...uses.keys()])
  const stack=el('section',{class:'script-view'},el('h2',{text:'Assets'}))
  if(!ids.size)stack.append(paragraphs('No assets or references. Add asset IDs in the dialogue node inspector.'))
  for (const id of ids) stack.append(el('section',{class:'editorial-record'},
    el('h3',{text:id}),paragraphs(has(graph.assets,id)?'Defined · '+(uses.get(id)?.size??0)+' nodes using this asset':'Undefined'),
    ...[...(uses.get(id)??[])].map(node=>button(node,()=>locate(node)))))
  scene.replaceChildren(stack)
}
function renderEditorial() {
  const stack=el('section',{class:'script-view'},el('div',{class:'view-heading'},el('h2',{text:'Editorial records'}),
    button('Add record',()=>edit(p=>p.editorial.push({id:crypto.randomUUID(),type:'Character',name:'New record',status:'Proposed',details:'',node:selected??'',related:''})))))
  stack.append(paragraphs('These records belong to your Scriptorium project. The runtime graph does not execute these notes or conditions.'))
  if(project.demo)stack.append(el('section',{class:'continuity'},el('h3',{text:'The Brass Key · m1.0'}),paragraphs(demoNote),button('Go to merge point',()=>locate('m1.0'))))
  for(const item of project.editorial) {
    const record=el('section',{class:'editorial-record fields'})
    const put=(key,value)=>edit(p=>{p.editorial.find(row=>row.id===item.id)[key]=value})
    const field=(label,key,options)=>{
      const values=options&&!options.includes(item[key])?[...options,item[key]]:options
      const field=values?el('select',{},...values.map(value=>el('option',{value,text:value||'Unlinked'}))):
        el(key==='details'?'textarea':'input',{value:item[key]})
      field.value=item[key]
      field.addEventListener('change',()=>put(key,field.value))
      return el('label',{},el('span',{text:label}),field)
    }
    record.append(field('Name','name'),field('Type','type',['Character','World','Timeline','Knowledge / inventory']),
      field('Status','status',['Canon','Proposed','Historical','Interpretation','Deprecated']),
      field('Voice, knowledge, witness, or provenance','details'),field('Linked node','node',['',...Object.keys(project.graph.nodes)]),
      field('Related record','related',['',...project.editorial.filter(row=>row.id!==item.id).map(row=>row.id)]))
    if(item.node&&has(project.graph.nodes,item.node))record.append(button('Go to '+item.node,()=>locate(item.node)))
    const linked=project.editorial.find(row=>row.id===item.related)
    if(linked)record.append(paragraphs('Linked to '+linked.name))
    const backlinks=project.editorial.filter(row=>row.related===item.id)
    if(backlinks.length)record.append(paragraphs('Referenced by '+backlinks.map(row=>row.name).join(', ')))
    record.append(button('Delete record',()=>confirmAction('Delete editorial record',item.name,'Delete',()=>edit(p=>{p.editorial=p.editorial.filter(row=>row.id!==item.id);for(const row of p.editorial)if(row.related===item.id)row.related=''}))))
    stack.append(record)
  }
  stack.append(renderFacts(project,edit,selected))
  scene.replaceChildren(stack)
}
// Route counts grow exponentially with choices. Keep the status bar to one readable line.
function formatCount(value) {
  const digits=value.toString()
  if(digits.length<=15)return value.toLocaleString('en-US')
  const superscript=String(digits.length-1).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d])
  return digits[0]+'.'+digits.slice(1,3)+' × 10'+superscript
}
function graphErrors() {
  return new Set(result.issues.filter(issue=>issue.severity==='error').map(issue=>issue.node))
}

function drawSelection(centerId) {
  if(mode!=='graph'||!canvas||isolated) {
    draw()
  } else {
    renderOutline()
    renderInspector()
    renderSplit()
    canvas.setSelection(selection)
  }
  if(centerId!==undefined)canvas?.center(centerId)
}

function renderGraph() {
  canvas?.close()
  canvas=mountCanvas(scene,{project:camera?{...project,viewport:camera}:project,selection,result,
    errors:graphErrors(),edges:result.edges,isolated,
    onSelect:choose,onMove:positions=>edit(p=>{for(const [id,position] of positions)p.layout[id]=position},false),
    onConnect:connect,onMulti:ids=>{selection=new Set(ids);selected=ids[0];drawSelection()},
    onLayout:()=>{camera=undefined;edit(p=>{p.layout=autoLayout(p.graph);p.viewport={x:0,y:0,zoom:1}},false)},
    onIsolate:()=>{isolated=!isolated;draw()},
    onCenter:viewport=>{camera=viewport},
    onView:viewport=>{camera=undefined;project={...project,viewport};saveGeometry()}})
}
function draw() {
  const active=document.activeElement
  const activeField=active?.dataset.field
  const fieldPanel=activeField?active.closest('#inspector,#scene,#split-scene'):null
  updateHeader();renderOutline();renderInspector();renderDiagnostics()
  const modes=by('modes')
  if(!modes.children.length) modes.append(...Object.entries(viewNames).map(([key,label])=>button(label,()=>switchMode(key),{'data-mode':key})))
  for(const control of modes.children)control.setAttribute('aria-pressed',String(control.dataset.mode===mode))
  canvas?.close();canvas=undefined
  if(mode==='graph')renderGraph()
  if(mode==='script')renderScript()
  if(mode==='manuscript')renderManuscript(scene,studioCtx,manuscriptState)
  if(mode==='json')renderJson()
  else if(splitContent!=='json'||splitDirection==='none')jsonEditor?.flush()
  if(mode==='assets')renderAssets()
  if(mode==='editorial')renderEditorial()
  if(mode==='preview') {
    const checkpointList=el('select',{'aria-label':'Playtest checkpoint'},el('option',{value:'',text:'Playtest checkpoint'}),
      ...project.checkpoints.map((checkpoint,index)=>el('option',{value:index,text:checkpoint.name,disabled:!validTrail(project.graph,checkpoint.trail)})))
    checkpointList.addEventListener('change',()=>{if(checkpointList.value!==''){const trail=project.checkpoints[Number(checkpointList.value)].trail;play(trail.at(-1).id,trail)}})
    const container=el('section',{class:'preview-view'},el('div',{class:'button-row'},
      button('From the start',()=>play()),button('From selected node',()=>play(selected),{disabled:selected===undefined}),checkpointList))
    const host=el('div')
    container.append(host);scene.replaceChildren(container)
    mountPreview(host,{graph:project.graph,start:previewStart,trail:previewTrail,facts:project.facts,
      onLocate:id=>locate(id),onSelect:id=>{selected=id;selection=new Set([id]);renderOutline();renderInspector()},
      onRecord:route=>recordTrace(route),
      onCheckpoint:trail=>{
        remember()
        const last=trail.at(-1).id
        project={...project,checkpoints:[...project.checkpoints,{name:last+' · '+trail.length+' steps',trail:structuredClone(trail)}]}
        checkpointList.append(el('option',{value:project.checkpoints.length-1,text:project.checkpoints.at(-1).name}))
        advanceContent();markDirty();notice('Added a playtest checkpoint at '+last+'.')
      }})
  }
  renderSplit()
  if(fieldPanel) [...fieldPanel.querySelectorAll('[data-field]')].find(control=>control.dataset.field===activeField)?.focus({preventScroll:true})
}

function action(id,fn) {by(id).addEventListener('click',fn)}
function validateNow() {
  result=validate(project.graph)
  canvas?.setErrors(graphErrors())
  by('diagnostics').hidden=false
  renderDiagnostics()
}
function showPalette(initial='') {
  if(!dialog.open)paletteOrigin=document.activeElement
  const pageItems=[...activities.map(row=>({id:'page:'+row.kind,label:'Open '+row.label,group:'Go to',run:()=>openDesk(row.kind)})),
    ...Object.entries(viewNames).map(([key,label])=>({id:'view:'+key,label:'View: '+label,group:'Go to',run:()=>switchMode(key)}))]
  const fixed=[
    ...commands.list().filter(command=>command.id!=='core.palette').map(command=>({id:command.id,label:command.title,group:'Commands',disabled:!command.enabled,
      keys:command.key,run:()=>commands.execute(command.id)})),
    ...host.commands().filter(command=>command.enabled).map(command=>({id:'ext:'+command.id,label:command.title,group:'Commands',run:()=>workbench.execute(command.id)})),
    ...workbench.views().map(view=>({id:'wb:'+view.id,label:'Open '+view.title,group:'Commands',run:()=>workbench.open(view.id)})),
    ...pageItems,
    ...Object.entries(themes).map(([id,name])=>({id:'theme:'+id,label:'Theme: '+name,group:'Settings',run:()=>applyTheme(id)})),
    {id:'settings:editor',label:'Settings: JSON editor font and display',group:'Settings',run:()=>openDesk('settings')},
    {id:'help:tour',label:'Help: Take the tour',group:'Help',run:()=>runTour()},
    {id:'help:guide',label:'Help: User guide',group:'Help',run:()=>openDesk('docs')}
  ]
  const keyOf=new Map(fixed.filter(item=>item.keys).map(item=>[item.id,item.keys.replace('mod','Ctrl').replace(/\+/g,' + ')]))
  for(const item of fixed)if(keyOf.has(item.id))item.keys=keyOf.get(item.id)
  const sources=(query,mode)=>{
    if(mode==='command')return fixed
    if(!query&&mode!=='node')return fixed
    const graph=project.graph,ids=Object.keys(graph.nodes),q=query.toLocaleLowerCase('vi'),nodes=[]
    for(const id of ids){
      const node=graph.nodes[id]
      const text=node.kind==='line'?(node.speaker??'')+': '+(node.text??''):kinds[node.kind]
      if(!q||id.toLocaleLowerCase('vi').includes(q)||text.toLocaleLowerCase('vi').includes(q)||mode==='node'&&ids.length<3000)nodes.push({id:'node:'+id,label:id,detail:text.slice(0,90),group:'Nodes',run:()=>locate(id)})
      if(nodes.length>=400)break
    }
    return mode==='node'?nodes:[...fixed,...nodes]
  }
  quickPick({dialog:(title,...children)=>showDialog(title,...children),close:()=>{paletteOrigin=null;dialog.close()},sources,initial})
}

function wire() {
  const defs=[
    ['add','Add node',showAdd],['project','Local project',showRecovery],
    ['save','Save draft',()=>void save(true),'mod+s','global'],
    ['undo','Undo',()=>moveHistory(-1),'mod+z','editor',()=>undo.length>0],
    ['redo','Redo',()=>moveHistory(1),'mod+shift+z','editor',()=>redo.length>0],
    ['redoAlt','Redo with Ctrl+Y',()=>moveHistory(1),'mod+y','editor',()=>redo.length>0],
    ['validate','Validate graph',validateNow],['play','Playtest from the start',()=>play()],
    ['export','Export project',showExport],['palette','Command palette',showPalette,'mod+k','global'],
    ['workspace-settings','Layout',workspaceLayout.configure],
    ['extension-manager','Extensions',workbench.showModules],
    ['developer','Jobs and timings',workbench.showDeveloper],
    ['proposals','Review proposals',workbench.showProposals],
    ['hub','Project Hub',()=>openDesk('hub')],['extensions-page','Extension Manager',()=>openDesk('extensions')],
    ['developer-page','Developer tools',()=>openDesk('developer')],['themes','Appearance',()=>openDesk('settings')],
    ['gallery','Component gallery',()=>openDesk('gallery')],['zen','Zen writing',()=>{switchMode('script');desk.mode('zen')}],
    ['searchGraph','Find nodes',()=>by('search').focus()],['script','Switch to script',()=>switchMode('script')],
    ['json','Open JSON editor',()=>switchMode('json')],
    ['replaceText','Find and replace dialogue',scriptReplace],
    ['deleteGraph','Delete selected nodes',deleteNodes,'delete','editor',()=>mode==='graph'],
    ['copyGraph','Copy nodes',copyNodes,'mod+c','editor',()=>mode==='graph'&&!window.getSelection().toString()],
    ['pasteGraph','Paste nodes',()=>pasteNodes(),'mod+v','editor',()=>mode==='graph'&&Boolean(clipboard)],
    ['addLineAfter','Add a line after the selected node',()=>insertAfter('line'),'a','editor',()=>mode==='graph'&&selected!==undefined],
    ['addChoiceAfter','Add a choice after the selected line',()=>insertAfter('choice'),'c','editor',()=>mode==='graph'&&project.graph.nodes[selected]?.kind==='line'],
    ['linkSelected','Link the selected node to…',linkSelected,'l','editor',()=>mode==='graph'&&selected!==undefined],
    ['walkNext','Go to the next node',()=>walk('next'),'alt+arrowright','editor',()=>mode==='graph'&&selected!==undefined],
    ['walkBack','Go back to the previous node',()=>walk('back'),'alt+arrowleft','editor',()=>mode==='graph'&&selected!==undefined],
    ['walkSiblingDown','Next branch of the same choice',()=>walk('down'),'alt+arrowdown','editor',()=>mode==='graph'&&selected!==undefined],
    ['walkSiblingUp','Previous branch of the same choice',()=>walk('up'),'alt+arrowup','editor',()=>mode==='graph'&&selected!==undefined],
    ['editDialogue','Edit the dialogue of the selected node',()=>locate(selected,'text'),'e','editor',()=>mode==='graph'&&project.graph.nodes[selected]?.kind==='line'],
    ['goToNode','Go to node…',()=>showPalette('#'),'mod+p','global'],
    ['tour','Take the tour',runTour]
  ]
  for(const [id,title,run,key,context,when] of defs) {
    commands.register({id:'core.'+id,title,run,key,context,when,owner:'core'})
    if(by(id))action(id,()=>commands.execute('core.'+id))
  }
  dialog.addEventListener('close',()=>{paletteOrigin?.focus({preventScroll:true});paletteOrigin=null})
  action('toggle-outline',()=>{by('workspace').classList.toggle('hide-left');workspaceLayout.save()})
  action('toggle-inspector',()=>{
    const workspace=by('workspace')
    if(window.matchMedia('(max-width:1024px)').matches) {
      const visible=by('inspector').offsetWidth>0
      workspace.classList.remove('hide-right')
      workspace.classList.toggle('inspect-open',!visible)
      if(!visible && selected!==undefined)canvas?.center(selected)
    } else workspace.classList.toggle('hide-right')
    workspaceLayout.save()
  })
  action('new',()=>confirmAction('New project','The new project will replace the open view. You can use Undo to return.','Create project',()=>{
    void openNewDraft(makeProject({schema:1,seed:0,entry:'end',assets:{},nodes:{end:{kind:'end'}}},'New scene'))
  }))
  action('import',()=>by('file').click())
  by('file').addEventListener('change',async()=>{
    const file=by('file').files[0]
    by('file').value=''
    if(!file)return
    if(file.size>32_000_000) {notice('File too large. The original is still on your device.');return}
    let text
    try {
      text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())
    } catch {
      showDialog('Open read-only',paragraphs('Use a UTF-8 file. The original is still on your device.'),
        button('Download original file',()=>{
          const url=URL.createObjectURL(file)
          el('a',{href:url,download:file.name}).click()
          setTimeout(()=>URL.revokeObjectURL(url),1000)
        }))
      return
    }
    try {
      const next=importProject(text,file.name)
      confirmAction('Open project',next.title+' · '+Object.keys(next.graph.nodes).length+' nodes. This will replace the currently open project.','Open project',()=>void openNewDraft(next))
    } catch(error) {readOnly(file.name,error.message,text)}
  })
  by('search').addEventListener('input',renderOutline)
  by('filter').addEventListener('change',renderOutline)
  by('search').addEventListener('keydown',event=>{if(event.key==='Enter')outline.querySelector('button')?.click()})
  window.addEventListener('keydown',event=>commands.shortcut(event,{
    editable:Boolean(event.target.closest?.('input,textarea,select,[contenteditable]')),modal:dialog.open||switching
  }))
  workspaceLayout.attach()

}
async function boot() {
  try {library=await openLibrary();current=await library.read();revision=current?.revision??0}
  catch {library=null;notice('Local storage is unavailable. Download your project to keep your work.')}
  if(current) {
    try {replace(importProject(JSON.stringify(current.project),'Saved revision'),false)}
    catch {
      retainedDraft={name:'stored-draft.json',text:JSON.stringify(current,null,2)}
      conflict=true
      notice('Could not read the saved revision. Download the original from the project settings.')
    }
  }
  if(!project) {
    const original=await (await fetch('/assets/sample.graph.json')).text()
    const sample=importProject(original,'Sample.json')
    sample.title='The Brass Key'
    sample.demo=true
    sample.facts=[
      {id:'key-returned',node:'a0.0',subject:'Eliora',fact:'The Brass Key',kind:'Inventory',action:'Set absent'},
      {id:'key-kept',node:'b0.0',subject:'Eliora',fact:'The Brass Key',kind:'Inventory',action:'Set present'}
    ]
    sample.layout={'m0.0':{x:20,y:315},q0:{x:238,y:315},'a0.0':{x:456,y:165},'b0.0':{x:456,y:465},'m1.0':{x:674,y:315},end:{x:892,y:315}}
    sample.viewport={x:9,y:0,zoom:.78}
    replace(sample,false)
  }
  wire()
  const state=desk.state()
  const active=state.tabs.find(tab=>tab.id===state.active)
  if(active&&active.kind!=='graph')selectDesk(active)
}
boot().catch(error=>notice('Could not open Scriptorium: '+error.message))
