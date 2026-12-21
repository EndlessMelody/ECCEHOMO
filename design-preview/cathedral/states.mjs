// Mood states (dev switcher), phone portrait, reduced motion and the forced fallback.
import { chromium } from '@playwright/test'
const out = 'design-preview/cathedral/final'
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
async function shot(name, query, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, reducedMotion: opts.reduced ? 'reduce' : 'no-preference', isMobile: !!opts.mobile, hasTouch: !!opts.mobile })
  const page = await ctx.newPage()
  await page.addInitScript(() => sessionStorage.setItem('eccehomo:cathedral-intro', '1'))
  await page.goto(`http://127.0.0.1:5173/?${query}`)
  await page.waitForTimeout(4500)
  if (opts.read) { await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click(); await page.waitForTimeout(3000) }
  await page.screenshot({ path: `${out}/${name}.png` })
  const q = await page.evaluate(() => document.querySelector('[data-testid="cathedral"]')?.getAttribute('data-quality') ?? 'none (SVG fallback)')
  console.log(name, q)
  await ctx.close()
}
for (const mood of ['doubt', 'revelation', 'betrayal', 'absolution']) await shot(`mood-${mood}`, `env=high&mood=${mood}`, { width: 1280, height: 720 })
await shot('phone-title-390x844', 'env=low', { width: 390, height: 844 }, { mobile: true })
await shot('phone-reading-390x844', 'env=low', { width: 390, height: 844 }, { mobile: true, read: true })
await shot('reduced-motion-1280', 'env=medium', { width: 1280, height: 720 }, { reduced: true })
await shot('fallback-off-1280', 'env=off', { width: 1280, height: 720 })
await shot('auto-detect-1280', '', { width: 1280, height: 720 })
await browser.close()
