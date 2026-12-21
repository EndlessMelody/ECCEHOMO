import { webkit, devices } from '@playwright/test'
const b = await webkit.launch()
const ctx = await b.newContext({ ...devices['iPhone 13'] })
const p = await ctx.newPage()
const t0 = Date.now()
await p.goto('http://127.0.0.1:5173/')
for (let i = 0; i < 8; i++) {
  const r = await p.evaluate(() => new Promise((res) => {
    let n = 0; const s = performance.now(); let worst = 0; let last = s
    const tick = (t) => { worst = Math.max(worst, t - last); last = t; n++; if (t - s < 1000) requestAnimationFrame(tick); else res({ fps: n, worst: Math.round(worst), q: document.querySelector('[data-testid="cathedral"]')?.getAttribute('data-quality') ?? 'off', canvas: !!document.querySelector('[data-testid="cathedral"] canvas') }) }
    requestAnimationFrame(tick)
  }))
  console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(r))
}
await b.close()
