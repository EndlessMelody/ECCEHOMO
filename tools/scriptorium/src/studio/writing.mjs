// Writing tools for Vietnamese and English dialogue. Pure functions over graph schema 1, no DOM.
import {links} from '../domain/project.mjs'

const lineNodes = graph => Object.entries(graph.nodes).filter(([,node]) => node?.kind === 'line')
// Every player-visible string with a stable key: node text, and option labels.
export function textEntries(graph) {
  const out = []
  for (const [id,node] of Object.entries(graph.nodes)) {
    if (node?.kind === 'line' && typeof node.text === 'string') out.push({key:id+'#text',node:id,field:'text',speaker:node.speaker,text:node.text})
    if (node?.kind === 'choice') node.options.forEach((option,i) => {
      if (typeof option.label === 'string') out.push({key:id+'#'+option.id,node:id,field:'options.'+i+'.label',speaker:null,text:option.label})
    })
  }
  return out
}

// ---------- Unicode and typography ----------
// Vietnamese typed on some keyboards arrives decomposed (NFD): 'ế' as e + U+0302 + U+0301. It looks the same
// but breaks search, sorting and the content hash. NFC fixes it without changing what the player sees.
export const needsNfc = text => typeof text === 'string' && text !== text.normalize('NFC')

const typographyRules = [
  ['ellipsis',/\.{3}/g,'…','Three dots → ellipsis'],
  ['spaces',/ {2,}/g,' ','Repeated spaces'],
  ['space-before',/ +([,.;:!?…])/g,'$1','Space before punctuation'],
  ['dash',/(^|\s)--?(?=\s|$)/g,'$1—','Hyphen used as a dash'],
  ['trailing',/^\s+|\s+$/g,'','Leading or trailing space'],
  ['quotes',/"([^"\n]*)"/g,'“$1”','Straight quotes → curly quotes'],
  ['apostrophe',/(\p{L})'(\p{L})/gu,'$1’$2','Straight apostrophe']
]
export const typographyRuleIds = typographyRules.map(([id,,,label]) => ({id,label}))

export function fixTypography(text,enabled = typographyRules.map(rule => rule[0])) {
  let out = text.normalize('NFC')
  for (const [id,pattern,replacement] of typographyRules) if (enabled.includes(id)) out = out.replace(pattern,replacement)
  return out
}

// Proposed changes across the story. Each item can be applied on its own.
export function typographyReport(graph,enabled) {
  const changes = []
  for (const entry of textEntries(graph)) {
    const fixed = fixTypography(entry.text,enabled)
    if (fixed !== entry.text) changes.push({...entry,fixed,nfc:needsNfc(entry.text)})
  }
  return changes
}

// ---------- spelling: project dictionary and likely typos ----------
const wordPattern = /\p{L}[\p{L}\p{M}’'-]*/gu
export const words = text => (text.normalize('NFC').toLocaleLowerCase('vi').match(wordPattern) ?? [])

export function editDistance(a,b,limit = 2) {
  if (Math.abs(a.length-b.length) > limit) return limit+1
  let prev = Array.from({length:b.length+1},(_,i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(a[i-1] === b[j-1] ? 0 : 1))
      best = Math.min(best,row[j])
    }
    if (best > limit) return limit+1
    prev = row
  }
  return prev[b.length]
}

