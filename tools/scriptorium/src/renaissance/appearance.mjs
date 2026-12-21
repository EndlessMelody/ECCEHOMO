import {el,button} from '../ui.mjs'
import {details,iconButton,labelField,status} from '../ui-adapter/index.mjs'
import {readEditorSettings,writeEditorSettings} from '../code/settings.mjs'

const key='eccehomo:scriptorium:renaissance:theme'
export const themes=Object.freeze({summer:'Summer sky',relief:'Pastel relief',dusk:'Island dusk',vesper:'Vesper',parchment:'Parchment',obsidian:'Obsidian'})
export function applyTheme(value) {
  const theme=Object.hasOwn(themes,value)?value:'summer'
  document.documentElement.dataset.theme=theme
  try {localStorage.setItem(key,theme)} catch { /* This session still has a theme. */ }
  return theme
}
const prefsKey='eccehomo:scriptorium:studio:appearance'
const defaults={density:'cozy',ui:100,read:16}
export const densities=Object.freeze({compact:'Compact',cozy:'Cozy',comfortable:'Comfortable'})
const swatches={
  summer:['#fbfdff','#8fd3f4','#1b6fae','#e3a51a','#15324a'],relief:['#fffdf8','#bfeadf','#7cc8d8','#f6c9d5','#b4463f'],
  dusk:['#101d31','#1b2e48','#4fb3bf','#f4a261','#e78fa8'],vesper:['#191722','#322a3c','#aa94b3','#e0aebe','#e4c58f'],
  parchment:['#f8f2e8','#fff8ed','#775a7d','#803854','#684314'],obsidian:['#111319','#222732','#94a5bc','#d5a4be','#e1c38f']
}
const blurbs={summer:'Open sky, sea and sunflower. Light.',relief:'Mint, aqua, blush and lilac. Soft light.',dusk:'Sunset over the sea. Dark.',
  vesper:'Original plum workspace. Dark.',parchment:'Warm paper. Light.',obsidian:'Cool neutral. Dark.'}
