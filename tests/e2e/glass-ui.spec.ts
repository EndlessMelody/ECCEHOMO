// Glass UI & Psyche (Melody's brief): lobby hierarchy, icon quick menu with click captions,
// layered dialogue, Psyche stats/inventory and Settings tab memory.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { expectNode, graph, openMenu, readTo, screen, start, waitSaved } from './fixture'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const quick = (page: Page) => page.getByRole('navigation', { name: 'Điều khiển đọc' })
const caption = (page: Page) => page.getByTestId('glass-caption')
const node = (page: Page) => screen(page).getAttribute('data-node-id')
const expanded = JSON.stringify({ v: 2, gameplay: { quickMenu: 'expanded' } })

test('Lobby shows one primary capsule, chosen from validated saves without a flash', async ({ page }) => {
  await page.goto('/')
  const primary = page.locator('[data-cta="primary"]')
  await expect(primary).toHaveCount(1)
  await expect(primary).toHaveAccessibleName('Bắt đầu')
  await expect(page.getByText(/Kickstarter/)).toHaveCount(0)
  // Secondary band never repeats the primary action.
  await expect(page.getByRole('group', { name: 'Lựa chọn khác' }).getByRole('button')).toHaveText(['Tải trò chơi'])
  const utility = page.getByRole('group', { name: 'Tiện ích' }).getByRole('button')
  await expect(utility).toHaveCount(3)
  await expect(utility.filter({ hasText: /\S/ })).toHaveCount(0)
  expect(await utility.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))).toEqual(['Thư viện', 'Cài đặt', 'Thông tin'])
  expect(await page.locator('[title]').count()).toBe(0)
  // Hierarchy has cues besides colour: the capsule is larger and has a rim; secondary words have none.
  const [p, s] = await Promise.all([primary.boundingBox(), button(page, 'Tải trò chơi').boundingBox()])
  expect(p!.height).toBeGreaterThan(s!.height)
  await expect(primary).not.toHaveCSS('border-top-style', 'none')
  await expect(button(page, 'Tải trò chơi')).toHaveCSS('border-top-style', 'none')

  // Disabled utility explains itself with a caption instead of hover text.
  // aria-disabled stays focusable and clickable for people; Playwright needs `force` to click it.
  await button(page, 'Thư viện').click({ force: true })
  await expect(caption(page)).toHaveText('Thư viện · Bản này chưa có tư liệu trong thư viện.')

  // With a save, the very first CTA ever painted is Tiếp tục (or the blank pending capsule), never Bắt đầu.
  await start(page)
  await waitSaved(page, 0)
  await page.addInitScript(() => {
    const seen: string[] = []
    Object.assign(window, { __ctaStates: seen })
    new MutationObserver(() => {
      const state = document.querySelector('[data-testid="title-primary"]')?.getAttribute('data-state')
      if (state && seen.at(-1) !== state) seen.push(state)
    }).observe(document, { subtree: true, childList: true, attributes: true })
  })
  await page.reload()
  await expect(page.locator('[data-cta="primary"]')).toHaveAccessibleName('Tiếp tục')
  const states = await page.evaluate(() => (window as unknown as { __ctaStates: string[] }).__ctaStates)
  expect(states).not.toContain('start')
  expect(states.at(-1)).toBe('continue')
  await expect(page.locator('[data-cta="primary"]')).toHaveAccessibleDescription(/Đã chơi|“/)
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
})

