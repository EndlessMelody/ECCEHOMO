import { chromium } from '@playwright/test'
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const [w, h] of [[1280, 720], [360, 800], [844, 390]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.goto('http://127.0.0.1:4174/')
  await p.getByRole('button', { name: 'Cài đặt', exact: true }).click()
  const d = p.getByRole('dialog', { name: 'Cài đặt' })
  await d.getByRole('radio', { name: 'Cao' }).click()
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `design-preview/cathedral/final/settings-${w}x${h}.png` })
  const xong = await d.getByRole('button', { name: 'Xong' }).boundingBox()
  console.log(w, h, 'Xong', JSON.stringify(xong))
  await p.close()
}
await b.close()
