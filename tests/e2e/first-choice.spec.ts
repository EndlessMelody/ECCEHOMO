// Task 1.5: Title -> m0.0 -> q0 -> a0.0 / b0.0 -> m1.0, on desktop and mobile.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { expectNode, screen, start } from './fixture'

async function readToQ0(page: Page) {
  for (let i = 0; i < 20; i++) {
    await expectNode(page, `m0.${i}`)
    await page.getByRole('button', { name: 'Tiếp' }).click()
  }
  await expectNode(page, 'q0')
}

for (const [optionId, label] of [['a', 'Mock A'], ['b', 'Mock B']] as const) {
  test(`choosing ${optionId} at q0 leads to ${optionId}0.0 and back to m1.0`, async ({ page }) => {
    await start(page)
    await readToQ0(page)
    await expect(page.getByRole('button', { name: 'Mock A' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mock B' })).toBeVisible()
    await page.getByRole('button', { name: label }).click()
    for (let i = 0; i < 5; i++) {
      await expectNode(page, `${optionId}0.${i}`)
      await page.getByRole('button', { name: 'Tiếp' }).click()
    }
    await expectNode(page, 'm1.0')
  })
}

test('double click on a choice moves exactly one step', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'double click is a desktop gesture')
  await start(page)
  await readToQ0(page)
  await page.getByRole('button', { name: 'Mock A' }).dblclick()
  await expectNode(page, 'a0.0')
})

test('tap on a choice then on the reading area moves one step each', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'touch only')
  await start(page)
  await readToQ0(page)
  await page.getByRole('button', { name: 'Mock B' }).tap()
  await expectNode(page, 'b0.0')
  await page.getByRole('region', { name: 'Lời thoại' }).tap({ position: { x: 8, y: 8 } })
  await expectNode(page, 'b0.1')
})

test('keyboard: Enter advances once per press and picks the focused option', async ({ page }) => {
  await start(page)
  await expect(page.getByRole('button', { name: 'Tiếp' })).toBeFocused()
  for (let i = 0; i < 20; i++) {
    await expectNode(page, `m0.${i}`)
    await page.keyboard.press('Enter')
  }
  await expectNode(page, 'q0')
  await expect(page.getByRole('button', { name: 'Mock A' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expectNode(page, 'a0.0')
  await expect(page.getByRole('button', { name: 'Tiếp' })).toBeFocused()
})

test('dialogue and choice screens have no axe violations', async ({ page }) => {
  await start(page)
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
  await readToQ0(page)
  await expect(screen(page)).toHaveAttribute('data-screen', 'choice')
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
})