test('Quick menu is icon-only, grouped, captioned on click and never advances the line', async ({ page }, info) => {
  await page.addInitScript((prefs) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('eccehomo.preferences', prefs); sessionStorage.setItem('seeded', '1') } }, expanded)
  await start(page)
  const nav = quick(page)
  const mobile = info.project.name === 'mobile'
  await expect(nav.getByRole('group')).toHaveCount(mobile ? 2 : 3)
  const buttons = nav.getByRole('button')
  for (const box of await buttons.evaluateAll((all) => all.map((b) => [b.getBoundingClientRect().width, b.getBoundingClientRect().height, b.textContent!.trim(), b.hasAttribute('title')] as const))) {
    expect(box[0]).toBeGreaterThanOrEqual(44)
    expect(box[1]).toBeGreaterThanOrEqual(44)
    expect(box[2]).toBe('')
    expect(box[3]).toBe(false)
  }
  const names = await buttons.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))
  expect(names).toEqual(mobile
    ? ['Nhật ký', 'Tự động', 'Bỏ qua', 'Ẩn giao diện', 'Menu']
    : ['Nhật ký', 'Tự động', 'Bỏ qua', 'Lưu nhanh', 'Tải nhanh', 'Ẩn giao diện', 'Cài đặt', 'Menu'])
  // The quick menu sits above the dialogue body, on the right.
  const [hud, body] = await Promise.all([nav.boundingBox(), page.getByTestId('dialogue-body').boundingBox()])
  expect(hud!.y + hud!.height).toBeLessThanOrEqual(body!.y + 1)
  expect(hud!.x + hud!.width).toBeGreaterThan(body!.x + body!.width * 0.6)

  const before = await node(page)
  // Toggle Auto on and off: caption shows the new state, ~1.5 s, then leaves. The line never moves.
  const auto = nav.getByRole('button', { name: 'Tự động' })
  await auto.click()
  await expect(caption(page)).toHaveText('Tự động · Bật')
  await auto.click()
  await expect(caption(page)).toHaveText('Tự động · Tắt')
  const shown = Date.now()
  await page.waitForTimeout(900)
  await expect(caption(page)).toHaveText('Tự động · Tắt')
  await expect(caption(page)).toHaveText('', { timeout: 2000 })
  expect(Date.now() - shown).toBeLessThan(2600)
  expect(await node(page)).toBe(before)

  // Disabled actions explain themselves and do nothing.
  const skip = nav.getByRole('button', { name: 'Bỏ qua' })
  await expect(skip).toHaveAttribute('aria-disabled', 'true')
  await expect(skip).toHaveAccessibleDescription('Chỉ bỏ qua lời thoại đã đọc')
  await skip.click({ force: true })
  await expect(caption(page)).toHaveText('Bỏ qua · Chỉ bỏ qua lời thoại đã đọc')
  await expect(skip).toHaveAttribute('aria-pressed', 'false')
  if (!mobile) {
    await nav.getByRole('button', { name: 'Tải nhanh' }).click({ force: true })
    await expect(caption(page)).toHaveText('Tải nhanh · Chưa có bản lưu nhanh')
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
  }
  // Keyboard activation of an icon never advances either.
  await auto.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  expect(await node(page)).toBe(before)
  await auto.press('Space')
  await expect(auto).toHaveAttribute('aria-pressed', 'false')

  // Narrow screens move Progress and Settings to the system menu (the overflow).
  if (mobile) {
    await openMenu(page)
    const menu = page.getByRole('navigation', { name: 'Menu hệ thống' })
    for (const name of ['Lưu nhanh', 'Tải nhanh', 'Cài đặt']) await expect(menu.getByRole('button', { name, exact: true })).toBeVisible()
  }
})

