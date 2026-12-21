import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {cpus,totalmem,platform,release} from 'node:os'
import {dependency,hasPin,pinnedParser} from './compat.mjs'
import {validate} from '../src/domain/validate.mjs'

const playwright=await import(pathToFileURL(dependency('playwright')).href)
const {chromium}=playwright.default ?? playwright
const location=fileURLToPath(new URL('../artifacts/',import.meta.url))
const run=resolve(location,'browser-'+Date.now())
await mkdir(run,{recursive:true})
const base=process.env.SCRIPTORIUM_URL??'http://127.0.0.1:5187'
const tmp=resolve(run,'tmp')
await mkdir(tmp)
process.env.TMP=tmp
process.env.TEMP=tmp
process.env.TMPDIR=tmp
const context=await chromium.launchPersistentContext(resolve(run,'profile'),{
  executablePath:process.env.SCRIPTORIUM_BROWSER || undefined, headless:true,viewport:{width:1440,height:900},acceptDownloads:true
})
await context.tracing.start({screenshots:true,snapshots:true,sources:true})
const page=context.pages()[0]
const failures=[]
const frames=[]
page.on('pageerror',error=>failures.push(error.stack))
const capture=async name=>{
  await page.screenshot({path:resolve(run,name+'.png'),animations:'disabled'})
  frames.push({frame:name+'.png',at:new Date().toISOString()})
}
const top=(id)=>page.locator('#'+id)
const button=(name)=>page.getByRole('button',{name,exact:true})
const choose=(id,target=page)=>target.locator('[data-outline='+JSON.stringify(id)+']').click()
const dialog=()=>page.locator('dialog[open]')
const clicks=async(...names)=>{for(const name of names)await button(name).click()}
const waitText=(locator,needle)=>locator.filter({hasText:needle}).waitFor()
try {
  await page.goto(base)
  assert.equal(await page.title(),'Scriptorium')
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  await waitText(top('project'),'The Brass Key')
  await page.locator('[data-node="end"]').waitFor()
  await capture('01-populated-graph')
  const surface=page.locator('.canvas-surface')
  await surface.evaluate(element=>{element.dataset.selectionProbe='retained'})
  const q0=page.locator('[data-node="q0"] .node-pick')
  await q0.focus()
  await q0.press('Enter')
  assert.equal(await q0.getAttribute('aria-pressed'),'true')
  assert.equal(await q0.evaluate(element=>document.activeElement===element),true)
  assert.equal(await surface.getAttribute('data-selection-probe'),'retained')
  assert.equal(await surface.locator('.wire.active').count(),3)
  assert.equal(await surface.locator('.mini-selected').count(),1)
  await page.locator('[data-node="m0.0"] .node-pick').click({modifiers:['Shift']})
  assert.equal(await surface.locator('.node-card.selected').count(),2)
  await page.locator('[data-node="m0.0"] .node-pick').click()
  assert.equal(await q0.getAttribute('aria-pressed'),'false')
  assert.equal(await surface.getAttribute('data-selection-probe'),'retained')
  const handle=page.locator('[data-node="q0"] [data-port="1"]')
  await handle.focus()
  await handle.press('Enter')
  assert.equal(await page.locator('.canvas-surface').getAttribute('aria-label'),'Choose target node for q0')
  await handle.press('Escape')
  assert.equal(await page.locator('.canvas-surface').getAttribute('aria-label'),'Node graph')
  const port=await handle.boundingBox()
  const target=await page.locator('[data-node="a0.0"]').boundingBox()
  await page.mouse.move(port.x+port.width/2,port.y+port.height/2)
  await page.mouse.down()
  await page.mouse.move(target.x+target.width/3,target.y+target.height/2,{steps:7})
  await capture('01a-drag-port')
  await page.mouse.up()
  await choose('q0')
  assert.equal(await page.locator('#inspector [data-field="options.1.next"]').inputValue(),'a0.0')
  await top('undo').click()
  assert.equal(await page.locator('#inspector [data-field="options.1.next"]').inputValue(),'b0.0')
  const outlineKey=page.locator('[data-outline="q0"]')
  await outlineKey.focus()
  await outlineKey.press('Enter')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.outline),'q0')
  await page.keyboard.press('Control+k')
  await dialog().getByRole('searchbox',{name:'Find commands'}).waitFor()
  await page.keyboard.press('Escape')
  const splitter=page.locator('[data-side=left]')
  const split=await splitter.boundingBox()
  await page.mouse.move(split.x+2,split.y+70)
  await page.mouse.down()
  await page.mouse.move(split.x+34,split.y+70,{steps:6})
  await capture('01b-resize-panel')
  await page.mouse.up()
  assert.ok((await top('outline-panel').boundingBox()).width>240)
  await top('add').click()
  await dialog().getByRole('button',{name:'Dialogue',exact:true}).click()
  await waitText(page.locator('.inspector-title'),'line-1')
  await capture('02-created')
  const targetField=page.locator('#inspector [data-field="next"]')
  await targetField.focus()
  await targetField.selectOption('end')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.field),'next')
  await capture('03-connected')
  const line='Ở hành lang, Eliora nghe tiếng gió. '.repeat(42)+'Viê\u0323t.'
  await surface.evaluate(element=>{element.dataset.selectionProbe='editing'})
  await page.locator('#inspector [data-field="text"]').fill(line)
  await waitText(page.locator('[data-node="line-1"] .node-excerpt'),line.slice(0,30))
  await top('validate').click()
  await page.locator('#diagnostics').getByRole('button',{name:'Close'}).click()
  assert.equal(await surface.getAttribute('data-selection-probe'),'editing')
  await clicks('Script')
  await capture('04-edited-script')
  assert.equal(await page.locator('#scene [data-field="text"]').inputValue(),line)
  await button('Play from here').click()
  await waitText(page.locator('.player-line'),line.slice(0,24))
  await capture('05-preview-edit')
  await top('undo').click()
  await clicks('Graph')
  await waitText(page.locator('.inspector-title'),'line-1')
  assert.equal(await page.locator('#inspector [data-field=text]').inputValue(),'')
  await capture('06-undone')
  await top('redo').click()
  assert.equal(await page.locator('#inspector [data-field=text]').inputValue(),line)
  await top('validate').click()
  await page.locator('.issue.error',{hasText:'line-1'}).first().click()
  await capture('07-error-deep-link')
  await button('Close').click()
  await choose('m1.0')
  await page.locator('#inspector [data-field="next"]').selectOption('line-1')
  const saved=top('save-state')
  await waitText(saved,/^● Saved/)
  const before=await page.evaluate(async()=>{
    const {openLibrary}=await import('/src/library/storage.mjs')
    const db=await openLibrary()
    const record=await db.read()
    db.close()
    return record
  })
  assert.equal(before.project.graph.nodes['line-1'].text,line)
  await page.reload()
  await waitText(saved,/^● Saved/)
  assert.equal(await page.locator('[data-outline="line-1"]').count(),1)
  await top('play').click()
  await clicks('Continue','Leave the key on the altar.','Continue','Keep as Run A','Restart','Continue','Keep the key.','Continue')
  await waitText(page.locator('.comparison'),'Compare at m1.0')
  await capture('08-split-preview')
  await page.getByText('Inventory and knowledge simulation',{exact:true}).click()
  await waitText(page.locator('.player details'),'The Brass Key · Yes')
  await clicks('Save playtest checkpoint','Continue','Continue')
  await waitText(page.locator('.player-line'),'Ending reached')
  await top('export').click()
  await capture('09-export-confirmation')
  const filePromise=page.waitForEvent('download')
  await dialog().getByRole('button',{name:'Download runtime graph'}).click()
  const file=await filePromise
  const graphPath=resolve(run,'verified-export.graph.json')
  await file.saveAs(graphPath)
  const exported=JSON.parse(await readFile(graphPath,'utf8'))
  assert.equal(exported.nodes['line-1'].text,line)
  assert.equal(exported.nodes['m1.0'].next,'line-1')
  assert.equal(exported.layout,undefined)
  assert.equal(validate(exported).issues.filter(issue=>issue.severity==='error').length,0)
  if(hasPin)assert.deepEqual((await pinnedParser()).parseGraph(exported),exported)
  await top('export').click()
  const portablePromise=page.waitForEvent('download')
  await dialog().getByRole('button',{name:'Download project'}).click()
  const portablePath=resolve(run,'verified-export.scriptorium.json')
  await (await portablePromise).saveAs(portablePath)
  assert.equal(JSON.parse(await readFile(portablePath,'utf8')).layout['line-1'].y>0,true)
  await dialog().getByRole('button',{name:'Close'}).click()

  const peer=await context.newPage()
  await peer.goto(base)
  await waitText(peer.locator('#save-state'),/^● Saved/)
  await choose('line-1',peer)
  await choose('line-1')
  await page.locator('#inspector [data-field="text"]').fill('Bản đã lưu ở tab đầu.')
  await waitText(saved,/^● Saved/)
  await peer.locator('#inspector [data-field="text"]').fill('Bản cục bộ ở tab thứ hai.')
  await waitText(peer.locator('#save-state'),'Save conflict')
  await peer.locator('#project').click()
  await peer.getByRole('button',{name:'Load saved revision',exact:true}).click()
  await peer.getByRole('button',{name:'Load revision',exact:true}).click()
  await waitText(peer.locator('#save-state'),/^● Saved/)
  await choose('line-1',peer)
  assert.equal(await peer.locator('#inspector [data-field="text"]').inputValue(),'Bản đã lưu ở tab đầu.')
  await peer.close()
  await top('project').click()
  await dialog().getByRole('button',{name:'Restore previous revision',exact:true}).click()
  await dialog().getByRole('button',{name:'Restore',exact:true}).click()
  await choose('line-1')
  assert.equal(await page.locator('#inspector [data-field="text"]').inputValue(),line)
  await top('undo').click()
  assert.equal(await page.locator('#inspector [data-field="text"]').inputValue(),'Bản đã lưu ở tab đầu.')
  await waitText(saved,/^● Saved/)

  const durability=await page.evaluate(async()=>{
    const {openLibrary}=await import('/src/library/storage.mjs')
    const db=await openLibrary('eccehomo:scriptorium:v1:disposable')
    const saved=await db.save('x',0,{name:'A'})
    const original=IDBObjectStore.prototype.put
    const errors=[]
    try {
      IDBObjectStore.prototype.put=function(){throw new DOMException('simulated','QuotaExceededError')}
      try {await db.save('x',saved.revision,{name:'B'})}catch(error){errors.push(error.name)}
      IDBObjectStore.prototype.put=function(...args){const request=original.apply(this,args);this.transaction.abort();return request}
      try {await db.save('x',saved.revision,{name:'C'})}catch(error){errors.push(error.name)}
    } finally {IDBObjectStore.prototype.put=original}
    const survived=await db.read('x')
    const retried=await db.save('x',saved.revision,{name:'D'})
    db.close()
    return {errors,survived:survived.project.name,previous:retried.previous.project.name,next:retried.project.name}
  })
  assert.deepEqual(durability,{errors:['QuotaExceededError','AbortError'],survived:'A',previous:'A',next:'D'})

  await page.locator('#file').setInputFiles(graphPath)
  await dialog().getByRole('button',{name:'Open project'}).click()
  await waitText(top('project'),'verified-export.graph')
  await page.locator('#file').setInputFiles(portablePath)
  await dialog().getByRole('button',{name:'Open project'}).click()
  await waitText(top('project'),'The Brass Key')
  await page.locator('#file').setInputFiles({name:'duplicate.json',mimeType:'application/json',buffer:Buffer.from('{"key":1,"key":2}')})
  await waitText(dialog(),'Duplicate JSON key')
  await dialog().getByRole('button',{name:'Close'}).click()
  await choose('m1.0')
  await page.setViewportSize({width:1024,height:720})
  await top('toggle-inspector').click()
  if(!await page.locator('#inspector').isVisible())await top('toggle-inspector').click()
  await page.locator('#inspector').waitFor()
  const activeBox=await page.locator('[data-node="m1.0"]').boundingBox()
  assert.ok(activeBox.x+activeBox.width<(await page.locator('#inspector').boundingBox()).x)
  await capture('10-inspector-1024')
  await page.setViewportSize({width:390,height:844})
  const mobile=page.locator('#inspector')
  if(await mobile.isVisible())await page.locator('#toggle-inspector').click()
  await page.locator('#search').fill('b0.0')
  await page.locator('#search').press('Enter')
  await waitText(page.locator('#outline'),'b0.0')
  await capture('11-narrow-outline')
  await page.locator('#search').fill('')
  await page.setViewportSize({width:1440,height:900})

  const stress=[]
  for(const count of [100,500,2000]) {
    const payload=await page.evaluate(count=>{
      const nodes={}
      for(let i=0;i<count;i++)nodes['n'+i]=i===count-1?{kind:'end'}:
        {kind:'line',speaker:'NAR',text:'Lời thoại kiểm tra '+i,next:'n'+(i+1),background:null,actor:null,bgm:null,voice:null,video:null,cues:[]}
      return JSON.stringify({schema:1,seed:0,entry:'n0',assets:{},nodes})
    },count)
    const samples=await page.evaluate(async raw=>{
      const {importProject}=await import('/src/domain/project.mjs')
      const {validate}=await import('/src/domain/validate.mjs')
      const sample={importMs:[],validateMs:[]}
      for(let i=0;i<9;i++){
        const start=performance.now(),project=importProject(raw,'stress.json'),imported=performance.now()
        const result=validate(project.graph)
        if(result.count!==1n)throw Error('Invalid stress graph')
        sample.importMs.push(imported-start);sample.validateMs.push(performance.now()-imported)
      }
      return sample
    },payload)
    await page.locator('#file').setInputFiles({name:'stress-'+count+'.json',mimeType:'application/json',buffer:Buffer.from(payload)})
    await dialog().getByRole('button',{name:'Open project'}).click()
    await waitText(top('project'),'stress-'+count)
    const ui=await page.evaluate(async()=>{
      const samples={selectionMs:[],typingMs:[],panToFrameMs:[]}
      for(let i=0;i<5;i++){
        let t=performance.now()
        document.querySelector('[data-outline=n'+i+']').click()
        samples.selectionMs.push(performance.now()-t)
        const edit=document.querySelector('#inspector [data-field=text]')
        t=performance.now();edit.value+='x';edit.dispatchEvent(new InputEvent('input',{bubbles:true,data:'x'}))
        samples.typingMs.push(performance.now()-t)
      }
      for(let i=0;i<5;i++){
        const surface=document.querySelector('.canvas-surface')
        const rect=surface.getBoundingClientRect()
        const t=performance.now()
        surface.dispatchEvent(new WheelEvent('wheel',{deltaY:i%2?100:-100,clientX:rect.x+200,clientY:rect.y+260,cancelable:true}))
        await new Promise(requestAnimationFrame)
        samples.panToFrameMs.push(performance.now()-t)
      }
      return {...samples,visibleCards:Number(document.querySelector('.canvas-surface').dataset.visibleCards),
        visibleEdges:Number(document.querySelector('.canvas-surface').dataset.visibleEdges)}
    })
    const pan=await page.evaluate(()=>{
      const values=[]
      document.addEventListener('pointermove',event=>{
        if (event.buttons!==1 || !event.target.closest('.canvas-surface'))return
        const start=performance.now()
        requestAnimationFrame(()=>values.push(performance.now()-start))
      })
      window.scriptoriumPanSamples=values
      return true
    })
    assert.equal(pan,true)
    const box=await page.locator('.canvas-surface').boundingBox()
    await page.mouse.move(box.x+box.width*.4,box.y+box.height*.75)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*.55,box.y+box.height*.70,{steps:10})
    await page.mouse.up()
    const panToFrameMs=await page.evaluate(()=>window.scriptoriumPanSamples)
    assert.ok(panToFrameMs.length>=5)
    stress.push({nodes:count,samples,ui:{...ui,zoomToFrameMs:ui.panToFrameMs,panToFrameMs}})
  }
  await writeFile(resolve(run,'performance.json'),JSON.stringify({hardware:{cpu:cpus()[0].model,logical:cpus().length,bytes:totalmem(),os:platform()+' '+release()},
    browser:await page.evaluate(()=>navigator.userAgent),stress,note:'Selection/typing measure synchronous handlers. Pointer pan and wheel zoom measure time from event dispatch to animation frame. UI event timings exclude autosave and debounced validation.'},null,2))
  assert.deepEqual(failures,[])
  console.log('PASS browser writer journey, diagnostics, preview, import/export, recovery, conflicts, simulated quota/abort, stress.')
} finally {
  await context.tracing.stop({path:resolve(run,'trace.zip')})
  await writeFile(resolve(run,'frames.json'),JSON.stringify(frames,null,2))
  await writeFile(resolve(run,'page-errors.json'),JSON.stringify(failures,null,2))
  await context.close()
  console.log('Evidence: '+run)
}
