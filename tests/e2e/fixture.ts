// Oracle for E2E: reads the generated fixture directly, never the app's runtime.
import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'

type RawNode = { kind: string; speaker?: string; text?: string; next?: string; options?: { id: string; label: string; next: string }[] }
export const graph = JSON.parse(
  readFileSync(new URL('../../src/content/mock/graph.json', import.meta.url), 'utf8'),
) as { entry: string; nodes: Record<string, RawNode> }

export const screen = (page: Page) => page.getByTestId('screen')

/** In a run, save/load, quick save/load, settings and return-to-title live in the system menu (P-004). */
export const systemMenu = (page: Page) => page.getByRole('navigation', { name: 'Menu hệ thống' })

export async function openMenu(page: Page) {
  if (await systemMenu(page).count()) return
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(systemMenu(page)).toBeVisible()
}

export async function closeMenu(page: Page) {
  if (!await systemMenu(page).count()) return
  await systemMenu(page).getByRole('button', { name: 'Đọc tiếp', exact: true }).click()
  await expect(systemMenu(page)).toHaveCount(0)
}

/** Asserts the page shows exactly this node, with text taken from the fixture. */
export async function expectNode(page: Page, nodeId: string) {
  await expect(screen(page)).toHaveAttribute('data-node-id', nodeId)
  const node = graph.nodes[nodeId]
  if (node.kind === 'line') await expect(page.getByTestId('line-text')).toHaveText(node.text!)
}

export async function start(page: Page, { reducedMotion = 'reduce' }: { reducedMotion?: 'reduce' | 'no-preference' } = {}) {
  await page.emulateMedia({ reducedMotion })
  await page.goto('/')
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(screen(page)).toHaveAttribute('data-node-id', graph.entry)
  if (reducedMotion === 'reduce') await expectNode(page, graph.entry)
}

/** Follows the fixture from the current on-screen node, choosing the first option when needed. */
export async function readTo(page: Page, target: string) {
  await closeMenu(page)
  let nodeId = (await screen(page).getAttribute('data-node-id'))!
  for (let step = 0; step < 400 && nodeId !== target; step++) {
    const node = graph.nodes[nodeId]
    if (!node || node.kind === 'end') break
    if (node.kind === 'line') {
      const advance = page.getByRole('button', { name: 'Tiếp', exact: true })
      await advance.click()
      if (await screen(page).getAttribute('data-node-id') === nodeId) await advance.click()
      nodeId = node.next!
      if (graph.nodes[nodeId].kind !== 'end') await expect(screen(page)).toHaveAttribute('data-node-id', nodeId)
    } else {
      const option = node.options![0]
      await page.getByRole('button', { name: option.label, exact: true }).click()
      nodeId = option.next
    }
  }
  if (graph.nodes[target].kind === 'end') {
    expect(nodeId).toBe(target)
    await expect(screen(page)).toHaveAttribute('data-screen', 'end')
  } else await expectNode(page, target)
}

export async function waitSaved(page: Page, seq: number) {
  await expect(screen(page)).toHaveAttribute('data-save-state', 'saved')
  await expect(screen(page)).toHaveAttribute('data-save-seq', String(seq))
}

type SaveRow = {
  slot: string
  revision: number
  writeSeq: number
  sum: string
  body: { run: { runId: string; nodeId: string; seq: number; decisions: { nodeId: string; optionId: string }[] } }
}
type SaveSnapshot = {
  rows: SaveRow[]
  backups: SaveRow[]
  profile: { leaseId: string; writeSeq: number; continue: { slot: string; writeSeq: number } | null } | null
}

export async function readSaves(page: Page): Promise<SaveSnapshot> {
  return page.evaluate(async () => {
    const dbInfo = (await indexedDB.databases()).find((info) => info.name === 'eccehomo')
    if (!dbInfo?.version) return { rows: [], backups: [], profile: null }
    const request = indexedDB.open('eccehomo', dbInfo.version)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      request.onupgradeneeded = () => request.transaction?.abort()
    })
    try {
      const tx = db.transaction(['saves', 'profile', 'saveBackups'])
      const result = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      const [rows, profile, backups] = await Promise.all([
        result(tx.objectStore('saves').getAll()),
        result(tx.objectStore('profile').get('default')),
        result(tx.objectStore('saveBackups').getAll()),
      ])
      return { rows, backups, profile: profile ?? null }
    } finally {
      db.close()
    }
  })
}
