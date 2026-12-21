// Long tasks after load on the production build, to see what blocks the menu.
import { chromium } from '@playwright/test'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
await page.addInitScript(() => {
  sessionStorage.setItem('eccehomo:cathedral-intro', '1')
  window.__long = []
  new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__long.push(`${(e.startTime / 1000).toFixed(2)}s +${Math.round(e.duration)}ms`) }).observe({ type: 'longtask', buffered: true })
})
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4174}/?env=${process.argv[2] ?? 'high'}`)
await page.waitForTimeout(7000)
// How long does a click on the menu take to be handled right after load?
console.log(process.argv[2] ?? 'high', 'long tasks:', (await page.evaluate(() => window.__long)).join(', '))
await browser.close()
