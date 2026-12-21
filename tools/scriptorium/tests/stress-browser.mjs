// Production stress run: a game-shaped story of SCRIPTORIUM_STRESS_NODES nodes (default 20,000)
// is imported through the real Import dialog and driven with real pointer, wheel and keyboard input
// in headless Chromium. Every interaction has a budget; the run fails if one is exceeded.
//
//   node scripts/serve.mjs --port 5187
//   $env:SCRIPTORIUM_REFERENCE_DEPS = '<folder whose node_modules has playwright>'
//   npm run e2e:stress
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {cpus,totalmem,platform,release} from 'node:os'
import {dependency} from './compat.mjs'
import {stressGraph} from '../src/dev/stress.mjs'
import {validate} from '../src/domain/validate.mjs'

const COUNT = Number(process.env.SCRIPTORIUM_STRESS_NODES ?? 20000)
const base = process.env.SCRIPTORIUM_URL ?? 'http://127.0.0.1:5187'
// Budgets in milliseconds. Frame budgets are p95 of rAF-to-rAF intervals during the gesture.
const budget = {
  open: 4000, fit: 250, frameP95: 50, selectP95: 120, typingP95: 16, structural: 500, undo: 500,
  search: 400, outlineScroll: 50, heapMB: 600
}

const playwright = await import(pathToFileURL(dependency('playwright')).href)
const {chromium} = playwright.default ?? playwright
const run = resolve(fileURLToPath(new URL('../artifacts/',import.meta.url)),'stress-'+COUNT+'-'+Date.now())
await mkdir(run,{recursive:true})
const context = await chromium.launchPersistentContext(resolve(run,'profile'),{
  executablePath:process.env.SCRIPTORIUM_BROWSER || undefined, headless:true, viewport:{width:1440,height:900},
  args:['--enable-precise-memory-info']
})
const page = context.pages()[0]
const failures = []
page.on('pageerror',error => failures.push(error.stack))
page.on('console',message => {if (message.type() === 'error') failures.push(message.text())})
const shot = name => page.screenshot({path:resolve(run,name+'.png')})
const p95 = values => {const sorted = [...values].sort((a,b) => a-b); return +(sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.95))] ?? 0).toFixed(1)}
const results = {nodes:COUNT}
const check = (name,value,limit) => {
  results[name] = value
  if (!(value <= limit)) failures.push(name+' = '+value+' ms exceeds budget '+limit+' ms')
}

// Records every frame interval and long task while `gesture` runs.
async function frames(gesture) {
  await page.evaluate(() => {
    window.__frames = []; window.__long = []
    let last = performance.now()
    const loop = now => {window.__frames.push(now-last); last = now; if (window.__frames) window.__raf = requestAnimationFrame(loop)}
    window.__raf = requestAnimationFrame(loop)
    window.__observer = new PerformanceObserver(list => {for (const entry of list.getEntries()) window.__long.push(entry.duration)})
    window.__observer.observe({type:'longtask'})
  })
  await gesture()
  return page.evaluate(() => {
    cancelAnimationFrame(window.__raf); window.__observer.disconnect()
    const out = {frames:window.__frames.slice(1), long:window.__long}
    window.__frames = null
    return out
  })
}
const surface = page.locator('.canvas-surface')
const level = () => surface.getAttribute('data-level')

await page.goto(base+'/?stress=1')
await page.waitForSelector('.canvas-surface')

// Generate in Node, validate with the editor's own validator, import through the UI.
const graph = stressGraph(COUNT)
const payload = JSON.stringify(graph)
const checked = validate(graph)
assert.equal(checked.issues.filter(issue => issue.severity === 'error').length,0,'stress graph must be valid')
results.graph = {bytes:payload.length,edges:checked.edges.length,endings:checked.endings.length,routeDigits:String(checked.count).length}
let t = Date.now()
await page.locator('#file').setInputFiles({name:'stress-'+COUNT+'.json',mimeType:'application/json',buffer:Buffer.from(payload)})
await page.getByRole('dialog').getByRole('button',{name:'Open project'}).click()
await page.waitForFunction(count => document.querySelector('#outline-foot')?.textContent === count+' / '+count+' nodes',Object.keys(graph.nodes).length,{timeout:60000})
await page.waitForFunction(() => document.querySelector('.canvas-surface')?.dataset.visibleCards !== undefined)
check('openMs',Date.now()-t,budget.open)

// Overview: the whole story fits on one screen.
t = Date.now()
await page.getByRole('button',{name:'Fit graph'}).click()
await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
check('fitMs',Date.now()-t,budget.fit)
assert.equal(await level(),'overview')
results.overviewCards = Number(await surface.getAttribute('data-visible-cards'))
assert.ok(results.overviewCards >= COUNT*.95,'overview should draw the whole story')
const statusText = await page.locator('#statusbar').textContent()
assert.ok(statusText.length < 160,'status bar stays on one line: '+statusText)
await shot('01-overview')

const box = await surface.boundingBox()
const cx = box.x+box.width/2, cy = box.y+box.height/2
// Zoom out until just before the level would change: the densest view each level has to draw.
async function densest(name) {
  await page.mouse.move(cx,cy)
  for (let i = 0; i < 60 && await level() === name; i++) await page.mouse.wheel(0,30)
  for (let i = 0; i < 60 && await level() !== name; i++) await page.mouse.wheel(0,-15)
  await page.evaluate(() => new Promise(r => requestAnimationFrame(r)))
}
async function gestures(name) {
  const pan = await frames(async () => {
    await page.mouse.move(cx-200,cy+150)
    await page.mouse.down()
    await page.mouse.move(cx+120,cy+20,{steps:30})
    await page.mouse.up()
  })
  const wheel = await frames(async () => {
    for (let i = 0; i < 12; i++) {await page.mouse.wheel(0,i%2 ? 40 : -40); await page.waitForTimeout(16)}
  })
  results[name] = {level:await level(),cards:Number(await surface.getAttribute('data-visible-cards')),
    edges:Number(await surface.getAttribute('data-visible-edges')),
    panP95:p95(pan.frames),wheelP95:p95(wheel.frames),longTasks:[...pan.long,...wheel.long].map(Math.round)}
  check(name+'.panP95',results[name].panP95,budget.frameP95)
  check(name+'.wheelP95',results[name].wheelP95,budget.frameP95)
}
await gestures('overview')

