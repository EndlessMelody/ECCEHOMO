// Frame-time measurement on the production build (vite preview :4174), real GPU via ANGLE/D3D11.
// Headless Chromium paces requestAnimationFrame at 60 Hz, so fps caps at ~60; frame-time percentiles
// show the headroom. Each run: 2 s settle, then 6 s of rAF timestamps.
import { chromium } from '@playwright/test'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const rows = []
for (const [w, h] of [[1920, 1080], [2560, 1440], [1280, 720]]) {
  for (const env of ['high', 'medium', 'low', 'off']) {
    for (const scene of ['title', 'reading']) {
      const page = await browser.newPage({ viewport: { width: w, height: h } })
      await page.addInitScript(() => sessionStorage.setItem('eccehomo:cathedral-intro', '1'))
      await page.goto(`http://127.0.0.1:4174/?env=${env}`)
      await page.waitForTimeout(2500)
      if (scene === 'reading') { await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click(); await page.waitForTimeout(3000) }
      const r = await page.evaluate(() => new Promise((res) => {
        const ts = []
        const end = performance.now() + 6000
        const tick = (t) => { ts.push(t); if (t < end) requestAnimationFrame(tick); else res(ts) }
        requestAnimationFrame(tick)
      }))
      const d = r.slice(1).map((t, i) => t - r[i]).sort((a, b) => a - b)
      const pct = (p) => d[Math.min(d.length - 1, Math.floor(d.length * p))].toFixed(1)
      const dpr = await page.evaluate(() => { const c = document.querySelector('[data-testid="cathedral"] canvas'); return c ? (c.width / innerWidth).toFixed(2) : '-' })
      rows.push({ size: `${w}x${h}`, env, scene, fps: (d.length / 6).toFixed(1), p50: pct(0.5), p95: pct(0.95), max: d[d.length - 1].toFixed(1), canvasScale: dpr })
      await page.close()
    }
  }
}
console.table(rows)
await browser.close()
