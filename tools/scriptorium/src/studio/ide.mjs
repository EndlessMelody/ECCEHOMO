// Section 6 · IDE polish: fuzzy quick pick (command palette everywhere) and the onboarding tour.
import {el,button} from '../ui.mjs'

// Fuzzy score: every query character in order; bonuses for word starts and runs, like VS Code's quick open.
export function fuzzy(query,text) {
  if (!query) return {score:0,marks:[]}
  const q = query.toLocaleLowerCase('vi'), t = text.toLocaleLowerCase('vi')
  const direct = t.indexOf(q)
  if (direct >= 0) return {score:1000-direct*2-(t.length-q.length)*.1+(direct === 0 || /[\s._>:/-]/.test(t[direct-1]) ? 200 : 0),marks:[[direct,direct+q.length]]}
  let score = 0, ti = 0, run = 0
  const marks = []
  for (const c of q) {
    const found = t.indexOf(c,ti)
    if (found < 0) return null
    const boundary = found === 0 || /[\s._>:/-]/.test(t[found-1])
    run = found === ti ? run+1 : 0
    score += 10+(boundary ? 15 : 0)+run*5-Math.min(found-ti,10)
    if (marks.length && marks.at(-1)[1] === found) marks.at(-1)[1]++
    else marks.push([found,found+1])
    ti = found+1
  }
  return {score:score-(t.length*.05),marks}
}
const highlight = (text,marks) => {
  const out = []; let at = 0
  for (const [a,b] of marks) {if (a > at) out.push(text.slice(at,a)); out.push(el('mark',{text:text.slice(a,b)})); at = b}
  out.push(text.slice(at))
  return out
}

const recentKey = 'eccehomo:scriptorium:studio:palette-recent'
const readRecent = () => {try {return JSON.parse(localStorage.getItem(recentKey) ?? '[]').filter(x => typeof x === 'string').slice(0,8)} catch {return []}}
const remember = id => {try {localStorage.setItem(recentKey,JSON.stringify([id,...readRecent().filter(x => x !== id)].slice(0,8)))} catch { /* session only */ }}

// `sources(query)` returns items {id, label, detail?, group, run, disabled?, keys?}. Prefix '>' narrows to
// commands and '#' to nodes. Arrow keys move, Enter runs, Escape closes.
export function quickPick({dialog,close,title = 'Command palette',label = 'Find commands',placeholder = 'Search commands, views, settings and nodes… (> commands, # nodes)',sources,initial = ''}) {
  const input = el('input',{type:'search',placeholder,'aria-label':label,value:initial,autocomplete:'off','aria-controls':'quick-pick-list'})
  const list = el('div',{class:'quick-pick-list',id:'quick-pick-list'})
  let items = [], active = 0
  const choose = item => {if (!item || item.disabled) return; remember(item.id); close(); item.run()}
  const render = () => {
    const raw = input.value
    const mode = raw.startsWith('>') ? 'command' : raw.startsWith('#') ? 'node' : null
    const query = mode ? raw.slice(1).trim() : raw.trim()
    let all = sources(query,mode)
    if (mode) all = all.filter(item => item.group === (mode === 'command' ? 'Commands' : 'Nodes') || (mode === 'command' && item.group !== 'Nodes' && item.group !== 'Recent'))
    if (!query) {
      const recent = readRecent(), byId = new Map(all.map(item => [item.id,item]))
      const recentItems = recent.map(id => byId.get(id)).filter(Boolean).map(item => ({...item,group:'Recent'}))
      items = [...recentItems,...all.filter(item => item.group !== 'Nodes' && !recent.includes(item.id))].slice(0,120)
      items.forEach(item => {item.marks = []})
    } else {
      items = all.map(item => ({...item,match:fuzzy(query,item.label+(item.detail ? ' '+item.detail : ''))})).filter(item => item.match)
        .sort((a,b) => b.match.score-a.match.score).slice(0,80)
      items.forEach(item => {item.marks = item.match.marks.filter(([,end]) => end <= item.label.length)})
    }
    active = Math.min(active,Math.max(0,items.length-1))
    let group = null
    list.replaceChildren(...items.flatMap((item,i) => {
      const rows = []
      if (item.group !== group) {group = item.group; rows.push(el('div',{class:'quick-pick-group',text:group}))}
      // Plain buttons named by their label, so tests and screen readers find "Analyze routes" exactly.
      rows.push(el('button',{type:'button',id:'qp-'+i,class:'quick-pick-item','aria-label':item.label,'aria-description':[item.detail,item.keys].filter(Boolean).join(' · ') || null,
        'data-active':String(i === active),disabled:item.disabled,
        onclick:() => choose(item),onmousemove:() => {if (active !== i) {active = i; mark()}}},
        el('span',{class:'qp-label'},...highlight(item.label,item.marks ?? [])),
        item.detail ? el('span',{class:'qp-detail',text:item.detail}) : null,item.keys ? el('kbd',{text:item.keys}) : null))
      return rows
    }))
    if (!items.length) list.append(el('p',{class:'muted quick-pick-empty',text:'No matches.'}))
    mark()
  }
  const mark = () => {
    for (const row of list.querySelectorAll('.quick-pick-item')) row.dataset.active = String(row.id === 'qp-'+active)
    list.querySelector('#qp-'+active)?.scrollIntoView({block:'nearest'})
  }
  input.addEventListener('input',() => {active = 0; render()})
  input.addEventListener('keydown',event => {
    if (event.key === 'ArrowDown') {event.preventDefault(); active = Math.min(items.length-1,active+1); mark()}
    if (event.key === 'ArrowUp') {event.preventDefault(); active = Math.max(0,active-1); mark()}
    if (event.key === 'Enter') {event.preventDefault(); choose(items[active])}
  })
  dialog(title,el('div',{class:'quick-pick'},input,list))
  render()
  input.focus()
}

