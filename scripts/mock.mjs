import assert from 'node:assert/strict'
import {mkdirSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const seed = Number(process.argv[2] ?? 42017)
assert(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff)
let s = seed
function int(n) {
  s = (Math.imul(s, 1664525) + 1013904223) >>> 0
  return Math.floor((s / 4294967296) * n)
}
const pool = 'mẫu chữ dòng thử ngắn dài hiển thị vùng trên dưới trái phải đậm nhạt rộng hẹp mức số kiểm tra'.split(' ')
const nodes = {}
function block(id, count, target) {
  for (let i=0; i<count; i++) {
    const key = id + '.' + i
    nodes[key] = {
      kind: 'line', speaker: 'SPK_' + int(4),
      text: Array.from({length: 20 + int(9)}, () => pool[int(pool.length)]).join(' '),
      next: i+1 < count ? id + '.' + (i+1) : target,
      background: null, actor: null, bgm: null, voice: null, video: null,
      cues: []
    }
  }
}
for (let i=0; i<12; i++) {
  block('m'+i, 20, 'q'+i)
  nodes['q'+i] = {kind:'choice', options:['a','b'].map(k => ({
    id:k, label:'Mock '+k.toUpperCase(), next:k+i+'.0'
  }))}
  for (const k of ['a','b']) block(k+i,5,i===11?'end':'m'+(i+1)+'.0')
}
nodes.end = {kind:'end'}
const graph = {schema:1, seed, entry:'m0.0', assets:{}, nodes}
const visited = new Set()
let min = Infinity, max = 0
for (let mask=0; mask<4096; mask++) {
  let id=graph.entry, lines=0, choices=0, words=0
  const seen = new Set()
  while (true) {
    assert(!seen.has(id), 'cycle '+id)
    seen.add(id)
    visited.add(id)
    const node=nodes[id]
    assert(node, 'missing '+id)
    if (node.kind==='end') break
    if (node.kind==='choice') {
      id=node.options[(mask >> choices) & 1].next
      choices++
    } else {
      lines++
      words+=node.text.split(' ').length
      id=node.next
    }
  }
  assert.equal(lines,300)
  assert.equal(choices,12)
  min=Math.min(min,words)
  max=Math.max(max,words)
}
assert.equal(visited.size,Object.keys(nodes).length)
const bytes=JSON.stringify(graph)
const hash=createHash('sha256').update(bytes).digest('hex')
mkdirSync('src/content/mock',{recursive:true})
writeFileSync('src/content/mock/graph.json',bytes)
console.log({seed,hash,nodes:visited.size,routes:4096,min,max,
  minutesAt160:[min/160+5,max/160+5]})
