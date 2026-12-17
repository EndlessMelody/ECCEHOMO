// Oracle for E2E: reads the generated fixture directly, never the app's runtime.
import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'

type RawNode = { kind: string; speaker?: string; text?: string; next?: string; options?: { id: string; label: string; next: string }[] }
export const graph = JSON.parse(
  readFileSync(new URL('../../src/content/mock/graph.json', import.meta.url), 'utf8'),
) as { entry: string; nodes: Record<string, RawNode> }

export const screen = (page: Page) => page.getByTestId('screen')

/** Asserts the page shows exactly this node, with text taken from the fixture. */
export async function expectNode(page: Page, nodeId: string) {
  await expect(screen(page)).toHaveAttribute('data-node-id', nodeId)
  const node = graph.nodes[nodeId]
  if (node.kind === 'line') await expect(page.getByTestId('line-text')).toHaveText(node.text!)
}

export async function start(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expectNode(page, graph.entry)
}
