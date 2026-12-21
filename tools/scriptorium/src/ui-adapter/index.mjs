/** Optional DOM adapter. This surface is independent of the Extension SDK. */
export function labelField(label,input,owner=input.ownerDocument) {
  const wrapper=owner.createElement('label')
  wrapper.className='ren-field'
  const name=owner.createElement('span')
  name.textContent=label
  wrapper.append(name,input)
  return wrapper
}
export function iconButton(label,glyph,onClick,owner=document) {
  const button=owner.createElement('button')
  button.type='button'
  button.className='ren-icon'
  button.title=label
  button.setAttribute('aria-label',label)
  const icon=owner.createElement('span')
  icon.setAttribute('aria-hidden','true')
  icon.textContent=glyph
  button.append(icon)
  button.addEventListener('click',onClick)
  return button
}
export function status(text,level='info',owner=document) {
  const output=owner.createElement('output')
  output.className='ren-chip'
  output.dataset.level=['info','ok','warning','error'].includes(level)?level:'info'
  output.textContent=text
  return output
}
export function details(label,content,owner=document) {
  const section=owner.createElement('details')
  const summary=owner.createElement('summary')
  summary.textContent=label
  section.append(summary,content)
  return section
}