// Select from the overview by clicking a drawn node, then dive in with double-click.
await page.getByRole('button',{name:'Fit graph'}).click()
const target = await page.evaluate(() => {
  const s = document.querySelector('.canvas-surface'), r = s.getBoundingClientRect()
  return {x:r.x+r.width*.45,y:r.y+r.height*.5}
})
// Find a drawn node near the middle by sweeping until the selection changes.
let picked = false
for (let dy = 0; dy < 160 && !picked; dy += 3) {
  await page.mouse.click(target.x,target.y+dy)
  picked = await page.locator('#inspector [data-field]').count() > 0
}
assert.ok(picked,'clicking a node in the overview selects it')
await page.keyboard.press('Escape')

// Jump to the middle of the story with the minimap, then wheel in to the scene level.
const mini = await page.locator('.minimap').boundingBox()
await page.mouse.click(mini.x+mini.width/2,mini.y+mini.height/2)
await page.mouse.move(cx,cy)
for (let i = 0; i < 120 && await level() === 'overview'; i++) await page.mouse.wheel(0,-40)
assert.equal(await level(),'scene')
await shot('02-scenes')
await densest('scene')
await shot('02b-scenes-densest')
await gestures('scene')

for (let i = 0; i < 120 && await level() !== 'detail'; i++) await page.mouse.wheel(0,-40)
assert.equal(await level(),'detail')
await shot('03-cards')
await densest('detail')
await shot('03b-cards-densest')
await gestures('detail')
assert.ok(results.detail.cards <= 420,'detail level is bounded by the DOM card cap')

// Writer interactions on the 20k project.
const interaction = await page.evaluate(async () => {
  const frame = () => new Promise(requestAnimationFrame)
  const out = {select:[],typing:[]}
  const rows = () => [...document.querySelectorAll('#outline [data-outline]')]
  for (let i = 0; i < 8; i++) {
    const item = rows()[i+2]
    let t = performance.now(); item.click(); out.select.push(performance.now()-t)
    const field = document.querySelector('#inspector [data-field=text]')
    if (!field) continue
    t = performance.now(); field.value += ' x'; field.dispatchEvent(new InputEvent('input',{bubbles:true,data:'x'})); out.typing.push(performance.now()-t)
    await frame()
  }
  return out
})
check('selectP95',p95(interaction.select),budget.selectP95)
check('typingP95',p95(interaction.typing),budget.typingP95)

// Virtual outline reaches the last node and search spans all nodes.
const outlineScroll = await page.evaluate(async () => {
  const outline = document.querySelector('#outline'), frame = () => new Promise(requestAnimationFrame)
  const t = performance.now()
  outline.scrollTop = outline.scrollHeight
  await frame(); await frame()
  const rows = document.querySelectorAll('#outline [data-outline]')
  return {ms:performance.now()-t-16,last:rows[rows.length-1]?.querySelector('small')?.textContent,domRows:rows.length}
})
check('outlineScrollMs',Math.max(0,Math.round(outlineScroll.ms)),budget.outlineScroll)
assert.equal(outlineScroll.last,Object.keys(graph.nodes).at(-1),'outline lists every node')
assert.ok(outlineScroll.domRows < 80,'outline keeps the DOM small')
t = Date.now()
await page.locator('#search').fill('c'+Math.floor(COUNT/80)+'.q')
await page.waitForFunction(() => /^[1-9]\d* \//.test(document.querySelector('#outline-foot').textContent))
check('searchMs',Date.now()-t,budget.search)
await page.locator('#search').fill('')

// Structural edit and undo on the full graph.
const structural = await page.evaluate(async () => {
  const frame = () => new Promise(requestAnimationFrame)
  const before = document.querySelector('#outline-foot').textContent
  let t = performance.now()
  document.querySelector('[aria-label="Add node"]').click()
  const add = [...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Dialogue')
  t = performance.now(); add.click(); await frame()
  const addMs = performance.now()-t
  const after = document.querySelector('#outline-foot').textContent
  t = performance.now(); document.querySelector('#undo').click(); await frame()
  return {addMs,undoMs:performance.now()-t,before,after,restored:document.querySelector('#outline-foot').textContent}
})
check('addNodeMs',Math.round(structural.addMs),budget.structural)
check('undoMs',Math.round(structural.undoMs),budget.undo)
assert.notEqual(structural.before,structural.after,'adding a node changes the count')
assert.equal(structural.restored,structural.before,'undo restores the node count')

results.heapMB = await page.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0)/1e6))
check('heapMB',results.heapMB,budget.heapMB)
await shot('04-after-edits')
results.environment = {cpu:cpus()[0].model,logical:cpus().length,memoryGB:Math.round(totalmem()/1e9),os:platform()+' '+release(),
  browser:await page.evaluate(() => navigator.userAgent)}
results.budget = budget
results.failures = failures
await writeFile(resolve(run,'stress.json'),JSON.stringify(results,null,2))
await context.close()
console.log(JSON.stringify(results,null,2))
if (failures.length) {console.error('FAIL stress\n'+failures.join('\n')); process.exit(1)}
console.log('PASS stress '+COUNT+' nodes · evidence in '+run)
