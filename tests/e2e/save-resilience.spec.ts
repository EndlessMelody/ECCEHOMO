import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { expectNode, openMenu, readSaves, readTo, screen, start, waitSaved } from './fixture'

test('S05 auto slots rotate, damaged rows fall back and remain exportable', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('damage-saves', (event) => {
      const slots = (event as CustomEvent<string[]>).detail
      const open = indexedDB.open('eccehomo', 1)
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('saves', 'readwrite')
        const store = tx.objectStore('saves')
        for (const slot of slots) {
          const read = store.get(slot)
          read.onsuccess = () => store.put({ ...read.result, sum: '0'.repeat(64) })
        }
        tx.oncomplete = () => { db.close(); document.documentElement.dataset.corrupted = slots.join(',') }
      }
    })
  })
  await start(page)
  await readTo(page, 'q1')
  await waitSaved(page, 46)
  const saved = await readSaves(page)
  expect(saved.rows.map((row) => row.slot)).toEqual(['auto-0', 'auto-1', 'auto-2'])
  expect(saved.backups).toMatchObject([{ slot: 'auto-0', revision: 1 }])
  const latest = saved.profile!.continue!.slot
  await page.evaluate((slot) => document.dispatchEvent(new CustomEvent('damage-saves', { detail: [slot] })), latest)
  await expect(page.locator('html')).toHaveAttribute('data-corrupted', latest)
  await page.reload()
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await expectNode(page, 'a0.0')
  const all = saved.rows.map((row) => row.slot)
  await page.evaluate((slots) => document.dispatchEvent(new CustomEvent('damage-saves', { detail: slots })), all)
  await expect(page.locator('html')).toHaveAttribute('data-corrupted', all.join(','))
  await page.reload()
  await page.getByRole('button', { name: 'Phục hồi', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Lưu/Tải' }).getByRole('button', { name: 'Tự động' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: new RegExp('^' + latest) }).click()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải bản lỗi' }).click()
  const raw = JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
  expect(raw).toMatchObject({ slot: latest, sum: '0'.repeat(64) })
  expect((await readSaves(page)).rows).toHaveLength(3)
})

