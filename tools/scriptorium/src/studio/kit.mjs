// Small shared pieces for the studio pages (Writing tools, Story structure, Playtest & QA, Production).
import {el,button} from '../ui.mjs'
export {el,button}

export const page = (title,subtitle,...children) => el('section',{class:'ren-page studio-page'},
  el('header',{class:'ren-page-head'},el('div',{},el('h1',{text:title}),el('p',{class:'muted',text:subtitle}))),...children)

export const panel = (id,title,intro,...children) => el('section',{class:'ren-panel studio-panel',id:'studio-'+id},
  el('h2',{text:title}),intro ? el('p',{class:'muted',text:intro}) : null,...children)

// In-page jump links for long pages.
export const contents = items => el('nav',{class:'studio-contents','aria-label':'On this page'},
  ...items.map(([id,label]) => button(label,() => document.getElementById('studio-'+id)?.scrollIntoView({behavior:'smooth',block:'start'}))))

export const stat = (label,value,hint) => el('div',{class:'studio-stat'},el('strong',{text:String(value)}),el('span',{text:label}),hint ? el('small',{class:'muted',text:hint}) : null)
export const stats = (...items) => el('div',{class:'studio-stats'},...items)
export const chip = (text,tone = '') => el('span',{class:'studio-chip '+tone,text})
export const empty = text => el('p',{class:'studio-empty muted',text})

export function table(headers,rows,{limit = 200,more} = {}) {
  const shown = rows.slice(0,limit)
  return el('div',{class:'studio-table-wrap'},el('table',{class:'studio-table'},
    el('thead',{},el('tr',{},...headers.map(h => el('th',{scope:'col',text:h})))),
    el('tbody',{},...shown.map(cells => el('tr',{},...cells.map(cell => el('td',{},...(Array.isArray(cell) ? cell : [cell]).map(c => typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c))))))),
    rows.length > limit ? el('p',{class:'muted',text:(more ?? 'Showing the first '+limit+' of '+rows.length+'.')}) : null)
}

// Runs a heavy analysis after the "working" state has painted.
export function later(host,label,work) {
  host.replaceChildren(el('p',{class:'muted studio-working',text:label}))
  return new Promise(resolve => setTimeout(() => {
    try {resolve(work())} catch (error) {host.replaceChildren(el('p',{class:'problem',text:error.message})); resolve(null)}
  },30))
}

// Sets 'text' or 'options.2.label' on a node.
export function setField(node,field,value) {
  const parts = field.split('.')
  let target = node
  for (const part of parts.slice(0,-1)) target = target[/^\d+$/.test(part) ? Number(part) : part]
  target[parts.at(-1)] = value
}
export function getField(node,field) {
  return field.split('.').reduce((value,part) => value?.[/^\d+$/.test(part) ? Number(part) : part],node)
}

export const csvCell = value => {
  const text = value == null ? '' : String(value)
  return /[",\n\r]/.test(text) ? '"'+text.replace(/"/g,'""')+'"' : text
}
export const toCsv = rows => '\uFEFF'+rows.map(row => row.map(csvCell).join(',')).join('\r\n')+'\r\n'
export function parseCsv(text) {
  const rows = [], src = text.replace(/^\uFEFF/,'')
  let row = [], cell = '', quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i+1] === '"') {cell += '"'; i++}
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') {row.push(cell); cell = ''}
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i+1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) {row.push(cell); rows.push(row)}
  return rows.filter(r => r.some(c => c !== ''))
}

export function saveFile(name,content,type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content],{type}))
  el('a',{href:url,download:name}).click()
  setTimeout(() => URL.revokeObjectURL(url),1000)
}
export function pickFile(accept) {
  return new Promise(resolve => {
    const input = el('input',{type:'file',accept})
    input.addEventListener('change',async () => {
      const file = input.files[0]
      resolve(file ? {name:file.name,text:await file.text()} : null)
    })
    input.click()
  })
}
