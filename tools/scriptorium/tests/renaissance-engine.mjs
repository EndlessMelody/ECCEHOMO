import {mkdir,access,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {dependency} from './compat.mjs'

const loaded=await import(pathToFileURL(dependency('playwright')).href)
const playwright=loaded.default??loaded
const out=fileURLToPath(new URL('../artifacts/renaissance-engines-'+Date.now()+'/',import.meta.url))
await mkdir(resolve(out,'tmp'),{recursive:true})
process.env.TMP=process.env.TEMP=process.env.TMPDIR=resolve(out,'tmp')
const results={}
for(const type of ['webkit','firefox']){
  const driver=playwright[type]
  try {await access(driver.executablePath())}
  catch {results[type]={status:'NOT RUN',reason:'Local Playwright binary unavailable'};continue}
  let context
  try {
    context=await driver.launchPersistentContext(resolve(out,type),{headless:true,viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const page=context.pages()[0]
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto(process.env.SCRIPTORIUM_URL??'http://127.0.0.1:5187/')
    await page.locator('[data-outline=m0\\.0]').waitFor({timeout:10000})
    await page.locator('[data-desk-control=rail-script]').click()
    const script=page.locator('#scene textarea[data-field=text]')
    await script.waitFor()
    const original=await page.locator('#inspector textarea[data-field=text]').inputValue()
    await script.evaluate(control=>{
      control.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}))
      control.value='Sương phủ trên bậc cửa.'
      control.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}))
    })
    assert.equal(await page.locator('#inspector textarea[data-field=text]').inputValue(),original)
    await script.evaluate(control=>control.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:control.value})))
    assert.equal(await page.locator('#inspector textarea[data-field=text]').inputValue(),'Sương phủ trên bậc cửa.')
    await page.locator('[data-desk-control=rail-settings]').click()
    await page.getByRole('button',{name:'Parchment theme',exact:true}).click()
    assert.equal(await page.locator('html').getAttribute('data-theme'),'parchment')
    await page.locator('[data-desk-control=rail-hub]').click()
    await page.getByRole('heading',{name:'Project Hub'}).waitFor()
    await page.screenshot({path:resolve(out,type+'.png')})
    assert.deepEqual(errors,[])
    results[type]={status:'PASS',coverage:'Startup, Vietnamese composition event guard, matched inspector, theme and hub'}
  } catch(error) {
    results[type]={status:'FAIL',reason:error.message}
  } finally {await context?.close()}
}
await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2))
console.log(out,JSON.stringify(results))
if(Object.values(results).some(test=>test.status==='FAIL'))process.exitCode=1

