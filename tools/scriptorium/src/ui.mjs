export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (key === 'class') node.className = value
    else if (key === 'text') node.textContent = value
    else if (key === 'value') node.value = value ?? ''
    else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.filter(child => child != null))
  return node
}
export const button = (text, onclick, props = {}) => el('button', {type:'button', text, onclick, ...props})
export const kinds = {line:'Dialogue', choice:'Choice', end:'Ending'}
export const shortText = node => node.kind === 'line' ? String(node.text ?? '') : node.kind === 'choice'
  ? node.options.map(option => option.label).filter(Boolean).join(' / ') : 'End of route'
export const download = (name, content) => {
  const url = URL.createObjectURL(new Blob([content], {type:'application/json;charset=utf-8'}))
  el('a', { href:url, download:name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const safeName = title => (title.replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 70) || 'scriptorium')

