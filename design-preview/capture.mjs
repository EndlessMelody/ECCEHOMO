// Preview-only screenshot capture. Run from the worktree root: node design-preview/capture.mjs
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, 'shots')
mkdirSync(out, { recursive: true })
const page0 = pathToFileURL(join(here, 'index.html')).href

const jobs = [
  ...['title', 'dialogue', 'choice', 'menu', 'save', 'backlog', 'narration', 'daylight', 'confirm']
    .map((s) => ({ s, w: 1920, h: 1080 })),
  { s: 'dialogue', w: 1280, h: 720 },
  { s: 'dialogue', w: 1366, h: 768 },
  { s: 'dialogue', w: 2560, h: 1080 },
  { s: 'title', w: 2560, h: 1440 },
]

const browser = await chromium.launch()
for (const { s, w, h } of jobs) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.goto(`${page0}?screen=${s}`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1400)
  const name = w === 1920 && h === 1080 ? `${s}.png` : `${s}-${w}x${h}.png`
  await page.screenshot({ path: join(out, name) })
  await page.close()
  console.log('shot', name)
}
await browser.close()
