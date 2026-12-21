/** Composition for the optional extension docks and developer tools. */
export function createWorkbench({by,el,button,dialog,note,workspace,host,jobs,preferences,locate,project}) {
  let active, generation=0, queued=false, rendering=0, pendingRender=false
  const safe=new URLSearchParams(location.search).get('safe')==='1'
  const fail=error=>note('Extension: '+error.message)
  const list=()=>host.views().filter(view=>view.enabled)

  function later() {
    if(rendering) {pendingRender=true;return}
    if(queued)return
    queued=true
    queueMicrotask(()=>{
      queued=false
      if(active)void refresh()
    })
  }

  async function refresh(focus=false) {
    const expected=++generation
    const id=active
    const view=list().find(item=>item.id===id)
    if(!view) {
      if(active)close(false)
      return
    }
    rendering++
    try {
      const model=await host.openView(id)
      if(expected!==generation||id!==active)return
      const previous=document.activeElement
      const key=previous?.dataset.viewControl
      const dock=workspace.mountView(id,view.dock)
      const heading=el('h2',{tabindex:'-1',text:view.title})
      const head=el('div',{class:'extension-heading'},heading,
        button('Layout',workspace.configure,{'data-view-control':'layout'}),
        button('Close extension panel',()=>close(),{'data-view-control':'close'}))
      const content=el('div',{class:'extension-body'},el('p',{role:'status',text:model.text??''}),
        el('div',{class:'extension-actions'},...(model.actions??[]).map(action=>button(action.title,()=>void execute(action.command),{'data-view-control':action.command}))),
        el('div',{class:'extension-rows'},...(model.rows??[]).map((row,index)=>row.node?
          button(row.label+' · '+(row.detail??row.node),()=>locate(row.node,row.field),{'data-view-control':'row-'+index}):
          el('p',{text:row.label+(row.detail?' · '+row.detail:'')}))))
      dock.replaceChildren(head,content)
      if(focus)heading.focus({preventScroll:true})
      else if(key && !previous.isConnected) [...dock.querySelectorAll('[data-view-control]')].find(control=>control.dataset.viewControl===key)?.focus({preventScroll:true})
    } catch(error) {
      if(expected===generation && id===active) {close();fail(error)}
    } finally {
      rendering--
      if(!rendering&&pendingRender) {pendingRender=false;if(active)later()}
    }
  }
  function suspend() {generation++;active=undefined;pendingRender=false}
  function close(focus=true) {
    suspend()
    workspace.closeView(focus)
  }
  async function open(id) {
    active=id
    await refresh(true)
  }
  async function execute(id) {
    try {
      const linked=list().find(view=>view.moduleId===host.commands().find(command=>command.id===id)?.moduleId)
      if(linked&&!active)await open(linked.id)
      const result=await host.execute(id)
      if(typeof result==='string')note(result)
      if(host.proposals().length&&id.endsWith('.run'))showProposals()
    } catch(error) {fail(error)}
    later()
  }
  function showProposals() {
    const proposals=host.proposals()
    const graph=project().graph
    const rows=proposals.map(proposal=>el('section',{class:'editorial-record'},
      el('h3',{text:proposal.title}),el('p',{text:proposal.owner+' · content revision '+proposal.run.contentVersion}),
      ...proposal.edits.map(edit=>{
        const node=Object.hasOwn(graph.nodes,edit.node)?graph.nodes[edit.node]:null
        const before=edit.kind==='setLine'?node?.[edit.field]:edit.optionId?
          node?.options?.find(option=>option.id===edit.optionId)?.next:node?.next
        return el('div',{class:'proposal-diff'},el('strong',{text:edit.node+' · '+(edit.field??edit.optionId??'next')}),
          el('del',{text:String(before??'')}),el('ins',{text:String(edit.value??edit.target)}))
      }),
      button('Apply proposal',()=>{
        try {host.accept(proposal.id);by('dialog').close();note('Proposal applied as one undoable edit.')}
        catch(error){fail(error);showProposals()}
      },{class:'primary'})))
    dialog('Review proposals',...(rows.length?rows:[el('p',{text:'No valid proposal for the current revision.'})]))
  }
  function showDeveloper() {
    const table=el('div',{class:'developer-data'})
    function draw() {
      const rows=jobs.list()
      const queue=rows.filter(row=>row.status==='queued').length
      const running=rows.filter(row=>row.status==='running').length
      table.replaceChildren(el('p',{text:'Queued '+queue+' · running '+running+' · content revision '+project().version}),
        ...host.modules().map(module=>el('p',{text:module.name+' · '+module.state+(typeof module.timing==='number'?' · '+module.timing.toFixed(1)+' ms':'')})),
        ...rows.slice(-12).reverse().map(row=>el('p',{text:row.owner+' · '+row.status+(row.elapsedMs===null?'':' · '+Number(row.elapsedMs).toFixed(1)+' ms')})))
    }
    draw()
    const tick=setInterval(()=>{if(!table.isConnected)clearInterval(tick);else draw()},300)
    dialog('Jobs and timings',table)
  }
  function showModules() {
    const effects=el('input',{type:'checkbox',checked:preferences.lowEffects()})
    effects.addEventListener('change',()=>{preferences.setLowEffects(effects.checked);document.documentElement.classList.toggle('low-effects',effects.checked)})
    dialog('Extensions',
      el('p',{text:safe?'Safe Mode has disabled all optional extensions.':'These extensions are listed in the reviewed catalog.'}),
      ...host.modules().map(module=>{
        const enabled=el('input',{type:'checkbox',checked:module.enabled,disabled:safe,'aria-label':'Enable '+module.name})
        const views=module.manifest.contributes.views.map(view=>button('Open '+view.title,()=>{by('dialog').close();void open(view.id)},{disabled:!module.enabled}))
        enabled.addEventListener('change',()=>{
          const now=new Set(preferences.disabled())
          if(enabled.checked){now.delete(module.id);host.enable(module.id)}
          else {now.add(module.id);host.disable(module.id)}
          preferences.setDisabled([...now]);for(const control of views)control.disabled=!enabled.checked;later()
        })
        return el('section',{class:'editorial-record'},el('label',{class:'module-switch'},enabled,el('strong',{text:module.name})),
          el('small',{text:module.id+' · '+module.version+' · '+module.state}),
          module.error?el('p',{class:'warning',text:module.error.message}):null,
          ...views)
      }),
      el('label',{class:'module-switch'},effects,el('span',{text:'Reduce visual effects'})),
      button('Jobs and timings',showDeveloper),
      el('a',{href:safe?'/':'/?safe=1',target:'_blank',rel:'noopener',text:safe?'Open regular mode':'Open Safe Mode'}))
  }
  return {open,close,suspend,execute,later,showModules,showDeveloper,showProposals,views:list}
}
