import {el,button} from '../ui.mjs'

const stateLabel={idle:'Inactive',activating:'Activating',active:'Active',failed:'Activation failed',disabled:'Disabled'}
const capabilityLabel={
  'narrative.read':'Read manuscript data',
  'navigation.focus':'Navigate to a manuscript location',
  'diagnostics.publish':'Publish diagnostics',
  'jobs.run':'Run background jobs',
  'proposals.create':'Create proposals for review',
  'settings.read':'Read private settings',
  'settings.write':'Edit private settings',
  'theme.read':'Read theme colors'
}
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:1})
const status=state=>stateLabel[state]??state
const option=(value,text)=>el('option',{value,text})
const normalized=value=>value.toLocaleLowerCase('en').normalize('NFC')
const control=(label,handler,props={})=>button(label,handler,props)

function modeLink(safeMode) {
  const target = new URL(location.href)
  if (safeMode) target.searchParams.delete('safe')
  else target.searchParams.set('safe','1')
  return el('a',{href:target.href,target:'_blank',rel:'noopener',text:safeMode?'Open regular mode':'Open Safe Mode'})
}
function summary(title,detail,children) {
  return el('section',{class:'ren-module-section'},el('h3',{text:title}),detail?el('p',{class:'muted',text:detail}):null,children)
}
function lines(items,empty) {
  return items.length?el('ul',{class:'ren-list'},...items):el('p',{class:'muted',text:empty})
}
function pair(label,value) {
  return [el('dt',{text:label}),el('dd',{text:value})]
}

