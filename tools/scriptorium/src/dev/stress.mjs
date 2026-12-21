// Deterministic, game-shaped graph generator for Scriptorium stress runs.
// Shape follows ECCEHOMO's runtime graph (schema 1): chapters of dialogue, 2–4 way
// choices whose branches rejoin, a few early endings, media references and cues.

export function stressGraph(target = 20000, seed = 42017) {
  let s = seed >>> 0
  const int = n => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return Math.floor((s / 4294967296) * n)
  }
  const words = 'ánh sáng nhà thờ chuông gió lời cầu nguyện bóng tối kính màu đá cổ tiếng vọng ký ức tro tàn bình minh chìa khóa cánh cửa im lặng'.split(' ')
  const speakers = ['NAR', 'Eliora', 'Cassian', 'Brother Ansel', 'The Warden', 'Mira']
  const assets = {}
  for (const id of ['bg.nave', 'bg.crypt', 'bg.bell', 'actor.eliora', 'actor.cassian', 'bgm.vigil', 'bgm.storm', 'sfx.bell', 'vo.eliora.01']) assets[id] = {}
  const nodes = {}
  let made = 0
  const line = (id, next) => {
    const media = int(9) === 0
    nodes[id] = {
      kind: 'line', speaker: speakers[int(speakers.length)],
      text: Array.from({length: 8 + int(22)}, () => words[int(words.length)]).join(' ') + '.',
      next,
      background: media ? ['bg.nave', 'bg.crypt', 'bg.bell'][int(3)] : null,
      actor: media && int(2) ? ['actor.eliora', 'actor.cassian'][int(2)] : null,
      bgm: media && !int(4) ? ['bgm.vigil', 'bgm.storm'][int(2)] : null,
      voice: null, video: null,
      cues: int(25) === 0 ? [{id: 'c' + made, atMs: 200 * int(20), assetId: 'sfx.bell'}] : [],
    }
    made++
  }
  // A run of `count` lines that ends at `target`. Returns the first ID.
  const run = (prefix, count, next) => {
    for (let i = count - 1; i >= 0; i--) { line(prefix + '.' + i, next); next = prefix + '.' + i }
    return next
  }
  nodes.end = {kind: 'end'}
  made++
  // Build backwards from the final ending so every node can reach an end and is reachable.
  let next = 'end', chapter = 0
  while (made < target) {
    const c = chapter++
    const join = run('c' + c + '.join', 3 + int(6), next)
    const options = 2 + int(3)
    const choice = 'c' + c + '.q'
    const branches = []
    for (let o = 0; o < options; o++) {
      const early = o === options - 1 && int(6) === 0
      const tail = early ? 'c' + c + '.end' + o : join
      if (early) { nodes[tail] = {kind: 'end'}; made++ }
      branches.push({id: String.fromCharCode(97 + o), label: 'Lựa chọn ' + (o + 1), next: run('c' + c + '.b' + o, 2 + int(9), tail)})
    }
    nodes[choice] = {kind: 'choice', options: branches}
    made++
    next = run('c' + c + '.m', 6 + int(30), choice)
  }
  return {schema: 1, seed, entry: next, assets, nodes}
}

