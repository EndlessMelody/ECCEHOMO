import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {cpus,totalmem} from 'node:os'
import {dependency} from './compat.mjs'

const {default:playwright}=await import(pathToFileURL(dependency('playwright')).href)
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'artifacts','foundation-browser-'+Date.now())
const tmp=resolve(out,'tmp')
await mkdir(tmp,{recursive:true})
process.env.TMP=process.env.TEMP=process.env.TMPDIR=tmp
const context=await playwright.chromium.launchPersistentContext(resolve(out,'profile'),{
  executablePath:process.env.SCRIPTORIUM_BROWSER||undefined,headless:true,viewport:{width:1440,height:900},acceptDownloads:true,reducedMotion:'reduce'
})
const base=process.env.SCRIPTORIUM_URL??'http://127.0.0.1:5187'
const page=context.pages()[0]
const failures=[],frames=[],perf=[]
const watch=tab=>tab.on('pageerror',error=>failures.push(error.stack))
watch(page)
const capture=async(name,tab=page)=>{
  await tab.screenshot({path:resolve(out,name+'.png'),animations:'disabled'})
  frames.push({image:name+'.png',at:new Date().toISOString(),status:await tab.locator('[role=status]').allTextContents()})
}
const btn=(name,tab=page)=>tab.getByRole('button',{name,exact:true})
const wait=(locator,text)=>locator.filter({hasText:text}).waitFor({timeout:7000})
const palette=async(name,tab=page)=>{
  await tab.keyboard.press('Control+k')
  const dialog=tab.locator('#dialog[open]')
  await dialog.getByRole('searchbox').fill(name)
  await dialog.getByRole('button',{name,exact:true}).click()
}
const boot=async(tab,path='/')=>{
  const started=performance.now()
  await tab.goto(base+path)
  await tab.locator('[data-outline]').first().waitFor()
  return performance.now()-started
}
async function measureUI(tab,count) {
  const samples=await tab.evaluate(()=>{
    const selection=[],typing=[],search=[]
    const q=document.querySelector('#search')
    for(let i=0;i<5;i++){
      let start=performance.now()
      q.value='n'+i
      q.dispatchEvent(new InputEvent('input',{bubbles:true}))
      search.push(performance.now()-start)
      const row=[...document.querySelectorAll('[data-outline]')].find(row=>row.dataset.outline==='n'+i)
      start=performance.now()
      row.click()
      selection.push(performance.now()-start)
      const editor=document.querySelector('#inspector [data-field=text]')
      start=performance.now()
      editor.value+='x'
      editor.dispatchEvent(new InputEvent('input',{bubbles:true,data:'x'}))
      typing.push(performance.now()-start)
    }
    q.value=''
    q.dispatchEvent(new InputEvent('input',{bubbles:true}))
    return {selection,typing,search,visibleEdges:Number(document.querySelector('.canvas-surface')?.dataset.visibleEdges??0)}
  })
  return {nodes:count,...samples}
}
const graphFixture=count=>JSON.stringify({schema:1,seed:1,entry:'n0',assets:{},nodes:Object.fromEntries(Array.from({length:count},(_,i)=>['n'+i,
  i===count-1?{kind:'end'}:{kind:'line',speaker:'NAR',text:'Dòng thử '+i,next:'n'+(i+1),background:null,actor:null,bgm:null,voice:null,video:null,cues:[]}]))})
