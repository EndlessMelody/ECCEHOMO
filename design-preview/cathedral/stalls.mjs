import { chromium } from '@playwright/test'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
await page.addInitScript(() => sessionStorage.setItem('eccehomo:cathedral-intro', '1'))
await page.goto(`http://127.0.0.1:${process.env.PORT ?? 4174}/?env=${process.argv[2] ?? "high"}`)
const r = await page.evaluate(() => new Promise((res) => {
  const long = []; let last = performance.now(); const start = last
  const tick = (t) => { if (t - last > 50) long.push(`${((t - start) / 1000).toFixed(1)}s:${Math.round(t - last)}ms`); last = t; if (t - start < 14000) requestAnimationFrame(tick); else res(long) }
  requestAnimationFrame(tick)
}))
console.log(process.argv[2], 'long frames since load:', r.join(' '))
await browser.close()
