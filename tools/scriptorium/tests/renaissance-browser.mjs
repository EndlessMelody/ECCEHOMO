import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {cpus,totalmem} from 'node:os'
import {dependency} from './compat.mjs'

const loaded=await import(pathToFileURL(dependency('playwright')).href)
const playwright=loaded.default??loaded
const root=fileURLToPath(new URL('../',import.meta.url))
const result=resolve(root,'artifacts','renaissance-browser-'+Date.now())
await mkdir(resolve(result,'tmp'),{recursive:true})
process.env.TMP=process.env.TEMP=process.env.TMPDIR=resolve(result,'tmp')
const browser=await playwright.chromium.launchPersistentContext(resolve(result,'profile'),{
  executablePath:process.env.SCRIPTORIUM_BROWSER||undefined,headless:true,viewport:{width:1440,height:900},acceptDownloads:true,reducedMotion:'reduce'
})
const url=process.env.SCRIPTORIUM_URL??'http://127.0.0.1:5187'
const page=browser.pages()[0]
const errors=[],frames=[],perf={}
const monitor=tab=>tab.on('pageerror',error=>errors.push(error.message))
monitor(page)
await browser.tracing.start({screenshots:true,snapshots:true,sources:true})
const btn=(name,tab=page)=>tab.getByRole('button',{name,exact:true})
const rail=(id,tab=page)=>tab.locator('[data-desk-control="rail-'+id+'"]')
const heading=(name,tab=page)=>tab.getByRole('heading',{name,exact:true})
const cut=async(name,tab=page)=>{
  await tab.screenshot({path:resolve(result,name+'.png'),animations:'disabled'})
  frames.push({file:name+'.png',at:new Date().toISOString(),width:await tab.evaluate(()=>innerWidth),height:await tab.evaluate(()=>innerHeight)})
}
async function open(id,tab=page) {await rail(id,tab).click()}
async function palette(name,tab=page) {
  await tab.keyboard.press('Control+k')
  const modal=tab.locator('#dialog[open]')
  await modal.getByRole('searchbox').fill(name)
  await modal.getByRole('button',{name,exact:true}).click()
}
const graphFixture=count=>JSON.stringify({schema:1,seed:1,entry:'n0',assets:{},nodes:Object.fromEntries(Array.from({length:count},(_,i)=>['n'+i,
  i===count-1?{kind:'end'}:{kind:'line',speaker:'NAR',text:'Một câu tiếng Việt '+i,next:'n'+(i+1),background:null,actor:null,bgm:null,voice:null,video:null,cues:[]}]))})
async function measure(count) {
  const importStart=performance.now()
  await page.locator('#file').setInputFiles({name:'ren-'+count+'.json',mimeType:'application/json',buffer:Buffer.from(graphFixture(count))})
  await btn('Open project').click()
  await page.locator('#project').filter({hasText:'ren-'+count}).waitFor()
  const importMs=performance.now()-importStart
  const samples=await page.evaluate(async()=>{
    const search=document.querySelector('#search')
    const selection=[],typing=[],lookup=[]
    for(let i=0;i<7;i++){
      let started=performance.now()
      search.value='n'+i
      search.dispatchEvent(new InputEvent('input',{bubbles:true}))
      lookup.push(performance.now()-started)
      const row=[...document.querySelectorAll('[data-outline]')].find(item=>item.dataset.outline==='n'+i)
      started=performance.now()
      row.click()
      selection.push(performance.now()-started)
      const editor=document.querySelector('#inspector textarea[data-field=text]')
      started=performance.now()
      editor.value+=' x'
      editor.dispatchEvent(new InputEvent('input',{bubbles:true}))
      typing.push(performance.now()-started)
    }
    search.value=''
    search.dispatchEvent(new InputEvent('input',{bubbles:true}))
    const canvas=document.querySelector('.canvas-surface')
    const zoom=[]
    for(let i=0;i<5;i++){
      const started=performance.now()
      canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:i%2?80:-80,clientX:300,clientY:400,bubbles:true,cancelable:true}))
      await new Promise(requestAnimationFrame)
      zoom.push(performance.now()-started)
    }
    return {selection,typing,search:lookup,zoomFrame:zoom,edges:Number(canvas.dataset.visibleEdges)}
  })
  const begin=performance.now()
  await palette('Analyze routes')
  await page.locator('#extension-bottom [role=status]').filter({hasText:count+' reachable nodes'}).waitFor()
  const workerToViewMs=performance.now()-begin
  const surface=page.locator('.canvas-surface')
  const box=await surface.boundingBox()
  await surface.evaluate(element=>{
    window.renaissancePan=[]
    element.addEventListener('pointermove',event=>{
      if(event.buttons!==1)return
      const start=performance.now()
      requestAnimationFrame(()=>window.renaissancePan.push(performance.now()-start))
    })
  })
  await page.mouse.move(box.x+box.width*.52,box.y+box.height*.8)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width*.36,box.y+box.height*.83,{steps:6})
  await page.mouse.up()
  const panFrame=await page.evaluate(()=>window.renaissancePan)
  return {nodes:count,importMs,workerToViewMs,panFrame,...samples}
}

