import { expect, test, type Page } from '@playwright/test'
import { closeMenu, expectNode, graph, openMenu, readSaves, readTo, screen, start, waitSaved } from './fixture'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Lưu/Tải' })
async function openSlot(page: Page, id: string) {
  await openMenu(page)
  await button(page, 'Lưu/Tải').click()
  await dialog(page).locator(`[data-slot="${id}"]`).click()
}
async function resume(page: Page) {
  await page.reload()
  await button(page, 'Tiếp tục').click()
}

test('S01 empty profile, slot list, focus and mobile touch targets', async ({ page }, info) => {
  await page.goto('/')
  const startButton = button(page, 'Bắt đầu')
  await expect(startButton).toBeVisible()
  await expect(button(page, 'Tải trò chơi')).toBeEnabled()
  await page.keyboard.press('Tab')
  await expect(startButton).toBeFocused()
  await expect(button(page, 'Tiếp tục')).toHaveCount(0)
  await expect(button(page, 'Phục hồi')).toHaveCount(0)
  await button(page, 'Tải trò chơi').click()
  const slots = dialog(page).getByRole('list', { name: 'Ô lưu' }).getByRole('button')
  await expect(slots).toHaveCount(6)
  await expect(dialog(page).getByRole('button', { name: 'Lưu vào ô' })).toBeDisabled()
  expect((await readSaves(page)).rows).toEqual([])
  if (info.project.name === 'mobile') {
    expect((await slots.first().boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect((await dialog(page).boundingBox())!.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1)
  }
  async function expectSlots(ids: string[]) {
    await expect(slots).toHaveCount(ids.length)
    expect(await slots.evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-slot')))).toEqual(ids)
    await expect(dialog(page).locator('button[data-slot-state][aria-pressed="true"]')).toHaveCount(0)
  }
  const manualIds = Array.from({ length: 12 }, (_, i) => 'manual-' + String(i + 1).padStart(2, '0'))
  await expectSlots(manualIds.slice(0, 6))
  await button(page, 'Trang sau').click()
  await expectSlots(manualIds.slice(6))
  await button(page, 'Tự động').click()
  await expectSlots(['auto-0', 'auto-1', 'auto-2'])
  await button(page, 'Nhanh').click()
  await expectSlots(['quick'])
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(button(page, 'Tải trò chơi')).toBeFocused()
})

test('S02 Continue restores the choice without writing any save row', async ({ page }) => {
  await start(page)
  await readTo(page, 'q0')
  await waitSaved(page, 20)
  const before = await readSaves(page)
  await resume(page)
  await expectNode(page, 'q0')
  expect((await readSaves(page)).rows).toEqual(before.rows)
  expect(before.rows.find((row) => row.slot === before.profile?.continue?.slot)?.body.run.decisions).toEqual([])
})

test('Continue waits for the refreshed Title autosave', async ({ page }) => {
  await page.addInitScript(() => {
    const digest = crypto.subtle.digest.bind(crypto.subtle)
    let matches = 0
    crypto.subtle.digest = async (algorithm, data) => {
      // The first digest prepares the write. Hold the second while reading back the slot.
      if (new TextDecoder().decode(data).includes('"nodeId":"m0.1"') && ++matches === 2) {
        await new Promise<void>((resolve) => {
          document.addEventListener('release-slot-refresh', () => resolve(), { once: true })
          document.documentElement.dataset.refreshHeld = 'true'
        })
      }
      return digest(algorithm, data)
    }
  })
  await start(page)
  await waitSaved(page, 0)
  await readTo(page, 'm0.1')
  await openMenu(page)
  await button(page, 'Về màn hình đầu').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Về màn hình đầu' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-refresh-held', 'true')
  await expect(screen(page)).toHaveAttribute('data-screen', 'title')
  await expect(button(page, 'Tiếp tục')).toHaveCount(0)
  await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đang lưu…')
  await page.evaluate(() => document.dispatchEvent(new Event('release-slot-refresh')))
  await button(page, 'Tiếp tục').click()
  await expectNode(page, 'm0.1')
})

test('S03 Continue restores the selected branch and can advance', async ({ page }) => {
  await start(page)
  await readTo(page, 'q0')
  await button(page, 'Mock B').click()
  await waitSaved(page, 21)
  const snapshot = await readSaves(page)
  const saved = snapshot.rows.find((row) => row.slot === snapshot.profile?.continue?.slot)
  expect(saved?.body.run).toMatchObject({ nodeId: 'b0.0', decisions: [{ nodeId: 'q0', optionId: 'b' }] })
  await resume(page)
  await expectNode(page, 'b0.0')
  await button(page, 'Tiếp').click()
  await expectNode(page, 'b0.1')
})

test('S04 manual save, dirty load confirmation and overwrite backup', async ({ page }) => {
  await start(page)
  await readTo(page, 'q0')
  await waitSaved(page, 20)
  await openSlot(page, 'manual-01')
  await button(page, 'Lưu vào ô').click()
  await expect(dialog(page).getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu trò chơi')
  await button(page, 'Đóng').click()
  await closeMenu(page)
  await button(page, 'Mock B').click()
  await waitSaved(page, 21)
  await readTo(page, 'b0.2')
  await openSlot(page, 'manual-01')
  const key = await screen(page).getAttribute('data-key')
  await dialog(page).getByRole('heading').click()
  await page.keyboard.press('Space')
  await expect(screen(page)).toHaveAttribute('data-key', key!)
  await button(page, 'Tải bản lưu').click()
  const confirm = page.getByRole('alertdialog')
  await confirm.getByRole('button', { name: 'Hủy' }).click()
  await expectNode(page, 'b0.2')
  await button(page, 'Tải bản lưu').click()
  await confirm.getByRole('button', { name: 'Tải bản lưu' }).click()
  await expectNode(page, 'q0')
  await expect(dialog(page)).toBeHidden()
  await closeMenu(page)
  await button(page, 'Mock A').click()
  await waitSaved(page, 21)
  await openSlot(page, 'manual-01')
  await button(page, 'Lưu vào ô').click()
  await confirm.getByRole('button', { name: 'Ghi đè' }).click()
  await expect(dialog(page).getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu trò chơi')
  const { rows, backups } = await readSaves(page)
  expect(rows.find((row) => row.slot === 'manual-01')).toMatchObject({
    revision: 2, body: { run: { nodeId: 'a0.0', decisions: [{ nodeId: 'q0', optionId: 'a' }] } },
  })
  expect(backups.find((row) => row.slot === 'manual-01')).toMatchObject({ revision: 1, body: { run: { nodeId: 'q0' } } })
})

test('S06 quick load restores a quick save after a dirty confirmation', async ({ page }) => {
  await start(page)
  await waitSaved(page, 0)
  const quickMenu = page.getByRole('navigation', { name: 'Điều khiển đọc' })
  await expect(quickMenu.getByRole('button', { name: /Tiếp/ })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Lời thoại' }).getByRole('navigation')).toHaveCount(0)
  await openMenu(page)
  await button(page, 'Lưu nhanh').click()
  await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu nhanh')
  await readTo(page, 'm0.2')
  await openMenu(page)
  await button(page, 'Tải nhanh').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Tải nhanh' }).click()
  await expectNode(page, graph.entry)
  await expect.poll(async () => (await readSaves(page)).profile?.continue?.slot).toBe('quick')
})

test('S11 Continue is offered for a finished run and restores End', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Core approved Chromium for S11')
  test.setTimeout(120_000)
  await start(page)
  const end = Object.keys(graph.nodes).find((id) => graph.nodes[id].kind === 'end')!
  await readTo(page, end)
  await waitSaved(page, 312)
  const before = await readSaves(page)
  await resume(page)
  await expect(screen(page)).toHaveAttribute('data-screen', 'end')
  expect((await readSaves(page)).rows).toEqual(before.rows)
})