function readPrefs() {
  try {
    const value=JSON.parse(localStorage.getItem(prefsKey)??'{}')
    return {
      density:Object.hasOwn(densities,value.density)?value.density:defaults.density,
      ui:Number.isFinite(value.ui)?Math.min(125,Math.max(90,Math.round(value.ui))):defaults.ui,
      read:Number.isFinite(value.read)?Math.min(22,Math.max(13,Math.round(value.read))):defaults.read
    }
  } catch {return {...defaults}}
}
export function applyAppearance(next={}) {
  const prefs={...readPrefs(),...next}
  const root=document.documentElement
  root.dataset.density=prefs.density
  root.style.setProperty('--ui-zoom',String(prefs.ui/100))
  root.style.setProperty('--read-size',prefs.read+'px')
  try {localStorage.setItem(prefsKey,JSON.stringify(prefs))} catch { /* This session keeps the values. */ }
  return prefs
}
export function restoreTheme() {
  let selected
  try {selected=localStorage.getItem(key)} catch { /* Use Summer sky. */ }
  applyAppearance()
  return applyTheme(selected)
}
function range(label,min,max,step,value,format,change) {
  const input=el('input',{type:'range',min,max,step,value,'aria-label':label})
  const out=el('output',{text:format(value)})
  input.addEventListener('input',()=>{out.value=format(input.value);change(Number(input.value))})
  return el('label',{class:'appearance-row'},el('span',{text:label}),input,out)
}
export function mountSettings(container,{preset,reset,gallery}) {
  const prefs=readPrefs()
  const cards=Object.entries(themes).map(([id,name])=>button('',()=>{
    applyTheme(id)
    for(const card of cards)card.setAttribute('aria-pressed',String(card.dataset.theme===id))
  },{class:'theme-card','data-theme':id,'aria-pressed':String(document.documentElement.dataset.theme===id),'aria-label':name+' theme'}))
  cards.forEach(card=>{
    const id=card.dataset.theme
    card.append(el('span',{class:'theme-swatches','aria-hidden':'true'},...swatches[id].map(color=>{const swatch=el('span');swatch.style.background=color;return swatch})),
      el('strong',{text:themes[id]}),el('small',{class:'muted',text:blurbs[id]}))
  })
  const density=el('select',{'aria-label':'Density'},...Object.entries(densities).map(([id,name])=>el('option',{value:id,text:name})))
  density.value=prefs.density
  density.addEventListener('change',()=>applyAppearance({density:density.value}))
  container.replaceChildren(el('section',{class:'ren-page'},
    el('header',{class:'ren-page-head'},el('div',{},el('h1',{text:'Appearance'}),el('p',{class:'muted',text:'Customize the workspace on this device.'}))),
    el('section',{class:'ren-panel'},el('h2',{text:'Theme'}),el('div',{class:'theme-grid',role:'group','aria-label':'Theme'},...cards),
      el('p',{class:'muted',text:'Motion follows your operating system accessibility settings.'})),
    el('section',{class:'ren-panel'},el('h2',{text:'Text and density'}),
      el('label',{class:'appearance-row'},el('span',{text:'Density'}),density,el('span')),
      range('Interface size',90,125,5,prefs.ui,value=>value+'%',value=>applyAppearance({ui:value})),
      range('Manuscript size',13,22,1,prefs.read,value=>value+' px',value=>applyAppearance({read:value})),
      el('p',{class:'appearance-sample',lang:'vi',text:'Tiếng chuông vọng qua mái vòm. “Nếu ta trả lại chìa khóa, ai sẽ mở cửa cho người?”'})),
    codeEditorPanel(),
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

// P-006 · JSON editor preferences. Changes apply live to an open editor.
function codeEditorPanel() {
  const prefs=readEditorSettings()
  const toggle=(label,key,hint)=>{
    const input=el('input',{type:'checkbox','aria-label':label})
    input.checked=prefs[key]
    input.addEventListener('change',()=>writeEditorSettings({[key]:input.checked}))
    return el('label',{class:'appearance-row'},el('span',{},el('span',{text:label}),...(hint?[el('small',{class:'muted code-hint',text:hint})]:[])),input,el('span'))
  }
  const weight=el('select',{'aria-label':'Code font weight'},...[[300,'Light'],[400,'Regular'],[450,'Retina'],[500,'Medium'],[600,'SemiBold']].map(([value,name])=>el('option',{value,text:name+' · '+value})))
  weight.value=String(prefs.weight)
  weight.addEventListener('change',()=>{writeEditorSettings({weight:Number(weight.value)});sample.style.fontWeight=weight.value})
  const sample=el('pre',{class:'code-sample',lang:'vi',text:'"c1.q": { "kind": "choice", "options": [ { "label": "Mở cửa → đi tiếp", "next": "c1.a.0" } ] }  != === => <= -> //'})
  const style=()=>{const p=readEditorSettings();sample.style.fontSize=p.fontSize+'px';sample.style.lineHeight=String(p.lineHeight);sample.style.fontWeight=String(p.weight)
    sample.style.fontVariantLigatures=p.ligatures?'contextual':'none'}
  style()
  window.addEventListener('scriptorium:editor-settings',style)
  return el('section',{class:'ren-panel'},el('h2',{text:'JSON editor'}),
    el('p',{class:'muted',text:'Fira Code with ligatures. Vietnamese letters that Fira Code lacks fall back to Cascadia Mono.'}),
    range('Code font size',10,22,1,prefs.fontSize,value=>value+' px',value=>writeEditorSettings({fontSize:value})),
    range('Line height',12,22,1,Math.round(prefs.lineHeight*10),value=>(value/10).toFixed(1),value=>writeEditorSettings({lineHeight:value/10})),
    el('label',{class:'appearance-row'},el('span',{text:'Font weight'}),weight,el('span')),
    toggle('Ligatures','ligatures','=> != === render as single glyphs'),
    toggle('Word wrap','wrap'),
    toggle('Minimap','minimap','Node kinds and errors beside the scrollbar'),
    toggle('Inlay hints','inlayHints','Target line after each next'),
    toggle('Code lens','codeLens','Links in, play and graph above each node'),
    toggle('Bracket pair colours','bracketColors'),
    toggle('Indent guides','indentGuides'),
    toggle('Show whitespace','whitespace'),
    toggle('Smooth caret','smoothCaret'),
    sample)
}