try {
  const initial=performance.now()
  await page.goto(url+'/')
  await page.locator('[data-outline="m0.0"]').waitFor()
  perf.startupMs=performance.now()-initial
  await open('hub')
  await heading('Project Hub').waitFor()
  await cut('01-project-hub')
  await page.locator('#hub-project-name').fill('Hồ sơ kiểm thử')
  await page.locator('[data-template=psychological]').click()
  await page.locator('#project').filter({hasText:'Hồ sơ kiểm thử'}).waitFor()
  await open('script')
  await page.locator('[data-outline="question"]').click()
  const writer=page.locator('#scene textarea[data-field=text]')
  const revised='Tiếng mưa nhỏ dần. '+('Tôi nhớ một lời hẹn bên hiên nhà. '.repeat(18))
  await writer.fill(revised)
  await cut('02-writing-workspace')
  const tabs=page.locator('#desk-tabs')
  const active=tabs.locator('[aria-selected=true]')
  await active.focus()
  await active.press('Shift+F10')
  await page.getByRole('menuitem',{name:'Pin tab',exact:true}).click()
  assert.equal(await tabs.locator('.is-pinned').count(),1)
  await open('graph')
  await btn('Fit graph').click()
  await cut('03-narrative-graph')
  await btn('Split editor').click()
  const split=page.locator('#split-scene textarea[data-field=text]')
  await split.waitFor()
  await page.locator('[data-outline="question"]').click()
  assert.equal(await split.inputValue(),revised)
  await split.fill('Một lời thoại được sửa từ vùng phụ.')
  assert.equal(await page.locator('#inspector textarea[data-field=text]').inputValue(),'Một lời thoại được sửa từ vùng phụ.')
  const divider=page.locator('#desk-splitter')
  const before=await divider.getAttribute('aria-valuenow')
  const resizeStart=performance.now()
  await divider.focus()
  await divider.press('ArrowRight')
  assert.notEqual(await divider.getAttribute('aria-valuenow'),before)
  perf.keyboardResizeMs=performance.now()-resizeStart
  await page.locator('#scene [data-node=question]').getByText('Một lời thoại được sửa từ vùng phụ.').waitFor()
  await btn('Fit graph').click()
  await cut('04-split-editor')
  await btn('Close split').click()
  await open('editorial')
  await page.locator('#scene .editorial-record').first().waitFor()
  assert.ok(await page.locator('#scene input').evaluateAll(nodes=>nodes.some(node=>node.value==='An')))
  await cut('05-character-fixture')
  await open('extensions')
  await page.getByRole('searchbox',{name:'Find extensions'}).waitFor()
  await cut('06-extension-manager')
  await page.getByRole('searchbox',{name:'Find extensions'}).fill('analyze')
  await page.locator('.ren-module-detail').getByText('scriptorium.routeProbe',{exact:true}).waitFor()
  const activation=performance.now()
  await btn('Activate extension').click()
  await btn('Reload extension').waitFor()
  perf.activateMs=performance.now()-activation
  const reload=performance.now()
  await btn('Reload extension').click()
  await page.locator('.ren-feedback').filter({hasText:'Activated'}).waitFor()
  perf.extensionReloadMs=performance.now()-reload
  await page.getByText('View manifest JSON',{exact:true}).click()
  await page.locator('#desk-page').evaluate(node=>{node.scrollTop=0})
  await cut('07-extension-details')
  await page.keyboard.press('Control+k')
  await page.locator('#dialog[open]').waitFor()
  await cut('08-command-palette')
  await page.keyboard.press('Escape')
  await open('developer')
  await page.getByRole('checkbox',{name:'Developer mode'}).waitFor()
  await cut('09-developer-tools')
  await page.getByRole('checkbox',{name:'Developer mode'}).check()
  await btn('Validate data').click()
  await cut('10-sdk-playground')
  await open('settings')
  await heading('Appearance').waitFor()
  await cut('11-settings')
  await btn('Component gallery').click()
  await heading('Component gallery').waitFor()
  await cut('19-component-gallery')
  await palette('Zen writing')
  assert.equal(await page.locator('#workspace').getAttribute('data-desk-mode'),'zen')
  await cut('12-zen')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#workspace').getAttribute('data-desk-mode'),'normal')
  const themeNames={parchment:'Parchment',obsidian:'Obsidian',vesper:'Vesper',summer:'Summer sky',relief:'Pastel relief',dusk:'Island dusk'}
  for(const [key,file] of [['parchment','13-parchment'],['obsidian','14-obsidian'],['vesper','15-vesper'],['relief','16-relief'],['dusk','17-dusk'],['summer','18-summer']]){
    await open('settings')
    await page.getByRole('button',{name:themeNames[key]+' theme',exact:true}).click()
    assert.equal(await page.locator('html').getAttribute('data-theme'),key)
    await open('graph')
    await btn('Fit graph').click()
    await cut(file)
  }

  // Fault is injected only for this browser page; the real audited registry stays unchanged.
  const failure=await browser.newPage()
  monitor(failure)
  await failure.route(url+'/src/extensions/route/entry.mjs',route=>route.fulfill({contentType:'text/javascript',body:"export function activate(){throw Error('Renaissance activation fixture')}"}))
  await failure.goto(url+'/')
  await open('extensions',failure)
  await failure.getByRole('searchbox',{name:'Find extensions'}).fill('analyze')
  await btn('Activate extension',failure).click()
  await failure.locator('.ren-module-detail').getByText(/Renaissance activation fixture/).waitFor()
  await cut('16-extension-failure',failure)
  await open('graph',failure)
  await failure.locator('.canvas-surface').waitFor()
  await failure.close()
  const safe=await browser.newPage()
  monitor(safe)
  await safe.goto(url+'/?safe=1')
  await open('extensions',safe)
  await safe.getByText(/Extensions are disabled/).waitFor()
  await cut('17-safe-mode',safe)
  await safe.close()

  const independent=process.env.SCRIPTORIUM_INDEPENDENT
  if(independent){
    const proof=await browser.newPage()
    monitor(proof)
    await proof.addInitScript(()=>{
      const original=IDBFactory.prototype.open
      IDBFactory.prototype.open=function(name,...args){return original.call(this,name+':b2-proof',...args)}
    })
    const catalog=await readFile(resolve(root,'src','extensions','catalog.mjs'),'utf8')
    await proof.route(url+'/src/extensions/catalog.mjs',route=>route.fulfill({contentType:'text/javascript',body:catalog+
      '\nimport {manifest as balance} from "/src/b2-proof/extension/manifest.mjs";\n'+
      'catalog.push({manifest:balance,approved:["narrative.read","jobs.run"],workers:{inventory:new URL("/src/b2-proof/extension/workers/inventory.mjs",import.meta.url)},load:()=>import("/src/b2-proof/extension/entry.mjs")});'}))
    await proof.route(url+'/src/b2-proof/**',async route=>{
      const path=new URL(route.request().url()).pathname.slice('/src/b2-proof/'.length)
      if(!/^(?:extension|sdk)\/[a-zA-Z0-9_/.-]+$/.test(path)||path.split('/').includes('..'))return route.abort()
      const kind={'.mjs':'text/javascript','.json':'application/json'}[extname(path)]
      if(!kind)return route.abort()
      try {await route.fulfill({contentType:kind,body:await readFile(resolve(independent,path))})}catch {await route.abort()}
    })
    // The kit's public fixture is deliberately reimported for an exact compatibility assertion.
    await proof.goto(url+'/')
    await proof.locator('#file').setInputFiles(resolve(root,'assets','sample.graph.json'))
    await btn('Open project',proof).click()
    await palette(process.env.SCRIPTORIUM_INDEPENDENT_COMMAND??'Tính tỷ lệ lời thoại',proof)
    await proof.getByText(/Tỷ lệ lời thoại: 67%/).waitFor()
    await cut('18-independent-consumer',proof)
    await proof.close()
  }
  for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[1280,720],[1024,768],[1152,720],[960,600],[720,450]]){
    await page.setViewportSize({width,height})
    await open('graph')
    await btn('Fit graph').click()
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await cut('layout-'+width+'x'+height)
  }
  await page.setViewportSize({width:1440,height:900})
  const workspaceSwitch=performance.now()
  await open('hub')
  await heading('Project Hub').waitFor()
  perf.workspaceSwitchMs=performance.now()-workspaceSwitch
  await page.locator('#hub-project-name').fill('Hồ sơ thứ hai')
  await page.locator('[data-template=linear]').click()
  await page.locator('#project').filter({hasText:'Hồ sơ thứ hai'}).waitFor()
  await open('hub')
  const projectStart=performance.now()
  await page.getByRole('button',{name:'Open Hồ sơ kiểm thử',exact:true}).click()
  await page.locator('#project').filter({hasText:'Hồ sơ kiểm thử'}).waitFor()
  perf.reopenProjectMs=performance.now()-projectStart
  await page.locator('[data-outline=question]').click()
  assert.equal(await page.locator('#inspector textarea[data-field=text]').inputValue(),'Một lời thoại được sửa từ vùng phụ.')
  const older=await page.evaluate(async()=>{
    const {openLibrary}=await import('/src/library/storage.mjs')
    const library=await openLibrary()
    try {
      const now=await library.read()
      const prior=structuredClone(now.project)
      prior.title='Bản nhập cũ'
      prior.graph.nodes.question.text='Lời thoại của bản cũ.'
      return {id:now.project.studioId,text:JSON.stringify(prior)}
    } finally {library.close()}
  })
  await page.locator('#file').setInputFiles({name:'old.scriptorium.json',mimeType:'application/json',buffer:Buffer.from(older.text)})
  await btn('Open project').click()
  await page.locator('#project').filter({hasText:'Bản nhập cũ'}).waitFor()
  await page.locator('#save-state').filter({hasText:/^● Saved/}).waitFor()
  const portableProof=await page.evaluate(async id=>{
    const {openLibrary}=await import('/src/library/storage.mjs')
    const library=await openLibrary()
    try {
      const active=await library.read()
      const archived=await library.readProject(id)
      return {differentId:active.project.studioId!==id,prior:active.previous,text:archived.project.graph.nodes.question.text}
    } finally {library.close()}
  },older.id)
  assert.deepEqual(portableProof,{differentId:true,prior:null,text:'Một lời thoại được sửa từ vùng phụ.'})
  await open('hub')
  await page.getByRole('button',{name:'Open Hồ sơ kiểm thử',exact:true}).click()
  await page.locator('#project').filter({hasText:'Hồ sơ kiểm thử'}).waitFor()
  const memory=await browser.newCDPSession(page)
  async function heap(){
    await memory.send('HeapProfiler.collectGarbage')
    const result=await memory.send('Runtime.getHeapUsage')
    return result.usedSize
  }
  const beforeHeap=await heap()
  for(let cycle=0;cycle<10;cycle++){await open('settings');await heading('Appearance').waitFor();await open('graph')}
  perf.heapBytes={before:beforeHeap,afterTenSwitches:await heap()}
  await memory.detach()
  perf.stress=[]
  for(const count of [100,500,2000,5000]) perf.stress.push(await measure(count))
  const archiveProof=await page.evaluate(async()=>{
    const {openLibrary}=await import('/src/library/storage.mjs')
    const shelf=await openLibrary('renaissance-storage-browser-test')
    try {
      const project={title:'First',studioId:'first',graph:{nodes:{}}}
      const first=await shelf.save('active',0,project)
      const second=await shelf.activate(first.revision,{...project,studioId:'second',title:'Second'})
      const archived=await shelf.readProject('first')
      assertInside(archived.project.title==='First')
      function assertInside(test){if(!test)throw Error('Archive fixture mismatch')}
      let stale=false
      try {await shelf.activate(first.revision,project)}catch(error){stale=error.name==='ConflictError'}
      const rows=await shelf.listProjects()
      return {stale,revision:second.revision,rows:rows.map(row=>row.title)}
    } finally {shelf.close()}
  })
  assert.deepEqual(archiveProof,{stale:true,revision:2,rows:['Second','First']})
  await page.locator('#save-state').filter({hasText:/^● Saved/}).waitFor()
  await page.evaluate(()=>{
    for(const key of Object.keys(localStorage))if(key.startsWith('eccehomo:scriptorium:v1:desk:')) localStorage.setItem(key,'broken')
  })
  const recovery=performance.now()
  await page.reload()
  await page.locator('[data-outline]').first().waitFor()
  perf.draftRecoveryMs=performance.now()-recovery
  assert.deepEqual(errors,[])
  console.log('PASS Renaissance browser, theme/dock workflows, project archive, failure recovery and stress.')
} finally {
  await browser.tracing.stop({path:resolve(result,'trace.zip')})
  await writeFile(resolve(result,'frames.json'),JSON.stringify(frames,null,2))
  await writeFile(resolve(result,'performance.json'),JSON.stringify({cpu:cpus()[0]?.model,memory:totalmem(),
    userAgent:await page.evaluate(()=>navigator.userAgent).catch(()=>null),perf,errors},null,2))
  await browser.close()
  console.log('Renaissance evidence:',result)
}
