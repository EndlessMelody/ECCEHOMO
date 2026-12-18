import { writeFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Request } from '@playwright/test'
import { expectNode, graph, openMenu, readSaves, screen, waitSaved } from './fixture'

function observeBrowser() {
  const media: string[] = []
  const timers = new Set<number>()
  const frames = new Set<number>()
  const registrations = new Map<string, Set<EventListenerOrEventListenerObject>>()
  const targetTag = (target: EventTarget) => target === document ? 'document' : target === window ? 'window' : null
  const capture = (options?: boolean | EventListenerOptions) => typeof options === 'boolean' ? options : !!options?.capture
  const key = (target: EventTarget, type: string, options?: boolean | EventListenerOptions) =>
    targetTag(target) + ':' + type + ':' + capture(options)
  const add = EventTarget.prototype.addEventListener
  const remove = EventTarget.prototype.removeEventListener
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (listener && targetTag(this) && !(typeof options === 'object' && (options.once || options.signal))) {
      const id = key(this, type, options)
      const listeners = registrations.get(id) ?? new Set()
      listeners.add(listener)
      registrations.set(id, listeners)
    }
    return add.call(this, type, listener, options)
  }
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    if (listener && targetTag(this)) registrations.get(key(this, type, options))?.delete(listener)
    return remove.call(this, type, listener, options)
  }
  const set = window.setTimeout.bind(window)
  const clear = window.clearTimeout.bind(window)
  window.setTimeout = (fn, delay, ...args) => {
    if (typeof fn !== 'function') return set(fn, delay, ...args)
    const id = set((...values) => { timers.delete(id); fn(...values) }, delay, ...args)
    timers.add(id)
    return id
  }
  window.clearTimeout = (id) => { timers.delete(id); clear(id) }
  const frame = window.requestAnimationFrame.bind(window)
  const cancelFrame = window.cancelAnimationFrame.bind(window)
  window.requestAnimationFrame = (fn) => {
    const id = frame((time) => { frames.delete(id); fn(time) })
    frames.add(id)
    return id
  }
  window.cancelAnimationFrame = (id) => { frames.delete(id); cancelFrame(id) }
  const create = Document.prototype.createElement
  Document.prototype.createElement = function (name: string, options?: ElementCreationOptions) {
    if (/^(audio|video|img|source|track)$/i.test(name)) media.push('create:' + name)
    return create.call(this, name, options)
  }
  for (const method of ['play', 'load'] as const) {
    const original = HTMLMediaElement.prototype[method]
    Object.defineProperty(HTMLMediaElement.prototype, method, {
      configurable: true, writable: true,
      value(this: HTMLMediaElement) { media.push(this.localName + ':' + method); return original.call(this) },
    })
  }
  for (const [prototype, attribute] of [
    [HTMLMediaElement.prototype, 'src'], [HTMLMediaElement.prototype, 'srcObject'], [HTMLImageElement.prototype, 'src'],
  ] as const) {
    const prop = Object.getOwnPropertyDescriptor(prototype, attribute)
    if (prop?.set) Object.defineProperty(prototype, attribute, {
      ...prop,
      set(value) { media.push(this.localName + ':' + attribute); prop.set!.call(this, value) },
    })
  }
  for (const name of ['Audio', 'AudioContext', 'webkitAudioContext'] as const) {
    const ctor = Reflect.get(window, name)
    if (typeof ctor === 'function') Reflect.set(window, name, new Proxy(ctor, {
      construct(target, args, newTarget) {
        media.push('construct:' + name)
        return Reflect.construct(target, args, newTarget)
      },
    }))
  }
  const selector = 'audio,video,img,source,track,link[rel="preload"][as="image"],link[rel="preload"][as="audio"],link[rel="preload"][as="video"]'
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes' && mutation.target instanceof Element && mutation.target.matches(selector)) {
        media.push('attribute:' + mutation.attributeName)
      }
      for (const node of mutation.addedNodes) {
        if (node instanceof Element && (node.matches(selector) || node.querySelector(selector))) media.push('mounted:' + node.localName)
      }
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcset', 'href', 'as', 'rel'] })
  Object.defineProperty(window, '__multimodalEvidence', {
    value: () => ({
      media: [...media], timers: timers.size, frames: frames.size,
      listeners: Object.fromEntries([...registrations].map(([id, listeners]) => [id, listeners.size]).filter(([, count]) => count)),
      serviceWorker: navigator.serviceWorker?.controller?.scriptURL ?? null,
      navigations: performance.getEntriesByType('navigation').length,
    }),
  })
}

