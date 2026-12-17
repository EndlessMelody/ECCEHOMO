// Task 1.6: a whole route by keyboard, Title -> End -> Title -> Start.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { expectNode, graph, screen, start } from './fixture'

test('mask 0 route reaches End after 300 lines and 12 choices, then restarts clean', async ({ page }) => {
  test.setTimeout(180_000)
  await start(page)
  let lines = 0
  let choices = 0
  let nodeId = graph.entry
  for (let step = 0; step < 400; step++) {
    const node = graph.nodes[nodeId]
    if (node.kind === 'end') break
    await expectNode(page, nodeId)
    const key = await screen(page).getAttribute('data-key')
    // Focus is always on "Tiếp" or the first option (mask 0 = option a).
    await page.keyboard.press('Enter')
    await expect(screen(page)).not.toHaveAttribute('data-key', key!)
    if (node.kind === 'line') { lines++; nodeId = node.next! } else { choices++; nodeId = node.options![0].next }
  }
  expect(lines).toBe(300)
  expect(choices).toBe(12)
  await expect(screen(page)).toHaveAttribute('data-screen', 'end')
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])

  await page.getByRole('button', { name: 'Về màn hình đầu' }).click()
  await expect(screen(page)).toHaveAttribute('data-screen', 'title')
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expectNode(page, graph.entry)
})
