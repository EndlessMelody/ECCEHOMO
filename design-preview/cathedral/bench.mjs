// Prints the detection benchmark on each engine (dev server, which logs it).
import { chromium, webkit } from '@playwright/test'
const runs = [
  ['chromium GPU', () => chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })],
  ['chromium default headless', () => chromium.launch()],
  ['webkit default headless', () => webkit.launch()],
]
for (const [label, launch] of runs) {
  const b = await launch()
  for (let i = 0; i < 2; i++) {
    const p = await b.newPage()
    const logs = []
    p.on('console', (m) => { if (m.text().includes('[cathedral]')) logs.push(m.text()) })
    await p.goto('http://127.0.0.1:5173/')
    await p.waitForTimeout(1500)
    const q = await p.evaluate(() => document.querySelector('[data-testid="cathedral"]')?.getAttribute('data-quality') ?? 'off')
    console.log(label, '|', logs.join(' ') || '(no bench: software name or no WebGL2)', '| tier', q)
    await p.close()
  }
  await b.close()
}