// Without a bundled dictionary, a typo shows up as a rare word one edit away from a common one
// ("nguời" next to 300 × "người"). Words in the project dictionary are never flagged.
export function spellingReport(graph,dictionary = []) {
  const allowed = new Set(dictionary.map(word => word.normalize('NFC').toLocaleLowerCase('vi')))
  const counts = new Map(), where = new Map()
  for (const entry of textEntries(graph)) for (const word of words(entry.text)) {
    counts.set(word,(counts.get(word) ?? 0)+1)
    if (!where.has(word)) where.set(word,[])
    if (where.get(word).length < 5) where.get(word).push(entry.node)
  }
  // Symmetric-delete index: two words within one edit share the word itself or a one-letter deletion.
  const chars = word => Array.from(word)
  const variants = word => {const c = chars(word); const out = new Set([word]); for (let i = 0; i < c.length; i++) out.add(c.slice(0,i).join('')+c.slice(i+1).join('')); return out}
  const index = new Map()
  for (const [word,n] of counts) if (n >= 5) for (const v of variants(word)) {
    if (!index.has(v)) index.set(v,[])
    index.get(v).push(word)
  }
  const suspects = []
  for (const [word,n] of counts) {
    if (n > 2 || chars(word).length < 3 || allowed.has(word)) continue
    let best = null
    for (const v of variants(word)) for (const other of index.get(v) ?? []) {
      const m = counts.get(other)
      if (other === word || m < n*10 || (best && best[1] >= m)) continue
      if (editDistance(chars(word),chars(other),1) <= 1) best = [other,m]
    }
    if (best) suspects.push({word,count:n,suggestion:best[0],suggestionCount:best[1],nodes:where.get(word)})
  }
  return suspects.sort((a,b) => b.suggestionCount-a.suggestionCount).slice(0,300)
}

// Speaker names that are probably the same person spelled differently ("Eliora" / "Elíora" / "eliora").
export function speakerVariants(graph) {
  const counts = new Map()
  for (const [,node] of lineNodes(graph)) if (typeof node.speaker === 'string') counts.set(node.speaker,(counts.get(node.speaker) ?? 0)+1)
  const fold = name => name.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('vi').replace(/\s+/g,' ').trim()
  const names = [...counts.keys()], pairs = []
  for (let i = 0; i < names.length; i++) for (let j = i+1; j < names.length; j++) {
    const a = names[i], b = names[j]
    if (fold(a) === fold(b) || editDistance(fold(a),fold(b),1) <= 1) {
      const [keep,change] = counts.get(a) >= counts.get(b) ? [a,b] : [b,a]
      pairs.push({keep,change,keepCount:counts.get(keep),changeCount:counts.get(change)})
    }
  }
  return pairs
}

// ---------- voice consistency ----------
const sentenceEnd = /[.!?…]+/g
export function voiceProfiles(graph) {
  const bySpeaker = new Map(), all = new Map()
  for (const [id,node] of lineNodes(graph)) {
    const speaker = typeof node.speaker === 'string' && node.speaker ? node.speaker : '—'
    if (!bySpeaker.has(speaker)) bySpeaker.set(speaker,{speaker,lines:[],words:new Map()})
    const profile = bySpeaker.get(speaker), list = words(node.text ?? '')
    profile.lines.push({id,text:node.text ?? '',count:list.length})
    for (const word of list) {
      profile.words.set(word,(profile.words.get(word) ?? 0)+1)
      all.set(word,(all.get(word) ?? 0)+1)
    }
  }
  const totalWords = [...all.values()].reduce((a,b) => a+b,0) || 1
  const out = []
  for (const profile of bySpeaker.values()) {
    const counts = profile.lines.map(line => line.count)
    const n = counts.length, mean = counts.reduce((a,b) => a+b,0)/Math.max(1,n)
    const sd = Math.sqrt(counts.reduce((a,b) => a+(b-mean)**2,0)/Math.max(1,n))
    const own = counts.reduce((a,b) => a+b,0) || 1
    // Distinctive words: much more frequent for this speaker than in the whole story.
    const distinctive = [...profile.words].filter(([word,c]) => c >= 3 && word.length > 1)
      .map(([word,c]) => ({word,count:c,lift:(c/own)/((all.get(word) ?? 1)/totalWords)}))
      .filter(item => item.lift >= 1.8).sort((a,b) => b.lift*Math.log(b.count+1)-a.lift*Math.log(a.count+1)).slice(0,8)
    const text = profile.lines.map(line => line.text).join(' ')
    const sentences = Math.max(1,(text.match(sentenceEnd) ?? []).length)
    const outliers = n >= 8 ? profile.lines.filter(line => sd > 0 && Math.abs(line.count-mean) > 2.5*sd)
      .map(line => ({id:line.id,count:line.count,reason:line.count > mean ? 'much longer than usual' : 'much shorter than usual'})).slice(0,20) : []
    out.push({speaker:profile.speaker,lines:n,words:own,meanWords:+mean.toFixed(1),questionRate:+((text.match(/\?/g) ?? []).length/sentences).toFixed(2),
      exclaimRate:+((text.match(/!/g) ?? []).length/sentences).toFixed(2),distinctive,outliers})
  }
  return out.sort((a,b) => b.lines-a.lines)
}