type WindowEvidence = {
  media: string[]; timers: number; frames: number; listeners: Record<string, number>; serviceWorker: string | null; navigations: number
}
const state = (page: Page) => page.evaluate(() =>
  (window as unknown as { __multimodalEvidence(): WindowEvidence }).__multimodalEvidence())
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

function classify(url: string, type: string, origin: string) {
  const parsed = new URL(url)
  if (parsed.origin !== origin) return 'unknown'
  if (parsed.pathname === '/' && type === 'document') return 'shell'
  if (/^\/assets\/figtree-(?:latin|latin-ext)-[4567]00-normal-[\w-]+\.woff2$/.test(parsed.pathname) && type === 'font') return 'Astryx UI font'
  if (/^\/assets\/CathedralCanvas-[\w-]+\.(js|css)$/.test(parsed.pathname) && /^(script|stylesheet)$/.test(type)) return 'cathedral'
  if (/^\/assets\/(index|cutText|Tooltip)-[\w-]+\.(js|css)$/.test(parsed.pathname) && /^(script|stylesheet)$/.test(type)) return 'shell'
  if (type === 'media' || type === 'image') return 'unclassified media'
  return 'unknown'
}

async function collect(page: Page, browserName: string) {
  const records = new Map<Request, { url: string; type: string; terminal: string; status?: number; serviceWorker?: boolean }>()
  const initiators: { id: string; url: string; type: string; source?: string; terminal?: string; cache?: string }[] = []
  const context = page.context()
  context.on('request', (r) => records.set(r, { url: r.url(), type: r.resourceType(), terminal: 'pending' }))
  context.on('response', (r) => {
    const entry = records.get(r.request())
    if (entry) Object.assign(entry, { status: r.status(), serviceWorker: r.fromServiceWorker() })
  })
  context.on('requestfinished', (r) => { const entry = records.get(r); if (entry) entry.terminal = 'finished' })
  context.on('requestfailed', (r) => { const entry = records.get(r); if (entry) entry.terminal = r.failure()?.errorText ?? 'failed' })
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Network.enable')
    cdp.on('Network.requestWillBeSent', ({ requestId, request, initiator, redirectResponse }) => {
      if (redirectResponse) {
        const prior = initiators.findLast((entry) => entry.id === requestId)
        if (prior) prior.terminal = 'redirect'
      }
      initiators.push({ id: requestId, url: request.url, type: initiator.type, source: initiator.url ?? initiator.stack?.callFrames[0]?.url })
    })
    cdp.on('Network.loadingFinished', ({ requestId }) => {
      const entry = initiators.findLast((item) => item.id === requestId)
      if (entry) entry.terminal = 'finished'
    })
    cdp.on('Network.loadingFailed', ({ requestId, errorText }) => {
      const entry = initiators.findLast((item) => item.id === requestId)
      if (entry) entry.terminal = errorText
    })
    cdp.on('Network.requestServedFromCache', ({ requestId }) => {
      const entry = initiators.findLast((item) => item.id === requestId)
      if (entry) entry.cache = 'served from browser cache'
    })
  }
  await page.addInitScript(observeBrowser)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  return async () => {
    const origin = new URL(page.url()).origin
    const ledger = [...records.values()].map((entry) => ({
      ...entry, owner: classify(entry.url, entry.type, origin), initiators: initiators.filter((i) => i.url === entry.url),
    }))
    const unmatched = initiators.filter((init, i) =>
      initiators.slice(0, i + 1).filter((prior) => prior.url === init.url).length > ledger.filter((item) => item.url === init.url).length)
    const browser = await state(page)
    await artifact('request-and-media-ledger', {
      freshContext: true, interception: false, cache: 'browser defaults, no manual suppression',
      initiatorDetail: browserName === 'chromium' ? 'CDP + request type' : 'resource type and local build asset paths',
      browser, ledger, unmatched, errors,
    })
    expect(unmatched).toEqual([])
    expect(ledger.filter((e) => ['unknown', 'unclassified media'].includes(e.owner))).toEqual([])
    expect(browser.media).toEqual([])
    expect(browser.serviceWorker).toBeNull()
    expect(errors).toEqual([])
  }
}

async function artifact(name: string, data: unknown) {
  const path = test.info().outputPath(name + '.json')
  await writeFile(path, JSON.stringify(data, null, 2))
  await test.info().attach(name, { contentType: 'application/json', path })
}

async function capture(page: Page, name: string) {
  if (!process.env.IV_CAPTURE) return
  await page.screenshot({ path: test.info().outputPath(name + '.png'), animations: 'disabled' })
}

function viewport() {
  const [width, height] = (process.env.IV_VIEWPORT ?? '').split('x').map(Number)
  return width && height ? { width, height } : undefined
}

