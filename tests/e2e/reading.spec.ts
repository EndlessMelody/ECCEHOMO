import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { expectNode, graph, readTo, screen, start } from './fixture'

test('a fresh Enter reveals once, held Enter stays put, and the next press advances', async ({ page }) => {
  await start(page, { reducedMotion: 'no-preference' })
  const region = page.getByRole('region', { name: 'Lời thoại' })
  const advance = region.getByRole('button', { name: 'Tiếp', exact: true })
  await expect(advance).toBeFocused()
  await expect(region).toHaveAttribute('data-reading-phase', 'revealing')
  await expect(page.locator('[aria-live="polite"][aria-atomic="true"]')).toContainText(graph.nodes[graph.entry].text!)
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expectNode(page, graph.entry)
  await expect(region).toHaveAttribute('data-reading-phase', 'waiting')
  await page.keyboard.press('Enter')
  await expect(screen(page)).toHaveAttribute('data-node-id', graph.nodes[graph.entry].next!)
})

test('choice number requires group focus and a second pointer click leaves branch reveal untouched', async ({ page }) => {
  await start(page)
  await readTo(page, 'q0')
  const group = page.getByRole('group', { name: 'Lựa chọn' })
  const first = group.getByRole('button', { name: 'Mock A' })
  await expect(first).toBeFocused()
  await page.getByRole('button', { name: 'Nhật ký', exact: true }).focus()
  await page.keyboard.press('2')
  await expect(screen(page)).toHaveAttribute('data-node-id', 'q0')
  await first.focus()
  await page.keyboard.press('2')
  await expectNode(page, 'b0.0')

  await page.reload()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await readTo(page, 'q0')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(() => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false)
  // Dispatch the first click, then target the replacement Advance button with the
  // second click from the same gesture. Its click count may reset on a new target.
  const box = (await first.boundingBox())!
  const point = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }
  await first.dispatchEvent('click', { ...point, detail: 1 })
  const region = page.getByRole('region', { name: 'Lời thoại' })
  await expect(screen(page)).toHaveAttribute('data-node-id', 'a0.0')
  await region.getByRole('button', { name: 'Tiếp', exact: true }).dispatchEvent('click', { ...point, detail: 1 })
  await expect(region).toHaveAttribute('data-reading-phase', 'revealing')
  await region.getByRole('button', { name: 'Tiếp', exact: true }).dispatchEvent('click', { ...point, detail: 1 })
  await expect(region).toHaveAttribute('data-reading-phase', 'waiting')
  await expectNode(page, 'a0.0')
})

test('forced colors keep panels opaque and choice focus visible', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Forced-colors emulation is covered in Chromium')
  await page.emulateMedia({ forcedColors: 'active' })
  await start(page)
  await expect(page.getByRole('region', { name: 'Lời thoại' })).toHaveCSS('backdrop-filter', 'none')
  await readTo(page, 'q0')
  await expect(page.getByRole('group', { name: 'Lựa chọn' })).toHaveCSS('backdrop-filter', 'none')
  await page.getByRole('button', { name: 'Mock B' }).focus()
  await page.keyboard.press('Shift+Tab')
  const option = page.getByRole('button', { name: 'Mock A' })
  await expect(option).toBeFocused()
  await expect(option).toHaveCSS('outline-style', 'solid')
})

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 360, height: 800 }]) {
  test(`reading and choices fit ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
    test.skip(info.project.name === 'mobile' && viewport.width === 1440, 'Desktop layout is covered by Chromium')
    test.skip(info.project.name === 'desktop' && viewport.width === 390, 'Phone layout is covered by WebKit')
    await page.setViewportSize(viewport)
    const gameMedia: string[] = []
    page.on('request', (request) => {
      if (['image', 'media'].includes(request.resourceType())) gameMedia.push(request.url())
    })
    await start(page)
    const dialogue = page.getByRole('region', { name: 'Lời thoại' })
    const next = dialogue.getByRole('button', { name: 'Tiếp', exact: true })
    await expect(next).toHaveCSS('min-height', '44px')
    // P-004: no boxed card. The line sits on a full-width band that never scrolls the page.
    const band = (await dialogue.locator('[data-testid=line]').boundingBox())!
    expect(band.x).toBeGreaterThanOrEqual(0)
    expect(band.x + band.width).toBeLessThanOrEqual(viewport.width)
    await expect(dialogue).toHaveAttribute('data-reading-phase', 'waiting')
    await page.screenshot({ path: info.outputPath('dialogue.png'), fullPage: true })
    await readTo(page, 'q0')
    const choice = page.getByRole('button', { name: 'Mock A' })
    expect((await choice.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect((await choice.boundingBox())!.width).toBeLessThanOrEqual(viewport.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    expect((await new AxeBuilder({ page }).analyze()).violations.map((result) => result.id)).toEqual([])
    await page.screenshot({ path: info.outputPath('choice.png'), fullPage: true })

    // Exercise the choice layout with a synthetic long label without changing the story fixture.
    await choice.locator('span').last().evaluate((label) => {
      label.textContent = 'Lựa chọn kiểm tra văn bản dài, có dấu tiếng Việt và cần xuống dòng. '.repeat(5)
    })
    const tallChoice = page.getByRole('button', { name: /^Lựa chọn kiểm tra/ })
    expect((await tallChoice.boundingBox())!.height).toBeGreaterThan(52)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    expect(gameMedia).toEqual([])
  })
}
