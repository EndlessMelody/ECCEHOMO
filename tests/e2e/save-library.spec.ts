import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { closeMenu, expectNode, graph, openMenu, readSaves, readTo, screen, start, waitSaved } from './fixture'

const library = (page: Page) => page.getByRole('dialog', { name: 'Lưu/Tải' })
const opener = (page: Page) => page.getByRole('button', { name: 'Lưu/Tải', exact: true })
const action = (page: Page, name: string) => library(page).getByRole('button', { name, exact: true })
const card = (page: Page, id: string) => library(page).locator(`[data-slot="${id}"]`)

async function saveOnPageTwo(page: Page, id: string) {
  await openMenu(page)
  await opener(page).click()
  await action(page, 'Trang sau').click()
  await card(page, id).click()
  await action(page, 'Lưu vào ô').click()
  await expect(library(page).getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu trò chơi')
}

test('Manual page two selection is inert until a save or load action is confirmed', async ({ page }, info) => {
  await start(page)
  await waitSaved(page, 0)
  const baseline = await readSaves(page)
  const initialKey = await screen(page).getAttribute('data-key')
  await openMenu(page)
  if (info.project.name === 'mobile') await opener(page).tap()
  else await opener(page).click()
  await card(page, 'manual-01').click()
  await expect(card(page, 'manual-01')).toHaveAttribute('aria-pressed', 'true')
  await action(page, 'Trang sau').focus()
  await page.keyboard.down('Enter')
  const target = card(page, 'manual-07')
  await expect(target).toBeFocused()
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  await expect(action(page, 'Lưu vào ô')).toBeDisabled()
  await target.press('Space')
  await expect(target).toHaveAttribute('aria-pressed', 'true')
  await expect(screen(page)).toHaveAttribute('data-key', initialKey!)
  expect(await readSaves(page)).toEqual(baseline)
  await action(page, 'Lưu vào ô').click()
  await expect(library(page).getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu trò chơi')
  await expect(target).toHaveAttribute('data-slot-state', 'valid')
  const saved = await readSaves(page)
  expect(saved.rows.find((row) => row.slot === 'manual-07')).toMatchObject({
    revision: 1, body: { run: { nodeId: graph.entry } },
  })
  await action(page, 'Đóng').click()
  await expect(opener(page)).toBeFocused()

  await readTo(page, graph.nodes[graph.entry].next!)
  const advancedKey = await screen(page).getAttribute('data-key')
  await openMenu(page)
  await opener(page).click()
  await action(page, 'Trang sau').click()
  await target.click()
  await action(page, 'Tự động').click()
  await expect(action(page, 'Tự động')).toBeFocused()
  await expect(action(page, 'Tải bản lưu')).toBeDisabled()
  await action(page, 'Thủ công').click()
  await expect(card(page, 'manual-01')).toBeVisible()
  await action(page, 'Trang sau').click()
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  await target.click()
  await expect(screen(page)).toHaveAttribute('data-key', advancedKey!)
  expect(await readSaves(page)).toEqual(saved)
  await action(page, 'Tải bản lưu').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Tải bản lưu', exact: true }).click()
  await expectNode(page, graph.entry)
  await expect(library(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Tiếp', exact: true })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Tự động', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect((await readSaves(page)).rows).toEqual(saved.rows)
})

test('Recovery opens the page containing the first damaged slot without selecting it', async ({ page }) => {
  await start(page)
  await waitSaved(page, 0)
  await saveOnPageTwo(page, 'manual-08')
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('eccehomo')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('saves', 'readwrite')
      const store = tx.objectStore('saves')
      for (const slot of ['manual-08', 'auto-0']) {
        const read = store.get(slot)
        read.onsuccess = () => store.put({ ...read.result, sum: '0'.repeat(64) })
      }
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); reject(tx.error) }
    }
  }))
  await page.reload()
  const recovery = page.getByRole('button', { name: 'Tải trò chơi', exact: true })
  await recovery.click()
  await expect(action(page, 'Thủ công')).toHaveAttribute('aria-pressed', 'true')
  await expect(library(page).getByText('Trang 2 / 2')).toBeVisible()
  await expect(card(page, 'manual-08')).toHaveAttribute('data-slot-state', 'invalid')
  await expect(card(page, 'manual-08')).toHaveAttribute('aria-pressed', 'false')
  await expect(action(page, 'Tải bản lưu')).toBeDisabled()
  await card(page, 'manual-08').click()
  await expect(action(page, 'Tải bản lỗi')).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(recovery).toBeFocused()
})