// ---------- onboarding tour ----------
const tourKey = 'eccehomo:scriptorium:studio:tour-done'
export const tourDone = () => {try {return localStorage.getItem(tourKey) === '1'} catch {return true}}
export function startTour(steps) {
  const present = steps.filter(step => !step.selector || document.querySelector(step.selector))
  if (!present.length) return
  let index = 0
  const shade = el('div',{class:'tour-shade'})
  const ring = el('div',{class:'tour-ring'})
  const card = el('section',{class:'tour-card',role:'dialog','aria-modal':'true','aria-labelledby':'tour-title'})
  const layer = el('div',{class:'tour-layer'},shade,ring,card)
  const finish = () => {try {localStorage.setItem(tourKey,'1')} catch { /* fine */ } layer.remove(); window.removeEventListener('resize',place); document.removeEventListener('keydown',keys,true)}
  const place = () => {
    const step = present[index], target = step.selector ? document.querySelector(step.selector) : null
    const r = target?.getBoundingClientRect()
    if (r && r.width) {
      ring.hidden = false
      Object.assign(ring.style,{left:r.left-6+'px',top:r.top-6+'px',width:r.width+12+'px',height:r.height+12+'px'})
      const below = r.bottom+16+card.offsetHeight < innerHeight
      const left = Math.min(innerWidth-card.offsetWidth-16,Math.max(16,r.left))
      Object.assign(card.style,{left:left+'px',top:(below ? r.bottom+16 : Math.max(16,r.top-card.offsetHeight-16))+'px',transform:''})
    } else {
      ring.hidden = true
      Object.assign(card.style,{left:'50%',top:'50%',transform:'translate(-50%,-50%)'})
    }
  }
  const show = () => {
    const step = present[index]
    card.replaceChildren(el('small',{class:'muted',text:(index+1)+' / '+present.length}),el('h2',{id:'tour-title',text:step.title}),el('p',{text:step.text}),
      el('div',{class:'button-row'},button('Skip tour',finish),index ? button('Back',() => {index--; show()}) : null,
        button(index === present.length-1 ? 'Start writing' : 'Next',() => {if (index === present.length-1) finish(); else {index++; show()}},{class:'primary'})))
    place(); requestAnimationFrame(place)
    card.querySelector('.primary').focus()
  }
  const keys = event => {
    if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); finish()}
    if (event.key === 'ArrowRight' && index < present.length-1) {index++; show()}
    if (event.key === 'ArrowLeft' && index > 0) {index--; show()}
  }
  document.body.append(layer)
  window.addEventListener('resize',place)
  document.addEventListener('keydown',keys,true)
  show()
}