test('Dialogue is layered glass with a stem to the nameplate and 2–3 lines at 1920×1080', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Reference size check runs once')
  await page.setViewportSize({ width: 1920, height: 1080 })
  await start(page)
  const line = page.getByTestId('line')
  const size = parseFloat(await line.evaluate((el) => getComputedStyle(el).fontSize))
  expect(size).toBeGreaterThanOrEqual(32)
  expect(size).toBeLessThanOrEqual(38)
  const lines = await line.evaluate((el) => Math.round(el.querySelector('span')!.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
  expect(lines).toBeGreaterThanOrEqual(1)
  expect(lines).toBeLessThanOrEqual(3)
  const [plate, stem, body] = await Promise.all([page.getByTestId('speaker').boundingBox(), page.getByTestId('name-stem').boundingBox(), page.getByTestId('dialogue-body').boundingBox()])
  expect(stem!.y).toBeGreaterThanOrEqual(plate!.y + plate!.height - 2)
  expect(stem!.y + stem!.height).toBeGreaterThanOrEqual(body!.y)
  expect(plate!.x).toBeLessThan(body!.x + body!.width / 3)
  await expect(page.getByTestId('character-rail')).toBeVisible()
  await expect(page.getByTestId('dialogue-body')).not.toHaveCSS('backdrop-filter', 'none')
  // No blur on anything the size of the screen.
  const wideBlur = await page.evaluate(() => [...document.querySelectorAll('*')].filter((el) => {
    const style = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return style.backdropFilter !== 'none' && r.width * r.height > innerWidth * innerHeight * 0.5
  }).length)
  expect(wideBlur).toBe(0)
})

test('Psyche: the brass key is taken at q0, spent at q1 and restored exactly once by a load', async ({ page }) => {
  test.setTimeout(90_000)
  await start(page)
  await readTo(page, 'q0')
  await expect(button(page, 'Mock A')).toHaveAccessibleDescription('Cầm lấy chìa khóa đồng')
  await button(page, 'Mock A').click()
  await expectNode(page, 'a0.0')
  const bag = page.getByTestId('rail-bag')
  await expect(bag).toHaveAccessibleName('Hành trang · 1 vật phẩm')
  await bag.click()
  const panel = page.getByRole('dialog', { name: 'Hồ sơ Eliora' })
  await expect(panel.getByTestId('count-brass-key')).toHaveText('× 1')
  await panel.getByRole('button', { name: 'Trở lại đọc' }).click()
  await expect(bag).toBeFocused()

  await readTo(page, 'q1')
  await openMenu(page)
  await button(page, 'Lưu nhanh').click()
  await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu nhanh')
  await button(page, 'Mock A').click()
  await expectNode(page, 'a1.0')
  await page.getByTestId('rail-bag').click()
  await expect(panel.getByTestId('count-brass-key')).toHaveText('× 0')
  await expect(panel.locator('[data-memory="chapel"]')).toHaveAttribute('data-unlocked', 'true')
  await page.keyboard.press('Escape')

  await openMenu(page)
  await button(page, 'Tải nhanh').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Tải nhanh' }).click()
  await expect(screen(page)).toHaveAttribute('data-node-id', 'q1')
  await openMenu(page)
  await button(page, 'Hồ sơ Eliora').click()
  await panel.getByRole('tab', { name: 'Hành trang' }).click()
  await expect(panel.locator('[data-item="brass-key"]')).toHaveCount(1)
  await expect(panel.getByTestId('count-brass-key')).toHaveText('× 1')
  await expect(panel.locator('[data-memory="chapel"]')).toHaveAttribute('data-unlocked', 'false')
})

test('Inspecting Psyche pauses Auto and the reveal', async ({ page }) => {
  await start(page)
  await readTo(page, graph.nodes[graph.entry].next!)
  const at = await node(page)
  await quick(page).getByRole('button', { name: 'Tự động' }).click()
  await page.getByTestId('rail-profile').click()
  const panel = page.getByRole('dialog', { name: 'Hồ sơ Eliora' })
  await expect(panel.getByRole('meter', { name: 'Ý chí' })).toHaveAttribute('aria-valuenow', '4')
  await page.waitForTimeout(6000)
  expect(await node(page)).toBe(at)
  await panel.getByRole('button', { name: 'Trở lại đọc' }).click()
  await expect.poll(() => node(page), { timeout: 15000 }).not.toBe(at)
})

test('Settings remembers its tab and groups each tab into sections', async ({ page }) => {
  await start(page)
  await waitSaved(page, 0)
  await quick(page).getByRole('button', { name: 'Menu' }).click()
  await button(page, 'Cài đặt').click()
  const dialog = page.getByRole('dialog', { name: 'Cài đặt' })
  await expect(dialog.getByRole('heading', { name: 'Nhịp đọc' })).toBeVisible()
  await expect(dialog.locator('figure').getByText('Eliora', { exact: true }).first()).toBeVisible()
  await dialog.getByRole('tab', { name: 'Trò chơi' }).click()
  await expect(dialog.getByRole('heading', { name: 'Menu nhanh' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Xong' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await page.keyboard.press('s')
  await expect(dialog.getByRole('tab', { name: 'Trò chơi' })).toHaveAttribute('aria-selected', 'true')
  // Reset actions are secondary: Xong is the only primary button in the footer.
  await expect(dialog.getByRole('button', { name: 'Khôi phục tab này' })).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('A tap on the faded quick menu only reveals it', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'Touch behaviour')
  await start(page)
  const nav = quick(page)
  await expect(nav).toHaveAttribute('data-idle', 'true', { timeout: 8000 })
  const before = await node(page)
  await nav.getByRole('button', { name: 'Menu', exact: true }).tap()
  await expect(nav).toHaveAttribute('data-idle', 'false')
  await expect(page.getByRole('navigation', { name: 'Menu hệ thống' })).toHaveCount(0)
  expect(await node(page)).toBe(before)
  await nav.getByRole('button', { name: 'Menu', exact: true }).tap()
  await expect(page.getByRole('navigation', { name: 'Menu hệ thống' })).toBeVisible()
})