// ---------- snippets: small structures inserted with fresh IDs ----------
export const snippets = [
  {id:'choice3',label:'Choice with three options that rejoin',detail:'choice → 3 lines → one line'},
  {id:'ending',label:'Ending with epilogue',detail:'line → line → end'},
  {id:'flashback',label:'Flashback block',detail:'NAR intro → 3 lines → NAR return'},
  {id:'conversation',label:'Two-person exchange',detail:'4 alternating lines'}
]
const blank = (speaker,text,next = '') => ({kind:'line',speaker,text,next,background:null,actor:null,bgm:null,voice:null,video:null,cues:[]})

// Returns nodes keyed by fresh IDs, the first node, and the open ends that should link onward.
export function buildSnippet(kind,base,taken,{speakers = ['NAR','A','B'],next = ''} = {}) {
  const used = new Set(taken)
  const fresh = suffix => {
    let id = base+'.'+suffix, n = 2
    while (used.has(id)) id = base+'.'+suffix+'-'+n++
    used.add(id)
    return id
  }
  const [narrator,a,b] = [speakers[0] ?? 'NAR',speakers[1] ?? speakers[0] ?? 'A',speakers[2] ?? speakers[1] ?? 'B']
  const nodes = {}
  if (kind === 'choice3') {
    const q = fresh('q'), join = fresh('join'), branches = ['a','b','c'].map(letter => fresh(letter))
    nodes[q] = {kind:'choice',options:branches.map((id,i) => ({id:'abc'[i],label:'Option '+(i+1),next:id}))}
    for (const id of branches) nodes[id] = blank(a,'',join)
    nodes[join] = blank(narrator,'',next)
    return {nodes,first:q,last:join}
  }
  if (kind === 'ending') {
    const one = fresh('epilogue'), two = fresh('epilogue'), end = fresh('end')
    nodes[one] = blank(narrator,'',two); nodes[two] = blank(narrator,'',end); nodes[end] = {kind:'end'}
    return {nodes,first:one,last:null}
  }
  if (kind === 'flashback') {
    const ids = ['intro','memory','memory','memory','return'].map(fresh)
    ids.forEach((id,i) => {nodes[id] = blank(i === 0 || i === 4 ? narrator : i % 2 ? a : b,i === 0 ? '(Flashback)' : '',ids[i+1] ?? next)})
    return {nodes,first:ids[0],last:ids.at(-1)}
  }
  const ids = ['1','2','3','4'].map(fresh)
  ids.forEach((id,i) => {nodes[id] = blank(i % 2 ? b : a,'',ids[i+1] ?? next)})
  return {nodes,first:ids[0],last:ids.at(-1)}
}

// ---------- review comments (Scriptorium-only, never exported to the runtime graph) ----------
export function commentSummary(comments,graph) {
  const open = comments.filter(c => !c.resolved && !c.parent)
  const orphaned = open.filter(c => !Object.hasOwn(graph.nodes,c.node))
  return {open:open.length,resolved:comments.filter(c => c.resolved && !c.parent).length,orphaned:orphaned.length,
    byNode:open.reduce((map,c) => map.set(c.node,(map.get(c.node) ?? 0)+1),new Map())}
}
