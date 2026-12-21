import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { expectNode, graph, openMenu, readSaves, readTo, screen, start, waitSaved } from './fixture'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const menu = (page: Page) => page.getByRole('navigation', { name: 'Menu chính' })
const title = (page: Page) => page.getByRole('heading', { name: 'ECCEHOMO', level: 1 })
const status = (page: Page) => page.getByRole('status', { name: 'Trạng thái lưu' })
/** Utilities are icon-only, so the order is checked by accessible name, not visible text. */
const labels = (page: Page) => menu(page).getByRole('button').evaluateAll((buttons) =>
  buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim()))

async function returnToTitle(page: Page) {
  await openMenu(page)
  await button(page, 'Về màn hình đầu').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Về màn hình đầu', exact: true }).click()
  await expect(screen(page)).toHaveAttribute('data-screen', 'title')
}

test('Title keeps Start first and Settings applies to the next run', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(title(page)).toBeVisible()
  await expect(button(page, 'Tải trò chơi')).toBeEnabled()
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect.poll(() => labels(page)).toEqual(['Bắt đầu', 'Tải trò chơi', 'Thư viện', 'Cài đặt', 'Thông tin'])
  const startButton = button(page, 'Bắt đầu')
  const settings = button(page, 'Cài đặt')
  const library = button(page, 'Tải trò chơi')
  await page.keyboard.press('Tab')
  await expect(startButton).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(library).toBeFocused()
  await expect(button(page, 'Thư viện')).toBeDisabled()
  await expect(button(page, 'Thư viện')).toHaveAccessibleDescription('Bản này chưa có tư liệu trong thư viện.')
  const before = await readSaves(page)
  await library.press('Enter')
  const slots = page.getByRole('dialog', { name: 'Lưu/Tải' })
  await expect(slots).toBeVisible()
  await slots.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(library).toBeFocused()
  await expect(slots).toBeHidden()

  await button(page, 'Thông tin').click()
  await expect(page.getByRole('dialog', { name: 'Thông tin' })).toContainText('ECCE HOMO')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Thông tin')).toBeFocused()
  if (info.project.name === 'mobile') await settings.tap()
  else await settings.press('Enter')
  const panel = page.getByRole('dialog', { name: 'Cài đặt' })
  await expect(panel).toBeVisible()
  await panel.getByRole('switch', { name: 'Hiện ngay' }).click()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(settings).toBeFocused()
  await settings.press('Space')
  await expect(panel.getByRole('switch', { name: 'Hiện ngay' })).toBeChecked()
  await panel.getByRole('button', { name: 'Xong', exact: true }).click()
  await expect(settings).toBeFocused()
  await expect(screen(page)).toHaveAttribute('data-screen', 'title')
  expect(await readSaves(page)).toEqual(before)

  await startButton.focus()
  await page.keyboard.down('Enter')
  await expectNode(page, graph.entry)
  await expect(button(page, 'Tiếp')).toBeFocused()
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expectNode(page, graph.entry)
  await button(page, 'Tiếp').press('Enter')
  await expectNode(page, graph.nodes[graph.entry].next!)
})

test('Title Continue and Quick Load restore their own saved nodes', async ({ page }) => {
  await start(page)
  await waitSaved(page, 0)
  const quickNode = graph.nodes[graph.entry].next!
  const continueNode = graph.nodes[quickNode].next!
  await readTo(page, quickNode)
  await openMenu(page)
  await button(page, 'Lưu nhanh').click()
  await expect(status(page)).toHaveText('Đã lưu nhanh')
  await readTo(page, continueNode)
  await returnToTitle(page)
  await expect.poll(() => labels(page)).toEqual(['Tiếp tục', 'Bắt đầu', 'Tải trò chơi', 'Thư viện', 'Cài đặt', 'Thông tin'])
  const saved = await readSaves(page)
  await expect(button(page, 'Tiếp tục')).toBeFocused()
  await page.keyboard.press('Enter')
  await expectNode(page, continueNode)
  await page.reload()
  await button(page, 'Tải trò chơi').click()
  const slots = page.getByRole('dialog', { name: 'Lưu/Tải' })
  await slots.getByRole('button', { name: 'Nhanh', exact: true }).click()
  await slots.locator('[data-slot="quick"]').click()
  await slots.getByRole('button', { name: 'Tải bản lưu' }).click()
  await expectNode(page, quickNode)
  expect((await readSaves(page)).rows).toEqual(saved.rows)
})