test('S07 portable file round-trip and checksum rejection', async ({ page }) => {
  await start(page)
  await readTo(page, 'm0.2')
  await openMenu(page)
  await page.getByRole('button', { name: 'Lưu/Tải', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Xuất bản lưu' }).click()
  const bytes = await readFile((await (await download).path())!)
  const portable = JSON.parse(bytes.toString())
  expect(portable.save.run).toMatchObject({ nodeId: 'm0.2', seq: 2 })
  const importButton = dialog.getByRole('button', { name: 'Nhập bản lưu' })
  async function chooseFile(name: string, buffer: Buffer) {
    const picker = page.waitForEvent('filechooser')
    await importButton.click()
    await (await picker).setFiles({ name, mimeType: 'application/json', buffer })
  }
  await dialog.getByRole('button', { name: /^manual-05/ }).click()
  await chooseFile('save.json', bytes)
  await expect(dialog.getByText('Đã nhập vào manual-05.')).toBeVisible()
  await chooseFile('save.json', bytes)
  const confirm = page.getByRole('alertdialog')
  await expect(confirm.getByRole('button', { name: 'Nhập và ghi đè' })).toBeVisible()
  await confirm.getByRole('button', { name: 'Hủy' }).click()
  await expect(importButton).toBeFocused()
  await dialog.getByRole('button', { name: /^manual-06/ }).click()
  portable.save.run.seq = 3
  await chooseFile('bad.json', Buffer.from(JSON.stringify(portable)))
  await expect(dialog.getByText('Bản lưu bị hỏng.', { exact: true })).toBeVisible()
  const { rows } = await readSaves(page)
  expect(rows.find((row) => row.slot === 'manual-05')?.body).toEqual(JSON.parse(bytes.toString()).save)
  expect(rows.find((row) => row.slot === 'manual-05')?.revision).toBe(1)
  expect(rows.some((row) => row.slot === 'manual-06')).toBe(false)
})

test('S08 second tab can read saves but cannot write', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Core approved Chromium for S08')
  await start(page)
  await waitSaved(page, 0)
  const before = await readSaves(page)
  const reader = await context.newPage()
  await reader.goto('/')
  await reader.getByRole('button', { name: 'Tiếp tục' }).click()
  await expectNode(reader, 'm0.0')
  await expect(reader.getByText(/Tab này chỉ đọc/)).toBeVisible()
  await openMenu(reader)
  await expect(reader.getByRole('button', { name: 'Lưu nhanh' })).toBeDisabled()
  await reader.getByRole('button', { name: 'Lưu/Tải', exact: true }).click()
  const library = reader.getByRole('dialog', { name: 'Lưu/Tải' })
  await library.getByRole('button', { name: /^manual-01/ }).click()
  await expect(library.getByRole('button', { name: 'Lưu vào ô' })).toBeDisabled()
  await expect(library.getByRole('button', { name: 'Nhập bản lưu' })).toBeDisabled()
  await library.getByRole('button', { name: 'Tự động' }).click()
  await library.getByRole('button', { name: /^auto-0/ }).click()
  await expect(library.getByRole('button', { name: 'Tải bản lưu' })).toBeEnabled()
  await library.getByRole('button', { name: 'Đóng' }).click()
  await readTo(reader, 'q0')
  expect(await readSaves(reader)).toEqual(before)
  await reader.close()
  await openMenu(page)
  await page.getByRole('button', { name: 'Lưu nhanh' }).click()
  await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu')
})

test('S09 quota failure preserves gameplay and offers a portable export', async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'saves' && document.documentElement.dataset.failSave === 'true') {
        throw new DOMException('Test quota failure', 'QuotaExceededError')
      }
      return put.apply(this, args)
    }
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await start(page)
  await waitSaved(page, 0)
  const quickSave = page.getByRole('button', { name: 'Lưu nhanh', exact: true })
  const status = page.getByRole('status', { name: 'Trạng thái lưu' })
  await openMenu(page)
  await quickSave.click()
  await expect(status).toHaveText('Đã lưu')
  const before = await readSaves(page)
  await readTo(page, 'm0.1')
  await page.evaluate(() => { document.documentElement.dataset.failSave = 'true' })
  await openMenu(page)
  await quickSave.click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ghi đè' }).click()
  await expect(screen(page)).toHaveAttribute('data-save-state', 'error')
  await expect(page.getByRole('alert')).toContainText('Phiên này chỉ lưu tạm')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất bản lưu' }).click()
  const saved = JSON.parse(await readFile((await (await download).path())!, 'utf8'))
  expect(saved.save.run).toMatchObject({ nodeId: 'm0.1', seq: 1 })
  expect(await readSaves(page)).toEqual(before)
  await expect(status).toBeEmpty()
  expect(errors).toEqual([])
})

test('S10 a deferred autosave cannot supersede an accepted load', async ({ page }) => {
  await page.addInitScript(() => {
    const digest = crypto.subtle.digest.bind(crypto.subtle)
    crypto.subtle.digest = async (algorithm, data) => {
      if (new TextDecoder().decode(data).includes('"nodeId":"b0.0"')) {
        await new Promise<void>((resolve) => {
          document.addEventListener('release-save', () => resolve(), { once: true })
          document.documentElement.dataset.saveHeld = 'true'
        })
      }
      return digest(algorithm, data)
    }
  })
  await start(page)
  await readTo(page, 'q0')
  await waitSaved(page, 20)
  await openMenu(page)
  await page.getByRole('button', { name: 'Lưu nhanh' }).click()
  await expect(page.getByRole('status', { name: 'Trạng thái lưu' })).toHaveText('Đã lưu')
  const before = await readSaves(page)
  await page.getByRole('button', { name: 'Mock B' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-save-held', 'true')
  await openMenu(page)
  await page.getByRole('button', { name: 'Tải nhanh', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Tải nhanh' }).click()
  await expectNode(page, 'q0')
  await page.evaluate(() => document.dispatchEvent(new Event('release-save')))
  await expect.poll(async () => (await readSaves(page)).profile?.leaseId).not.toBe(before.profile?.leaseId)
  expect((await readSaves(page)).rows).toEqual(before.rows)
  await expect(screen(page)).toHaveAttribute('data-save-state', 'idle')
  await page.getByRole('button', { name: 'Mock A' }).click()
  await waitSaved(page, 21)
  await page.reload()
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await expectNode(page, 'a0.0')
})
