import test from 'node:test'
import assert from 'node:assert/strict'
import {immutableJSON, validateManifest} from '../sdk/index.mjs'
import {manifest} from './manifest.mjs'
import activate from './entry.mjs'

const fixture = immutableJSON({
  projectId: 'noncanon-case',
  documentId: 'crossroads',
  contentVersion: 1,
  persistedRevision: 0,
  graph: {
    schema: 1,
    seed: 17,
    entry: 'crossroads',
    assets: {},
    nodes: {
      crossroads: {kind: 'choice', options: [
        {id: 'walnut', label: 'Đường cây hồ đào', next: 'grove'},
        {id: 'turn', label: 'Quay lại', next: 'home'},
      ]},
      grove: {
        kind: 'line', speaker: 'Nia', text: 'Sương sớm qua kẽ lá.', next: 'home',
        background: null, actor: null, bgm: null, voice: null, video: null, cues: [],
      },
      home: {kind: 'end'},
    },
  },
  sidecars: {},
})

test('manifest validates against the unpacked API and asks for read-only capability', () => {
  assert.deepEqual(validateManifest(manifest), manifest)
  assert.deepEqual(manifest.capabilities, ['narrative.read'])
  assert.throws(() => validateManifest({...manifest,apiVersion:2}), {code:'API_VERSION'})
})

test('consumer registers owned contributions, reads fresh immutable data and disposes', () => {
  let snapshot = fixture
  const commands = new Map()
  const views = new Map()
  function register(registry, id, value) {
    assert.equal(registry.has(id), false)
    registry.set(id, value)
    return {dispose: () => registry.delete(id)}
  }
  const extension = activate({
    snapshot: () => snapshot,
    registerCommand: (id, handler) => register(commands,id,handler),
    registerView: (id, render) => register(views,id,render),
  })
  const command = commands.get('independent.inventory.count')
  const render = views.get('independent.inventory.overview')
  assert.deepEqual(command(), {total:3,line:1,choice:1,end:1})
  assert.deepEqual(render(), {
    text:'Tổng số nút: 3',
    rows:[
      {label:'Lời thoại',detail:'1'},
      {label:'Lựa chọn',detail:'1'},
      {label:'Kết thúc',detail:'1'},
    ],
    actions:[{command:'independent.inventory.count',title:'Đếm nút trong đồ thị'}],
  })
  snapshot = immutableJSON({
    ...fixture,
    contentVersion:2,
    graph:{...fixture.graph,nodes:{...fixture.graph.nodes,elsewhere:{kind:'end'}}},
  })
  assert.deepEqual(command(), {total:4,line:1,choice:1,end:2})
  assert.equal(render().text,'Tổng số nút: 4')
  assert.equal(Object.keys(fixture.graph.nodes).length,3)
  extension.dispose()
  assert.equal(commands.size,0)
  assert.equal(views.size,0)
})