test('Escape dismisses the top confirmation and Auto remains paused in the library', async ({ page }) => {
  await page.clock.install()
  await start(page)
  await waitSaved(page, 0)
  await saveOnPageTwo(page, 'manual-07')
  await action(page, 'Đóng').click()
  const next = graph.nodes[graph.entry].next!
  await readTo(page, next)
  await page.keyboard.press('a')
  const auto = page.getByRole('button', { name: 'Tự động', exact: true })
  await expect(auto).toHaveAttribute('aria-pressed', 'true')
  await openMenu(page)
  await opener(page).click()
  await action(page, 'Trang sau').click()
  await card(page, 'manual-07').click()
  const load = action(page, 'Tải bản lưu')
  await load.click()
  const confirmation = page.getByRole('alertdialog')
  await expect(confirmation.getByRole('button', { name: 'Hủy' })).toBeFocused()
  await page.clock.fastForward(60_000)
  await expectNode(page, next)
  await page.keyboard.press('Escape')
  await expect(confirmation).toBeHidden()
  await expect(library(page)).toBeVisible()
  await expect(load).toBeFocused()
  await page.clock.fastForward(60_000)
  await expectNode(page, next)
  await page.keyboard.press('Escape')
  await expect(library(page)).toBeHidden()
  await expect(opener(page)).toBeFocused()
  await expect(auto).toHaveAttribute('aria-pressed', 'true')
  await closeMenu(page)
  const readingMs = graph.nodes[next].text!.trim().split(/\s+/u).length * 60_000 / 160
  await page.clock.fastForward(readingMs + 350)
  await expectNode(page, graph.nodes[next].next!)
})

test('Save library fits desktop, portrait and short landscape with accessible controls', async ({ page }, info) => {
  const desktop = info.project.name === 'desktop'
  const viewports = desktop ? [{ width: 1440, height: 900, columns: 3, fullscreen: false }] : [
    { width: 390, height: 844, columns: 2, fullscreen: true },
    { width: 360, height: 800, columns: 2, fullscreen: true },
    { width: 844, height: 390, columns: 3, fullscreen: true },
  ]
  await page.setViewportSize(viewports[0])
  await start(page)
  await waitSaved(page, 0)
  await openMenu(page)
  await opener(page).click()
  const dialog = library(page)
  await expect(dialog.getByRole('status', { name: 'Trạng thái lưu' })).toHaveCount(1)
  await card(page, 'manual-02').click()
  await action(page, 'Lưu vào ô').click()
  await expect(card(page, 'manual-02')).toHaveAttribute('data-slot-state', 'valid')
  const violations = await new AxeBuilder({ page }).analyze()
  expect(violations.violations.map((item) => item.id)).toEqual([])
  for (const { width, height, columns, fullscreen } of viewports) {
    await page.setViewportSize({ width, height })
    const list = dialog.getByRole('list', { name: 'Ô lưu' })
    await expect.poll(() => list.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length)).toBe(columns)
    await expect.poll(async () => Math.round((await dialog.boundingBox())!.width)).toBe(fullscreen ? width : 1120)
    expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1)
    const sizes = await dialog.getByRole('button').evaluateAll((buttons) =>
      buttons.map((button) => [button.getBoundingClientRect().width, button.getBoundingClientRect().height]))
    expect(sizes.every(([w, h]) => w >= 44 && h >= 44)).toBe(true)
    await page.screenshot({ path: info.outputPath('save-library-' + width + '.png') })
    await action(page, 'Trang sau').click()
    await expect(card(page, 'manual-07')).toBeFocused()
    await action(page, 'Trang trước').click()
    await expect(card(page, 'manual-01')).toBeFocused()
  }
})
