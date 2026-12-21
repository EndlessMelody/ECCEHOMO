import {el,button} from '../ui.mjs'
import {details,iconButton,labelField,status} from '../ui-adapter/index.mjs'

const key='eccehomo:scriptorium:renaissance:theme'
export const themes=Object.freeze({vesper:'Vesper',parchment:'Parchment',obsidian:'Obsidian'})
export function applyTheme(value) {
  const theme=Object.hasOwn(themes,value)?value:'vesper'
  document.documentElement.dataset.theme=theme
  try {localStorage.setItem(key,theme)} catch { /* This session still has a theme. */ }
  return theme
}
export function restoreTheme() {
  let selected
  try {selected=localStorage.getItem(key)} catch { /* Use Vesper. */ }
  return applyTheme(selected)
}
export function mountSettings(container,{preset,reset,gallery}) {
  const select=el('select',{'aria-label':'Theme'},...Object.entries(themes).map(([id,name])=>el('option',{value:id,text:name})))
  select.value=document.documentElement.dataset.theme
  select.addEventListener('change',()=>applyTheme(select.value))
  container.replaceChildren(el('section',{class:'ren-page'},
    el('header',{class:'ren-page-head'},el('div',{},el('h1',{text:'Appearance'}),el('p',{class:'muted',text:'Customize the workspace on this device.'}))),
    el('section',{class:'ren-panel'},el('h2',{text:'Theme and motion'}),
      labelField('Theme',select),el('p',{class:'muted',text:'Motion follows your operating system accessibility settings.'})),
    el('section',{class:'ren-panel'},el('h2',{text:'Layout'}),
      el('div',{class:'button-row'},button('Workspace layout',preset),button('Reset tabs and splits',reset),button('Component gallery',gallery)))))
}
export function mountGallery(container,{dialog,notify}) {
  const level=el('input',{type:'range',min:20,max:80,value:50,'aria-label':'Column ratio'})
  const value=el('output',{text:'50%'})
  level.addEventListener('input',()=>{value.value=level.value+'%'})
  const list=el('ul',{},...['Start','Choice','Ending'].map(name=>el('li',{},button(name,()=>notify('Selected '+name)))))
  const table=el('table',{},el('caption',{text:'Diagnostic status'}),el('thead',{},el('tr',{},el('th',{scope:'col',text:'Severity'}),el('th',{scope:'col',text:'Example'}))),
    el('tbody',{},...Object.entries({info:'Validating',ok:'Valid',warning:'Missing notes',error:'Target does not exist'}).map(([kind,label])=>el('tr',{},el('th',{scope:'row',text:kind}),el('td',{},status(label,kind))))))
  container.replaceChildren(el('section',{class:'ren-page'},
    el('header',{class:'ren-page-head'},el('div',{},el('h1',{text:'Component gallery'}),el('p',{class:'muted',text:'Try the shared interface components.'}))),
    el('div',{class:'ren-hub-grid'},
      el('section',{class:'ren-panel'},el('h2',{text:'Controls'}),
        el('div',{class:'button-row'},button('Show sample notification',()=>notify('Notification shown.'),{class:'primary'}),
          iconButton('Open dialog','◇',()=>dialog('Sample dialog',el('p',{text:'Use Tab to move focus and Escape to close.'})))),
        labelField('Scene name',el('input',{placeholder:'Dawn scene'})),labelField('Column ratio',level),value,
        labelField('Show notes',el('input',{type:'checkbox',checked:true}))),
      el('section',{class:'ren-panel'},el('h2',{text:'Structure and diagnostics'}),details('Sample scene tree',list),table,
        el('p',{class:'muted',text:'Nothing is selected.'})))))
}
