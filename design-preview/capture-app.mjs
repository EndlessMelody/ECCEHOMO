// Screenshots of the integrated redesign in the real app. Usage: node design-preview/capture-app.mjs [baseUrl]
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const base = process.argv[2] ?? 'http://127.0.0.1:5173'
const out = join(dirname(fileURLToPath(import.meta.url)), 'app-shots')
mkdirSync(out, { recursive: true })

const sizes = [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]
const browser = await chromium.launch()
for (const size of sizes) {
  const tag = size.width === 1920 ? '' : `-${size.width}x${size.height}`
  const page = await browser.newPage({ viewport: size })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(base)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(out, `title${tag}.png`) })
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('Bắt đầu').click()
  await button('Tiếp').click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(out, `dialogue${tag}.png`) })
  await button('Menu').click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(out, `menu${tag}.png`) })
  await button('Lưu nhanh').click()
  await button('Menu').click()
  await button('Lưu/Tải').click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(out, `save${tag}.png`) })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await button('Tiếp').click()
  await page.keyboard.press('l')
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(out, `backlog${tag}.png`) })
  await page.keyboard.press('Escape')
  for (let i = 0; i < 60; i++) {
    if (await page.getByTestId('screen').getAttribute('data-screen') === 'choice') break
    await button('Tiếp').click()
  }
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(out, `choice${tag}.png`) })
  await page.close()
  console.log('captured', size.width)
}
await browser.close()
