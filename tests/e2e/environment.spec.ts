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

test('Cài đặt switches the cathedral between a chosen tier, Tắt and Tự động', async ({ page }) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  // Automated browsers start on the static backdrop under Tự động.
  await expect(layer(page)).toHaveCount(0)
  await button(page, 'Cài đặt').click()
  const settings = page.getByRole('dialog', { name: 'Cài đặt' })
  const quality = settings.getByRole('radiogroup', { name: 'Chất lượng đồ họa' })
  await settings.getByRole('tab', { name: 'Hiển thị' }).click()
  const qualityLabels = ['Tự động', 'Cao', 'Vừa', 'Thấp', 'Tắt', 'Tùy chỉnh']
  await expect(quality.getByRole('radio')).toHaveCount(qualityLabels.length)
  for (const [index, label] of qualityLabels.entries()) {
    await expect(quality.getByRole('radio').nth(index)).toHaveAccessibleName(label)
  }
  await expect(quality.getByRole('radio', { name: 'Tự động' })).toBeChecked()

  // An explicit tier is honoured even here; skip only where the engine has no WebGL2 at all.
  await quality.getByRole('radio', { name: 'Thấp' }).click()
  await expect(quality.getByRole('radio', { name: 'Thấp' })).toBeChecked()
  const rendered = await layer(page).locator('canvas').waitFor({ timeout: 15000 }).then(() => true, () => false)
  test.skip(!rendered, 'No WebGL2 in this browser: the SVG fallback is expected here.')
  await expect(layer(page)).toHaveAttribute('data-quality', 'low')

  await quality.getByRole('radio', { name: 'Tắt' }).click()
  await expect(layer(page)).toHaveCount(0)

  await quality.getByRole('radio', { name: 'Vừa' }).click()
  await expect(layer(page)).toHaveAttribute('data-quality', 'medium')
  await settings.getByRole('button', { name: 'Khôi phục tab này', exact: true }).click()
  await expect(quality.getByRole('radio', { name: 'Tự động' })).toBeChecked()
  await expect(layer(page)).toHaveCount(0)

  // The choice carries into the run, and the axe scan stays clean with the new control.
  await quality.getByRole('radio', { name: 'Thấp' }).click()
  const scan = await new AxeBuilder({ page }).include('dialog[open]').analyze()
  expect(scan.violations).toEqual([])
  await settings.getByRole('button', { name: 'Xong', exact: true }).click()
  await button(page, 'Bắt đầu').click()
  await expectNode(page, graph.entry)
  await expect(layer(page)).toHaveAttribute('data-scene', 'reading')
})

test('The graphics choice in Cài đặt survives a reload, and so does Khôi phục mặc định', async ({ page }) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const settings = page.getByRole('dialog', { name: 'Cài đặt' })
  const quality = settings.getByRole('radiogroup', { name: 'Chất lượng đồ họa' })
  const open = async () => {
    await button(page, 'Cài đặt').click()
    await settings.getByRole('tab', { name: 'Hiển thị' }).click()
    await expect(quality).toBeVisible()
  }

  await open()
  await quality.getByRole('radio', { name: 'Thấp' }).click()
  await settings.getByRole('button', { name: 'Xong', exact: true }).click()
  await page.reload()

  // Stored and read before the first render: an explicit tier is honoured even in an automated browser.
  await open()
  await expect(quality.getByRole('radio', { name: 'Thấp' })).toBeChecked()
  const rendered = await layer(page).locator('canvas').waitFor({ timeout: 15000 }).then(() => true, () => false)
  if (rendered) await expect(layer(page)).toHaveAttribute('data-quality', 'low')

  await settings.getByRole('button', { name: 'Khôi phục tab này', exact: true }).click()
  await expect(quality.getByRole('radio', { name: 'Tự động' })).toBeChecked()
  await page.reload()
  await open()
  await expect(quality.getByRole('radio', { name: 'Tự động' })).toBeChecked()
  await expect(layer(page)).toHaveCount(0)
})

test('The cathedral paces redraws: full when active, held behind overlays, idle after 12 s', async ({ page }) => {
  // Glass UI §7. Reads the pacing state, not frame rates: headless WebGL rates say nothing about devices.
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/?env=low')
  const rendered = await layer(page).locator('canvas').waitFor({ timeout: 15000 }).then(() => true, () => false)
  test.skip(!rendered, 'No WebGL2 in this browser: the SVG fallback is expected here.')
  await page.mouse.move(200, 200)
  await expect(layer(page)).toHaveAttribute('data-pace', 'full')
  await button(page, 'Cài đặt').click()
  await expect(layer(page)).toHaveAttribute('data-pace', 'held')
  await page.keyboard.press('Escape')
  await expect(layer(page)).toHaveAttribute('data-pace', 'full')
  await expect(layer(page)).toHaveAttribute('data-pace', 'idle', { timeout: 16000 })
  // Any input wakes it; a key works on every engine (emulated mouse moves are not pointer events on WebKit touch).
  await page.keyboard.press('Shift')
  await expect(layer(page)).toHaveAttribute('data-pace', 'full')
})
