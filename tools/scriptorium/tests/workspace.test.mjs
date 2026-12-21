import { deepStrictEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'
import { normaliseLayout, workspacePresets } from '../src/foundation/workspace.mjs'

test('workspace layout treats stored data as untrusted and clamps dimensions', () => {
  const result = normaliseLayout({
    preset: 'compact', leftWidth: -10, rightWidth: 4000, leftHidden: 'false', rightHidden: false,
    defaultDock: 'unknown', viewId: '<img src=x>', docks: { 'demo.findings': 'left', broken: 'unknown' },
  })
  deepStrictEqual(result, {
    ...workspacePresets.compact, leftWidth: 174, rightWidth: 465, rightHidden: false,
    docks: { 'demo.findings': 'left' },
  })
})

test('workspace layout accepts responsive defaults and safe persisted views', () => {
  const result = normaliseLayout({
    preset: 'unknown', leftWidth: null, rightWidth: Infinity, defaultDock: 'center',
    viewId: 'scriptorium:tracking', docks: JSON.parse('{"__proto__":"right","journal":"center"}'),
  })
  equal(result.preset, 'standard')
  equal(result.leftWidth, null)
  equal(result.rightWidth, null)
  equal(result.defaultDock, 'center')
  equal(result.viewId, 'scriptorium:tracking')
  deepStrictEqual(result.docks, { journal: 'center' })
})
