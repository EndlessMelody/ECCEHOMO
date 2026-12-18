// The WebGL cathedral (P-005) is decoration: it must never take input, block the story or load media.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { expectNode, graph } from './fixture'

const layer = (page: Page) => page.getByTestId('cathedral')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('A pinned Low tier renders under the UI and never takes input', async ({ page }) => {
  // Headless browsers render WebGL on the CPU. Reduced motion renders on demand, so the layer draws a
  // few frames instead of a continuous loop and parallel workers are not starved.
  test.setTimeout(60_000)
  const mediaRequests: string[] = []
  page.on('request', (request) => {
    if (['image', 'media'].includes(request.resourceType())) mediaRequests.push(request.url())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?env=low')
  await expect(button(page, 'Bắt đầu')).toBeVisible()

  // Some headless engines have no WebGL2; then the SVG backdrop is the correct result.
  const rendered = await layer(page).locator('canvas').waitFor({ timeout: 15000 }).then(() => true, () => false)
  test.skip(!rendered, 'No WebGL2 in this browser: the SVG fallback is expected here.')

  await expect(layer(page)).toHaveAttribute('aria-hidden', 'true')
  await expect(layer(page)).toHaveCSS('pointer-events', 'none')
  await expect(layer(page).locator('canvas')).toHaveCSS('pointer-events', 'none')
  const hit = await page.evaluate(() => {
    const el = document.elementFromPoint(window.innerWidth * 0.75, window.innerHeight * 0.4)
    return el?.closest('[data-testid="cathedral"]') ? 'canvas' : el?.tagName ?? 'none'
  })
  expect(hit).not.toBe('canvas')

  const scan = await new AxeBuilder({ page }).analyze()
  expect(scan.violations).toEqual([])

  await button(page, 'Bắt đầu').click()
  await expectNode(page, graph.entry)
  await expect(layer(page)).toHaveAttribute('data-scene', 'reading')
  await expect(layer(page)).toHaveCSS('opacity', '1')
  await page.getByRole('button', { name: 'Tiếp', exact: true }).click()
  await expectNode(page, graph.nodes[graph.entry].next!)
  expect(mediaRequests).toEqual([])
})

test('Forcing the environment off keeps the SVG backdrop and a playable game', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?env=off')
  await button(page, 'Bắt đầu').click()
  await expectNode(page, graph.entry)
  await expect(layer(page)).toHaveCount(0)
})