async function importStress(tab,count) {
  await tab.locator('#file').setInputFiles({name:'stress-'+count+'.json',mimeType:'application/json',buffer:Buffer.from(graphFixture(count))})
  await tab.locator('#dialog').getByRole('button',{name:/^(Open project|Mở hồ sơ)$/}).click()
  await wait(tab.locator('#project'),'stress-'+count)
}
await context.tracing.start({screenshots:true,snapshots:true,sources:true})
try {
  const before=await context.newPage()
  watch(before)
  const prior=process.env.SCRIPTORIUM_BASELINE_COPY
  let beforeAvailable=Boolean(prior)
  if(prior)try {await readFile(resolve(prior,'index.html'))}catch{beforeAvailable=false}
  if(beforeAvailable) {
    // Route only this disposable tab to the prior verified package's bytes.
    await before.route(base+'/**',async route=>{
      const path=new URL(route.request().url()).pathname
      const file=path==='/'?'index.html':path.slice(1)
      if(!/^(?:index\.html|(?:src|assets)\/[a-zA-Z0-9_.\/-]+)$/.test(file)||file.split('/').includes('..'))return route.abort()
      const kind={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json'}[extname(file)]
      try{await route.fulfill({body:await readFile(resolve(prior,file)),contentType:kind+'; charset=utf-8'})}catch{await route.abort()}
    })
    await before.setViewportSize({width:1440,height:900})
    perf.push({phase:'baseline-startup',ms:await boot(before)})
    await capture('before-1440',before)
    await before.setViewportSize({width:1280,height:720})
    await capture('before-1280',before)
    for(const count of [100,500,2000]){
      await importStress(before,count)
      perf.push({phase:'baseline',...await measureUI(before,count)})
    }
    // Save only profile-local test state; reset to the sample before exercising the new host.
    await before.evaluate(async()=>{
      const {openLibrary}=await import('/src/library/storage.mjs')
      const db=await openLibrary()
      const sample=await db.read()
      db.close()
      return sample?.revision
    })
  }
  await before.close()
  // The baseline only used a disposable profile. Clear its test graph before final runs.
  await page.goto(base+'/assets/sample.graph.json')
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.deleteDatabase('eccehomo:scriptorium:v1')
    request.onsuccess=()=>resolve()
    request.onerror=()=>reject(request.error)
  }))
  perf.push({phase:'foundation-startup',ms:await boot(page)})
  await capture('after-1440')
  await page.setViewportSize({width:1280,height:720})
  await capture('after-1280')
  await page.setViewportSize({width:1440,height:900})
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(entry=>entry.name.includes('/route/entry.mjs'))),false)
  await page.keyboard.press('Control+k')
  await page.locator('#dialog').getByRole('searchbox').fill('Analyze routes')
  await capture('01-palette')
  const initial=performance.now()
  await btn('Analyze routes').click()
  const bottom=page.locator('#extension-bottom')
  await wait(bottom,'6 reachable nodes')
  await wait(bottom,'2 paths')
  perf.push({phase:'first-activation-and-route',ms:performance.now()-initial})
  await capture('02-active-worker-results')
  await bottom.getByRole('button',{name:'Layout',exact:true}).click()
  await page.getByLabel('Current panel position').selectOption('left')
  await btn('Apply').click()
  await wait(page.locator('#extension-left'),'6 reachable nodes')
  await page.locator('#extension-left').getByRole('button',{name:'Layout',exact:true}).click()
  await page.getByLabel('Current panel position').selectOption('bottom')
  await btn('Apply').click()
  await wait(bottom,'6 reachable nodes')
  await bottom.getByRole('button',{name:'Join · m1.0',exact:true}).click()
  await wait(page.locator('.inspector-title'),'m1.0')
  await capture('03-focus-join')
  const text=page.locator('#inspector [data-field=text]')
  await text.fill('Cánh cửa đã mở.   ')
  await wait(bottom,'The draft changed')
  await capture('04-stale-after-edit')
  await bottom.getByRole('button',{name:'Rerun route analysis'}).click()
  await wait(bottom,'2 paths')
  await capture('05-rerun')
  const target=page.locator('#inspector [data-field=next]')
  await target.selectOption('')
  await bottom.getByRole('button',{name:'Rerun route analysis'}).click()
  await bottom.getByRole('button',{name:/A route link.*m1.0/}).click()
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.field),'next')
  await capture('05a-finding-deep-link')
  await target.selectOption('end')
  await palette('Try offline proposal')
  await wait(page.locator('#dialog[open]'),'Offline demo')
  await capture('06-review-proposal')
  await btn('Apply proposal').click()
  assert.equal(await text.inputValue(),'Cánh cửa đã mở.')
  await page.locator('#undo').click()
  assert.equal(await text.inputValue(),'Cánh cửa đã mở.   ')
  await page.locator('#redo').click()
  assert.equal(await text.inputValue(),'Cánh cửa đã mở.')
  await wait(page.locator('#save-state'),/^● Saved/)
  await page.reload()
  await wait(bottom,'Route analysis results')
  await page.setViewportSize({width:1024,height:768})
  await btn('Fit graph').click()
  await capture('07-compact-restored')
  const layoutButton=page.locator('#workspace-settings')
  await layoutButton.click()
  await page.locator('#dialog[open]').waitFor()
  await capture('08-layout-settings')
  await page.keyboard.press('Escape')
  // The CSS viewport at 200% desktop zoom is half the unzoomed dimensions.
  await page.setViewportSize({width:720,height:450})
  assert.equal(await page.evaluate(()=>innerWidth),720)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),720)
  await page.locator('#extension-manager').waitFor()
  await capture('09-200-percent-layout-zoom')
  await page.setViewportSize({width:1440,height:900})
  const exportText=async tab=>{
    await tab.locator('#export').click()
    const downloaded=tab.waitForEvent('download')
    await btn('Download runtime graph',tab).click()
    const item=await downloaded
    return readFile(await item.path(),'utf8')
  }
  const enabled=await exportText(page)
  const safe=await context.newPage()
  watch(safe)
  await boot(safe,'/?safe=1')
  await safe.locator('#extension-bottom').waitFor({state:'hidden'})
  assert.equal(await exportText(safe),enabled)
  await safe.close()
  await page.reload()
  await wait(bottom,'Route analysis results')
  await page.locator('#extension-manager').click()
  await page.getByRole('checkbox',{name:'Enable Analyze routes'}).uncheck()
  await bottom.waitFor({state:'hidden'})
  await capture('10-disabled-module')
  await page.keyboard.press('Escape')

  // One reviewed catalog addition and the unchanged independent package files.
  const proof=await context.newPage()
  watch(proof)
  const fixtureRoot=resolve(root,'tests','fixtures','independent-consumer')
  const original=await readFile(resolve(root,'src','extensions','catalog.mjs'),'utf8')
  await proof.route(base+'/src/extensions/catalog.mjs',route=>route.fulfill({contentType:'text/javascript',body:
    original+'\nimport {manifest as inventory} from "../consumer-proof/manifest.mjs";\ncatalog.push({manifest:inventory,approved:["narrative.read"],load:()=>import("../consumer-proof/entry.mjs")});\n'}))
  await proof.route(base+'/src/consumer-proof/**',async route=>{
    const filename=new URL(route.request().url()).pathname.split('/').at(-1)
    if(!['entry.mjs','manifest.mjs'].includes(filename))return route.abort()
    await route.fulfill({contentType:'text/javascript',body:await readFile(resolve(fixtureRoot,filename))})
  })
  await boot(proof)
  await palette('Đếm nút trong đồ thị',proof)
  await wait(proof.locator('#extension-right'),'Tổng số nút: 6')
  assert.ok((await proof.locator('#extension-right').boundingBox()).y<200)
  await capture('11-independent-consumer',proof)
  await proof.close()

  await page.locator('#extension-manager').click()
  await page.getByRole('checkbox',{name:'Enable Analyze routes'}).check()
  await page.keyboard.press('Escape')
  for(const count of [100,500,2000]){
    await importStress(page,count)
    const ui=await measureUI(page,count)
    const started=performance.now()
    await palette('Analyze routes')
    await wait(bottom,count+' reachable nodes')
    perf.push({phase:'foundation',...ui,workerToViewMs:performance.now()-started})
  }
  assert.deepEqual(failures,[])
  assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true)
  console.log('PASS foundation browser, worker results, stale detection, reviewed change, disabled/safe export parity, and independent catalog registration.')
} finally {
  await context.tracing.stop({path:resolve(out,'trace.zip')})
  await writeFile(resolve(out,'frames.json'),JSON.stringify(frames,null,2))
  await writeFile(resolve(out,'performance.json'),JSON.stringify({browser:await page.evaluate(()=>navigator.userAgent),
    cpu:cpus()[0]?.model,memory:totalmem(),method:'Five synchronous actions per graph. Worker-to-view and startup include browser automation.',perf},null,2))
  await writeFile(resolve(out,'page-errors.json'),JSON.stringify(failures,null,2))
  await context.close()
  console.log('Foundation evidence:',out)
}
