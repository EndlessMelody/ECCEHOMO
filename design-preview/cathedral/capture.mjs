// Captures the cathedral layer on the real GPU. Usage: node capture.mjs <outDir> [query] [sizes...]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2] ?? 'design-preview/cathedral/shots'
const query = process.argv[3] ?? 'env=high'
const sizes = (process.argv.slice(4).length ? process.argv.slice(4) : ['1920x1080', '1536x864', '1366x768', '1280x720', '2560x1440'])
  .map((s) => s.split('x').map(Number))
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false'] })
for (const [width, height] of sizes) {
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()) })
  await page.addInitScript(() => sessionStorage.setItem('eccehomo:cathedral-intro', '1'))
  await page.goto(`http://127.0.0.1:5173/?${query}`)
  const layer = page.getByTestId('cathedral')
  await layer.waitFor({ state: 'attached', timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(4500)
  const info = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="cathedral"] canvas')
    const gl = c?.getContext('webgl2')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return { quality: document.querySelector('[data-testid="cathedral"]')?.getAttribute('data-quality') ?? 'none', renderer: gl && ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a' }
  })
  const tag = `${width}x${height}`
  await page.mouse.move(width * 0.7, height * 0.4)
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(out, `title-${tag}.png`) })
  if (width === 1920) {
    for (const [label, name] of [['Bắt đầu', 'cue-start'], ['Cài đặt', 'cue-settings'], ['Lưu/Tải', 'cue-library']]) {
      await page.getByRole('button', { name: label, exact: true }).hover()
      await page.waitForTimeout(1400)
      await page.screenshot({ path: join(out, `${name}-${tag}.png`) })
    }
  }
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click()
  await page.waitForTimeout(3200)
  await page.screenshot({ path: join(out, `reading-${tag}.png`) })
  console.log(tag, JSON.stringify(info), errors.slice(0, 5).join(' | '))
  await page.close()
}
await browser.close()
