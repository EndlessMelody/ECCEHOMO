import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Smoke test for the Astryx shell (§7.1). Replace with T03–T16 as screens land.
test('start button renders, takes keyboard focus, and has no axe violations', async ({ page }) => {
  const failed: string[] = []
  page.on('response', (res) => { if (res.status() >= 400) failed.push(`${res.status()} ${res.url()}`) })
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))

  await page.goto('/')
  const start = page.getByRole('button', { name: 'Bắt đầu' })
  await expect(start).toBeVisible()

  await page.keyboard.press('Tab')
  await expect(start).toBeFocused()

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map((v) => v.id)).toEqual([])

  expect(failed.filter((f) => !f.endsWith('/favicon.ico'))).toEqual([])
  expect(errors).toEqual([])
})