async function start(page: Page) {
  await button(page, 'Bắt đầu').click()
  await expectNode(page, graph.entry)
}

async function returnToTitle(page: Page) {
  await button(page, 'Về màn hình đầu').click()
  const confirm = page.getByRole('alertdialog')
  if (await confirm.isVisible()) await confirm.getByRole('button', { name: 'Về màn hình đầu', exact: true }).click()
  await expect(screen(page)).toHaveAttribute('data-screen', 'title')
  await expect(button(page, 'Tiếp tục')).toBeEnabled()
}

for (const first of ['a', 'b']) {
  test(`empty-media route ${first.toUpperCase()} round-trips a line and reaches End`, async ({ page, browserName }) => {
    test.setTimeout(180_000)
    const checkLedger = await collect(page, browserName)
    const size = viewport()
    if (size) await page.setViewportSize(size)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(process.env.IV_MODE === 'webgl' ? '/?env=low' : '/?env=off')
    await expect(button(page, 'Bắt đầu')).toBeVisible()
    await capture(page, 'title')
    await start(page)
    await capture(page, 'first-line')
    let nodeId = graph.entry
    const decisions: { nodeId: string; optionId: string }[] = []
    let lines = 0
    while (graph.nodes[nodeId].kind !== 'end') {
      const node = graph.nodes[nodeId]
      await expectNode(page, nodeId)
      if (node.kind === 'choice') {
        if (nodeId === 'q0') {
          await capture(page, 'q0')
          await page.clock.install()
          await page.clock.fastForward(60_000)
          await expectNode(page, 'q0')
        }
        const option = node.options!.find((item) => item.id === (nodeId === 'q0' ? first : 'a'))!
        decisions.push({ nodeId, optionId: option.id })
        await button(page, option.label).click()
        nodeId = option.next
      } else {
        lines++
        if (nodeId === first + '0.0') {
          await openMenu(page)
          await button(page, 'Lưu nhanh').click()
          await waitSaved(page, 21)
          await expect(page.getByText('Đã lưu nhanh', { exact: true })).toBeVisible()
          await button(page, 'Tiếp').click()
          await expectNode(page, node.next!)
          await openMenu(page)
          await button(page, 'Tải nhanh').click()
          await page.getByRole('alertdialog').getByRole('button', { name: 'Tải nhanh' }).click()
          await expectNode(page, nodeId)
          await capture(page, 'restored-line')
        }
        if (node.next === 'q0') await page.keyboard.press('a')
        await button(page, 'Tiếp').click()
        nodeId = node.next!
      }
    }
    expect(lines).toBe(300)
    expect(decisions).toHaveLength(12)
    expect(decisions[0]).toEqual({ nodeId: 'q0', optionId: first })
    await expect(screen(page)).toHaveAttribute('data-screen', 'end')
    await waitSaved(page, 312)
    expect((await readSaves(page)).rows.find((r) => r.body.run.seq === 312)?.body.run.decisions).toEqual(decisions)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    await capture(page, 'end')
    await returnToTitle(page)
    await capture(page, 'return-title')
    await checkLedger()
  })
}

test('30 same-page cycles preserve browser resource baseline and one-step input', async ({ page, browserName }) => {
  test.setTimeout(180_000)
  const checkLedger = await collect(page, browserName)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?env=off')
  const checkpoints: { cycle: number; state: WindowEvidence }[] = []
  for (let cycle = 0; cycle <= 30; cycle++) {
    await start(page)
    await button(page, 'Tiếp').click()
    await expectNode(page, graph.nodes[graph.entry].next!)
    await openMenu(page)
    await returnToTitle(page)
    if ([0, 1, 10, 20, 30].includes(cycle)) {
      await expect.poll(async () => [(await state(page)).timers, (await state(page)).frames]).toEqual([0, 0])
      checkpoints.push({ cycle, state: await state(page) })
    }
  }
  await artifact('browser-resource-deltas', checkpoints)
  expect(checkpoints[0].state.navigations).toBe(1)
  for (const checkpoint of checkpoints) expect(checkpoint.state).toEqual(checkpoints[0].state)
  await checkLedger()
})

test('media observer sees a detached element and source in isolation', async ({ page }) => {
  await page.addInitScript(observeBrowser)
  await page.goto('about:blank')
  await page.evaluate(() => {
    const detached = document.createElement('video')
    detached.srcObject = null
    detached.load()
    document.body.append(detached)
    detached.remove()
  })
  expect((await state(page)).media).toEqual(['create:video', 'video:srcObject', 'video:load', 'mounted:video'])
})
