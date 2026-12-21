// JSON editor preferences (P-006). Kept apart from editor.mjs so the Appearance page never loads CodeMirror.
const settingsKey = 'eccehomo:scriptorium:studio:editor'
export const editorDefaults = Object.freeze({fontSize:13,lineHeight:1.6,weight:450,ligatures:true,wrap:false,minimap:true,
  inlayHints:true,codeLens:true,whitespace:false,bracketColors:true,indentGuides:true,smoothCaret:true})
export function readEditorSettings() {
  let value = {}
  try {value = JSON.parse(localStorage.getItem(settingsKey) ?? '{}') ?? {}} catch { /* defaults */ }
  const out = {...editorDefaults}
  for (const [key,fallback] of Object.entries(editorDefaults)) {
    if (typeof fallback === 'boolean' && typeof value[key] === 'boolean') out[key] = value[key]
    if (typeof fallback === 'number' && Number.isFinite(value[key])) out[key] = value[key]
  }
  out.fontSize = Math.min(22,Math.max(10,out.fontSize))
  out.lineHeight = Math.min(2.2,Math.max(1.2,out.lineHeight))
  out.weight = [300,400,450,500,600].includes(out.weight) ? out.weight : 450
  return out
}
export function writeEditorSettings(next) {
  const value = {...readEditorSettings(),...next}
  try {localStorage.setItem(settingsKey,JSON.stringify(value))} catch { /* session only */ }
  window.dispatchEvent(new CustomEvent('scriptorium:editor-settings',{detail:value}))
  return value
}