test('Title offers Recovery in keyboard order when every save is damaged', async ({ page }, info) => {
  await start(page)
  await waitSaved(page, 0)
  await openMenu(page)
  await button(page, 'Lưu nhanh').click()
  await expect(status(page)).toHaveText('Đã lưu nhanh')
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('eccehomo')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('saves', 'readwrite')
      const rows = tx.objectStore('saves').openCursor()
      rows.onsuccess = () => {
        const row = rows.result
        if (!row) return
        row.update({ ...row.value, sum: '0'.repeat(64) })
        row.continue()
      }
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); reject(tx.error) }
    }
  }))
  await page.reload()
  const orderedNames = ['Bắt đầu', 'Tải trò chơi', 'Thư viện', 'Cài đặt', 'Thông tin']
  await expect.poll(() => labels(page)).toEqual(orderedNames)
  for (const name of orderedNames) {
    await page.keyboard.press('Tab')
    await expect(button(page, name)).toBeFocused()
  }
  const recovery = button(page, 'Tải trò chơi')
  if (info.project.name === 'mobile') await recovery.tap()
  else await recovery.press('Enter')
  const slots = page.getByRole('dialog', { name: 'Lưu/Tải' })
  await expect(slots.getByRole('button', { name: 'Tự động', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const damaged = slots.locator('[data-slot="auto-0"]')
  await expect(damaged).toHaveAttribute('data-slot-state', 'invalid')
  await expect(damaged).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Escape')
  await expect(recovery).toBeFocused()
})

test('Title exposes the read-only notice while keeping library reads available', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Matches the existing S08 browser coverage')
  await start(page)
  await waitSaved(page, 0)
  const before = await readSaves(page)
  const reader = await context.newPage()
  await reader.goto('/')
  await expect(reader.getByText(/Tab này chỉ đọc/)).toBeVisible()
  await expect(button(reader, 'Tiếp tục')).toBeEnabled()
  await button(reader, 'Tải trò chơi').click()
  const slots = reader.getByRole('dialog', { name: 'Lưu/Tải' })
  await slots.locator('[data-slot="manual-01"]').click()
  await expect(slots.getByRole('button', { name: 'Nhập bản lưu' })).toBeDisabled()
  await slots.getByRole('button', { name: 'Tự động', exact: true }).click()
  await slots.locator('[data-slot="auto-0"]').click()
  await expect(slots.getByRole('button', { name: 'Tải bản lưu' })).toBeEnabled()
  await reader.keyboard.press('Escape')
  await expect(button(reader, 'Tải trò chơi')).toBeFocused()
  expect(await readSaves(reader)).toEqual(before)
  await reader.close()
})

test('Title retains the quota fallback after a failed return-to-Title autosave', async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'saves' && document.documentElement.dataset.failSave === 'true') {
        throw new DOMException('Test quota failure', 'QuotaExceededError')
      }
      return put.apply(this, args)
    }
  })
  await start(page)
  await waitSaved(page, 0)
  const before = await readSaves(page)
  await readTo(page, graph.nodes[graph.entry].next!)
  await page.evaluate(() => { document.documentElement.dataset.failSave = 'true' })
  await returnToTitle(page)
  await expect(screen(page)).toHaveAttribute('data-save-state', 'error')
  await expect(page.getByRole('alert')).toContainText('Phiên này chỉ lưu tạm')
  await expect(button(page, 'Tải trò chơi')).toBeEnabled()
  expect((await readSaves(page)).rows).toEqual(before.rows)
})

test('Title artwork and menu reflow with 44px controls at the reference sizes', async ({ page }, info) => {
  const desktop = info.project.name === 'desktop'
  const viewports = desktop ? [{ width: 1440, height: 900, split: true }] : [
    { width: 390, height: 844, split: false },
    { width: 360, height: 800, split: false },
    { width: 844, height: 390, split: true },
  ]
  await page.setViewportSize(viewports[0])
  const mediaRequests: string[] = []
  page.on('request', (request) => {
    if (['image', 'media'].includes(request.resourceType())) mediaRequests.push(request.url())
  })
  await start(page)
  await waitSaved(page, 0)
  await openMenu(page)
  await button(page, 'Lưu nhanh').click()
  await expect(status(page)).toHaveText('Đã lưu nhanh')
  await page.reload()
  await expect(menu(page).getByRole('button')).toHaveCount(6)
  await expect(title(page)).toBeVisible()
  await page.evaluate(async () => { await document.fonts.ready })
  expect((await new AxeBuilder({ page }).analyze()).violations.map((item) => item.id)).toEqual([])
  for (const { width, height, split } of viewports) {
    await page.setViewportSize({ width, height })
    await expect.poll(async () => {
      const art = (await page.getByTestId('title-art').boundingBox())!
      const wordmark = (await title(page).boundingBox())!
      return split ? art.x >= wordmark.x + wordmark.width - 1 : art.y + art.height <= wordmark.y
    }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    const sizes = await menu(page).getByRole('button').evaluateAll((buttons) =>
      buttons.map((element) => [element.getBoundingClientRect().width, element.getBoundingClientRect().height]))
    expect(sizes.every(([w, h]) => w >= 44 && h >= 44)).toBe(true)
    await button(page, 'Thông tin').scrollIntoViewIfNeeded()
    await expect(button(page, 'Thông tin')).toBeInViewport({ ratio: 1 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: info.outputPath('title-' + width + '.png'), fullPage: true })
  }
  expect(mediaRequests).toEqual([])
})