export function mountExtensions(container,{host,preferences,safeMode=false,openView,notice,openDeveloper,jobs}) {
  const heading = el('h1',{text:'Extensions',tabindex:'-1'})
  const input = el('input',{type:'search',placeholder:'Search by name or ID…','aria-label':'Find extensions'})
  const filter = el('select',{'aria-label':'Filter by extension status'},
    option('all','All statuses'),option('enabled','Enabled'),option('active','Active'),option('failed','Failed'),option('disabled','Disabled'))
  const list = el('nav',{class:'ren-list','aria-label':'Extension list'})
  const detail = el('article',{class:'ren-panel ren-module-detail','aria-label':'Extension details'})
  const count = el('span',{class:'muted',role:'status'})
  const feedback = el('p',{role:'status',class:'ren-feedback',hidden:true})
  const effects=el('input',{type:'checkbox',checked:preferences.lowEffects?.()??false,'aria-label':'Reduce visual effects'})
  effects.addEventListener('change',()=>{
    const persisted=preferences.setLowEffects?.(effects.checked)
    document.documentElement.classList.toggle('low-effects',effects.checked)
    if(persisted===false)report('Updated for this session. Local preferences could not be saved.',true)
  })
  let selected='',alive=true,queued=false,pending=null
  const page = el('section',{class:'ren-page ren-extensions'},
    el('header',{class:'ren-page-head'},
      el('div',{},heading,el('p',{class:'muted',text:'Local extensions from the reviewed catalog.'})),
      el('div',{class:'button-row'},modeLink(safeMode),control('Developer tools',()=>openDeveloper()))),
    safeMode?el('p',{class:'warning',role:'status',text:'Safe Mode is active. Extensions are disabled for this session and saved preferences are preserved.'}):null,
    feedback,
    el('label',{class:'module-switch'},effects,el('span',{text:'Reduce visual effects'})),
    el('div',{class:'ren-extension-grid'},
      el('section',{class:'ren-panel ren-module-browser'},
        el('div',{class:'ren-module-filters'},input,filter),
        count,list),
      detail))
  container.replaceChildren(page)

  function report(text,problem=false) {
    if (!alive) return
    feedback.hidden=false
    feedback.textContent=text
    feedback.classList.toggle('warning',problem)
  }
  function refreshSoon() {
    if (!alive||queued) return
    queued=true
    queueMicrotask(()=>{
      queued=false
      if(alive)draw()
    })
  }
  function toggle(module,enabled) {
    const ids = new Set(preferences.disabled())
    if (enabled) {ids.delete(module.id);host.enable(module.id)}
    else {ids.add(module.id);host.disable(module.id)}
    const stored = preferences.setDisabled([...ids])
    report(stored===false?'Updated for this session. Local preferences could not be saved.':(enabled?'Enabled ':'Disabled ')+module.name+'.',stored===false)
    draw()
  }
  async function activate(module,restart) {
    if(pending||safeMode||!module.enabled)return
    pending=module.id
    report((restart?'Reloading ':'Activating ')+module.name+'…')
    draw()
    try {
      if (restart) {host.disable(module.id);host.enable(module.id)}
      await host.activate(module.id)
      report('Activated '+module.name+'.')
    } catch(error) {report(error.message,true)}
    finally {pending=null;if(alive)draw()}
  }
  function detailFor(module,modules) {
    const {manifest}=module
    const previousOpen=Boolean(detail.querySelector('details[open]'))
    const enabled = el('input',{type:'checkbox',checked:module.enabled,disabled:safeMode||pending===module.id,
      'aria-label':'Enable '+module.name,'data-module-focus':'switch'})
    enabled.addEventListener('change',()=>toggle(module,enabled.checked))
    const timing = Number.isFinite(module.timing)?number.format(module.timing)+' ms':'Not measured'
    const dependencies = (manifest.dependencies??[]).map(id=>[id,false]).concat((manifest.optionalDependencies??[]).map(id=>[id,true]))
    const manifestView=el('details',{open:previousOpen},
      el('summary',{'data-module-focus':'manifest',text:'View manifest JSON'}),
      el('pre',{class:'ren-manifest',text:JSON.stringify(manifest,null,2)}))
    const grants=manifest.capabilities.map(capability=>{
      const granted=module.approved.includes(capability)
      return el('li',{},el('span',{text:capabilityLabel[capability]??capability}),
        el('small',{text:capability+' · '+(granted?'Granted':'Not granted')}))
    })
    const views=manifest.contributes.views.map(view=>el('li',{},
      control('Open '+view.title,()=>void openView(view.id),{disabled:!module.enabled,'data-module-focus':view.id}),
      el('small',{text:view.id+' · Dock: '+({left:'left',right:'right',center:'center',bottom:'bottom'}[view.dock]??view.dock)})))
    const commands=manifest.contributes.commands.map(command=>el('li',{},el('span',{text:command.title}),el('small',{text:command.id})))
    const depRows=dependencies.map(([id,optional])=>{
      const entry=modules.find(item=>item.id===id)
      return el('li',{},el('code',{text:id}),
        el('small',{text:(optional?'Optional':'Required')+' · '+(entry?status(entry.state):'Not in the catalog')}))
    })
    const work=(jobs?.list()??[]).filter(row=>row.owner===module.id)
    const reload=module.state==='active'||module.state==='failed'
    const parts=[
      el('header',{class:'ren-module-head'},el('div',{},el('h2',{text:module.name,tabindex:'-1'}),el('code',{text:module.id})),
        el('span',{class:'ren-status','data-state':module.state,text:status(module.state)})),
      el('dl',{class:'ren-module-meta'},...pair('Version',module.version),...pair('Extension API','v'+manifest.apiVersion),
        ...pair('Activation time',timing)),
      module.error?el('p',{class:'warning',text:module.error.code+' · '+module.error.message}):null,
      el('div',{class:'button-row ren-module-actions'},el('label',{class:'module-switch'},enabled,el('span',{text:'Enable extension'})),
        control(reload?'Reload extension':'Activate extension',()=>void activate(module,reload),{
          'data-module-focus':'activate',disabled:!module.enabled||pending===module.id||module.state==='activating'})),
      summary('Permissions',module.approved.length+' / '+manifest.capabilities.length+' permissions granted in the catalog.',lines(grants,'This extension requests no permissions.')),
      summary('Docked views',null,lines(views,'This extension has no custom views.')),
      summary('Contributed commands',null,lines(commands,'This extension contributes no commands.')),
      dependencies.length?summary('Dependencies',null,lines(depRows,'')):null,
      manifest.jobs?.length?summary('Background jobs',work.length+' jobs this session · '+work.filter(row=>row.status==='running'||row.status==='queued').length+' unfinished.',el('ul',{class:'ren-list'},...manifest.jobs.map(job=>el('li',{},el('code',{text:job}))))):null,
      manifestView]
    detail.replaceChildren(...parts.filter(Boolean))
  }
  function draw() {
    if(!alive)return
    const previous=document.activeElement
    const focusKey=previous?.dataset.moduleFocus
    const selectedState=filter.value
    const query=normalized(input.value.trim())
    const modules=host.modules()
    const visible=modules.filter(module=>{
      const matchState=selectedState==='all'||(selectedState==='enabled'?module.enabled:selectedState==='failed'?Boolean(module.error):module.state===selectedState)
      return matchState&&normalized(module.name+' '+module.id).includes(query)
    })
    if(!visible.some(module=>module.id===selected))selected=visible[0]?.id??''
    count.textContent=visible.length+' / '+modules.length+' extensions'
    list.replaceChildren(...visible.map(module=>{
      const item=control('',()=>{selected=module.id;draw()},{
        class:'ren-module-item','aria-current':selected===module.id?'true':null,'data-module-focus':module.id})
      item.append(el('strong',{text:module.name}),el('small',{text:module.version+' · '+status(module.state)}))
      return item
    }))
    if(!visible.length)list.append(el('p',{class:'muted',text:modules.length?'No matching extensions.':'The catalog has no extensions yet.'}))
    const module=visible.find(item=>item.id===selected)
    if(module)detailFor(module,modules)
    else detail.replaceChildren(el('p',{class:'muted',text:'Select an extension to see its details and permissions.'}))
    if(focusKey&&!previous.isConnected) {
      const next=[...page.querySelectorAll('[data-module-focus]')].find(node=>node.dataset.moduleFocus===focusKey)
      ;(next?.disabled?detail.querySelector('h2'):next)?.focus({preventScroll:true})
    }
  }
  input.addEventListener('input',draw)
  filter.addEventListener('change',draw)
  const subscription=host.subscribe(refreshSoon)
  draw()
  return ()=>{alive=false;subscription.dispose()}
}

