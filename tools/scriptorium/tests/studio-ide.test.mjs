import test from 'node:test'
import assert from 'node:assert/strict'
import {fuzzy} from '../src/studio/ide.mjs'
import {fromTemplate} from '../src/renaissance/hub.mjs'
import {routeTests} from '../src/studio/qa.mjs'
import {voiceScript,assetManifest} from '../src/studio/production.mjs'

test('fuzzy matching ranks direct, word-start and in-order matches', () => {
  assert.equal(fuzzy('xyz','Theme: Island dusk'),null)
  const direct = fuzzy('dusk','Theme: Island dusk'), scattered = fuzzy('tid','Theme: Island dusk')
  assert.ok(direct.score > scattered.score)
  assert.deepEqual(direct.marks,[[14,18]])
  assert.ok(fuzzy('ps','Playtest settings').score > fuzzy('ps','Copy last step').score,'word starts win')
  assert.ok(fuzzy('chìa','Mở chìa khóa'),'Vietnamese text matches')
  assert.ok(fuzzy('op','Open Production').score > fuzzy('op','Show snapshot props').score)
})

test('Vietnamese and English samples exercise every studio page', () => {
  for (const id of ['sample-vi','sample-en']) {
    const project = fromTemplate(id,'Sample')
    assert.equal(routeTests(project.graph).ok,true,id)
    assert.equal(project.studio.scenes.length,3)
    assert.equal(project.studio.scenes.flatMap(s => s.nodes).length,Object.keys(project.graph.nodes).length,'every node is in a scene')
    assert.ok(assetManifest(project.graph,{}).some(r => !r.defined),'shows an asset that still needs adding')
    assert.ok(voiceScript(project.graph,{notes:project.notes}).some(r => r.direction),'carries a voice direction')
  }
})
