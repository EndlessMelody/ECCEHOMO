// JSON editor for graph schema 1 (P-006): CodeMirror 6 with the story language service.
// Loaded lazily the first time the JSON tab opens. Everything here talks to the IDE through `host`.
import {EditorState,StateField,StateEffect,Compartment,RangeSetBuilder,EditorSelection} from '../vendor/codemirror-state.mjs'
import {EditorView,keymap,lineNumbers,highlightActiveLineGutter,highlightSpecialChars,drawSelection,dropCursor,rectangularSelection,
  crosshairCursor,highlightActiveLine,Decoration,WidgetType,ViewPlugin,hoverTooltip,highlightWhitespace} from '../vendor/codemirror-view.mjs'
import {foldGutter,indentOnInput,syntaxHighlighting,bracketMatching,foldKeymap,HighlightStyle,syntaxTree,foldAll,unfoldAll,foldEffect,foldable,ensureSyntaxTree,syntaxTreeAvailable,syntaxParserRunning} from '../vendor/codemirror-language.mjs'
import {defaultKeymap,history,historyKeymap,indentWithTab,undo,redo} from '../vendor/codemirror-commands.mjs'
import {searchKeymap,highlightSelectionMatches,gotoLine,openSearchPanel} from '../vendor/codemirror-search.mjs'
import {autocompletion,closeBrackets,closeBracketsKeymap,completionKeymap} from '../vendor/codemirror-autocomplete.mjs'
import {linter,lintGutter,lintKeymap,forceLinting,forEachDiagnostic} from '../vendor/codemirror-lint.mjs'
import {json} from '../vendor/codemirror-lang-json.mjs'
import {MergeView} from '../vendor/codemirror-merge.mjs'
import {tags} from '../vendor/lezer-highlight.mjs'
import {formatGraph,indexText,nodeAt,pathAt,definitionAt,referencesTo,completionsAt,preview,hoverAt,quickFixes,symbols,refAt} from './language.mjs'
import {speakerColor} from '../graph/canvas.mjs'

import {readEditorSettings,writeEditorSettings} from './settings.mjs'

// Language-service view of a CodeMirror document without materialising the whole string.
const src = state => ({length:state.doc.length, slice:(from,to) => state.doc.sliceString(from,to)})

// ---------- story index kept in step with the document ----------
const setIndex = StateEffect.define()
const refreshHints = StateEffect.define()
function mapIndex(index,changes) {
  const map = (pos,assoc) => changes.mapPos(pos,assoc)
  // Starts stick to the left and ends to the right, so a node whose text was replaced keeps covering it.
  const order = index.order.map(node => ({...node,keyFrom:map(node.keyFrom,-1),keyTo:map(node.keyTo,1),from:map(node.from,-1),to:map(node.to,1)}))
  return {...index,order,nodes:new Map(order.map(node => [node.id,node])),
    refs:index.refs.map(ref => ({...ref,from:map(ref.from,1),to:map(ref.to,-1)})),
    entry:index.entry && {...index.entry,from:map(index.entry.from,1),to:map(index.entry.to,-1)},
    nodesFrom:map(index.nodesFrom,1),nodesTo:map(index.nodesTo,-1),length:changes.newLength,stale:true}
}
// Typing must not touch 20,000 nodes: the field keeps the last full index plus the composed changes
// since, and positions are mapped only when something asks (once per state, cached).
const storyIndex = StateField.define({
  create: state => ({base:indexText(state.doc.toString()),changes:null}),
  update(value,tr) {
    for (const effect of tr.effects) if (effect.is(setIndex)) return {base:effect.value,changes:null}
    return tr.docChanged ? {base:value.base,changes:value.changes ? value.changes.compose(tr.changes) : tr.changes} : value
  }
})
const mapped = new WeakMap()
// Range of one node without mapping the whole index.
function nodeRange(state,id) {
  const value = state.field(storyIndex), node = value.base.nodes.get(id)
  if (!node || !value.changes) return node ?? null
  return {keyFrom:value.changes.mapPos(node.keyFrom,-1),to:value.changes.mapPos(node.to,1)}
}
function idx(state) {
  const value = state.field(storyIndex)
  if (!value.changes) return value.base
  let index = mapped.get(value)
  if (!index) mapped.set(value,index = mapIndex(value.base,value.changes))
  return index
}
// First item whose `key` position is >= pos in a list sorted by that key.
function lowerBound(list,key,pos) {
  let lo = 0, hi = list.length
  while (lo < hi) {const mid = (lo+hi) >> 1; if (list[mid][key] < pos) lo = mid+1; else hi = mid}
  return lo
}

// ---------- highlighting through theme tokens ----------
const storyHighlight = HighlightStyle.define([
  {tag:tags.propertyName,class:'tok-key'},{tag:tags.string,class:'tok-string'},{tag:tags.number,class:'tok-number'},
  {tag:[tags.bool,tags.null],class:'tok-literal'},{tag:[tags.separator,tags.brace,tags.squareBracket,tags.punctuation],class:'tok-punct'}
])

// Shared decoration instances: CodeMirror diffs decorations by identity first, so reusing them keeps
// scrolling cheap when the visible lines are rebuilt.
const refMark = Decoration.mark({class:'code-ref'})
const bracketMarks = [0,1,2].map(i => Decoration.mark({class:'code-bracket-'+i}))
const guideLines = new Map()
const guideLine = indent => {
  let deco = guideLines.get(indent)
  if (!deco) guideLines.set(indent,deco = Decoration.line({class:'code-guided',attributes:{style:'--indent:'+indent+'ch'}}))
  return deco
}
const speakerMarks = new Map()

class HintWidget extends WidgetType {
  constructor(text,className,action) {super(); this.text = text; this.className = className; this.action = action}
  eq(other) {return other.text === this.text && other.className === this.className}
  toDOM() {
    const span = document.createElement('span')
    span.className = this.className
    span.textContent = this.text
    if (this.action) span.dataset.action = this.action
    return span
  }
  ignoreEvent() {return !this.action}
}

export async function mountJsonEditor(container,host) {
  let settings = readEditorSettings()
  let graph = host.graph()
  let committed = {graph,text:formatGraph(graph)}
  let dirty = false, committing = false, broken = null, lintId = 0, selectTimer, revealFromEditor = false
  const pending = new Map()
  let worker
  try {
    worker = new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'})
    worker.onmessage = ({data}) => {pending.get(data.id)?.(data); pending.delete(data.id)}
  } catch {worker = null}
  const analyse = text => worker ? new Promise(resolve => {const id = ++lintId; pending.set(id,resolve); worker.postMessage({id,text})})
    : import('./language.mjs').then(({diagnose}) => {const index = indexText(text); return {...diagnose(text,index),index}})

  const root = document.createElement('section')
  root.className = 'code-view'
  root.setAttribute('aria-label','JSON editor')
  const toolbar = document.createElement('div')
  toolbar.className = 'code-toolbar'
  const crumbs = document.createElement('nav')
  crumbs.className = 'code-crumbs'
  crumbs.setAttribute('aria-label','Breadcrumbs')
  const banner = document.createElement('div')
  banner.className = 'code-banner'
  banner.hidden = true
  banner.setAttribute('role','alert')
  const body = document.createElement('div')
  body.className = 'code-body'
  const mini = document.createElement('canvas')
  mini.className = 'code-minimap'
  mini.setAttribute('aria-hidden','true')
  const overlay = document.createElement('div')
  overlay.className = 'code-overlay'
  overlay.hidden = true
  const status = document.createElement('div')
  status.className = 'code-status'
  status.setAttribute('role','status')
  root.append(toolbar,crumbs,banner,body,status,overlay)

  const tool = (label,run,title) => {
    const b = document.createElement('button')
    b.type = 'button'; b.textContent = label; b.title = title ?? label
    b.addEventListener('click',run)
    toolbar.append(b)
    return b
  }

  // ---------- compartments driven by settings ----------
  const wrapC = new Compartment(), whitespaceC = new Compartment(), themeC = new Compartment()
  const fontTheme = () => EditorView.theme({
    '&':{fontSize:settings.fontSize+'px'},
    '.cm-content, .cm-gutters':{fontFamily:'"Fira Code","Cascadia Mono",Consolas,ui-monospace,monospace',fontWeight:String(settings.weight),
      lineHeight:String(settings.lineHeight),fontVariantLigatures:settings.ligatures ? 'contextual' : 'none',
      fontFeatureSettings:settings.ligatures ? '"calt" 1, "liga" 1' : '"calt" 0, "liga" 0'}
  })

  // The speaker palette only changes with the theme.
  let paletteCache, paletteTheme
  const speakerPalette = () => {
    const theme = document.documentElement.dataset.theme
    if (theme !== paletteTheme || !paletteCache) {paletteTheme = theme; paletteCache = host.speakers(); speakerMarks.clear()}
    return paletteCache
  }

  // ---------- language features ----------
  // Only these fields complete; checking the current line first keeps typing in dialogue free of index work.
  const completable = /"(?:next|entry|kind|speaker|background|actor|bgm|voice|video|assetId)":\s*"[^"]*$/
  const completionSource = context => {
    const line = context.state.doc.lineAt(context.pos)
    if (!completable.test(line.text.slice(0,context.pos-line.from))) return null
    const state = context.state, index = idx(state)
    const result = completionsAt(src(state), index, host.graph(), context.pos)
    if (!result) return null
    if (!context.explicit && result.from === context.pos && !/["\w.-]/.test(state.doc.sliceString(context.pos-1,context.pos))) return null
    return {from:result.from,to:result.to,validFor:/^[^"\\]*$/,
      options:result.options.map(option => ({label:option.label,detail:option.detail,type:option.type === 'node' ? 'variable' : option.type === 'kind' ? 'enum' : 'text',boost:option.type === 'node' ? 0 : 1}))}
  }
  const lintSource = async view => {
    const doc = view.state.doc, text = doc.toString()
    const data = await analyse(text)
    if (view.state.doc !== doc) return []
    if (data.index) view.dispatch({effects:setIndex.of(data.index)})
    if (!data.graph) {
      broken = data.diagnostics[0]
      showBanner()
    } else {
      broken = null; showBanner()
      if (dirty) commit(text,data.graph,data.index)
    }
    paintMinimap(data.diagnostics)
    updateStatus(data)
    return data.diagnostics.map(d => ({from:Math.min(d.from,doc.length),to:Math.min(Math.max(d.to,d.from),doc.length),severity:d.severity,message:d.message,source:d.code,
      actions:quickFixes(d,data.graph ?? host.graph()).map(fix => ({name:fix.label,apply:() => runFix(fix)}))}))
  }
  const hover = hoverTooltip((view,pos) => {
    const target = hoverAt(src(view.state), idx(view.state), host.graph(), pos)
    if (!target) return null
    return {pos,above:true,create() {
      const dom = document.createElement('div')
      dom.className = 'code-hover'
      const head = document.createElement('strong'); head.textContent = target.id
      const kind = document.createElement('small'); kind.textContent = (target.start ? '◆ start · ' : '')+target.kind+' · '+target.incoming+' incoming · '+target.outgoing+' outgoing'
      const text = document.createElement('p'); text.textContent = target.title || 'Missing node'
      dom.append(head,kind,text)
      return {dom}
    }}
  })
  // Inlay hints after `next` values and an inline lens after each node opener, for the visible ranges only.
  const hints = ViewPlugin.fromClass(class {
    constructor(view) {this.decorations = this.build(view)}
    update(update) {
      // While typing, hints only move with the text; a full rebuild (which maps the whole index) waits for a pause.
      if (update.transactions.some(tr => tr.effects.some(e => e.is(setIndex) || e.is(refreshHints)))) this.decorations = this.build(update.view)
      else if (update.docChanged) {
        this.decorations = this.decorations.map(update.changes)
        clearTimeout(this.timer)
        this.timer = setTimeout(() => update.view.dispatch({effects:refreshHints.of(null)}),300)
      } else if (update.viewportChanged) this.decorations = this.build(update.view)
    }
    destroy() {clearTimeout(this.timer)}
    build(view) {
      const builder = new RangeSetBuilder(), index = idx(view.state), g = host.graph()
      const marks = [], speakers = speakerPalette()
      for (const {from,to} of view.visibleRanges) {
        if (settings.codeLens) for (let i = Math.max(0,lowerBound(index.order,'keyFrom',from)-1); i < index.order.length && index.order[i].keyFrom <= to; i++) {
          const node = index.order[i]
          if (node.keyTo < from) continue
          const open = view.state.doc.sliceString(node.keyTo,Math.min(node.keyTo+4,view.state.doc.length)).indexOf('{')
          if (open < 0) continue
          const incoming = incomingCount(index,node.id)
          const lens = (g?.entry === node.id ? '◆ start · ' : '')+incoming+(incoming === 1 ? ' link in' : ' links in')+' · ▷ play · ◇ graph'
          marks.push([node.keyTo+open+1,Decoration.widget({widget:new HintWidget(lens,'code-lens','lens:'+node.id),side:1})])
        }
        if (settings.inlayHints) for (let i = lowerBound(index.refs,'from',from); i < index.refs.length && index.refs[i].from <= to; i++) {
          const ref = index.refs[i]
          const target = g?.nodes?.[ref.value]
          marks.push([ref.to,Decoration.widget({widget:new HintWidget(target ? '→ '+preview(target) : '→ missing node',target ? 'code-inlay' : 'code-inlay missing'),side:1})])
          marks.push([ref.from,refMark,ref.to])
        }
        // Speaker values carry their graph stripe colour as an underline.
        const text = view.state.doc.sliceString(from,to)
        for (const match of text.matchAll(/"speaker": ("(?:[^"\\]|\\.)*")/g)) {
          const start = from+match.index+11, end = start+match[1].length
          let name = ''; try {name = JSON.parse(match[1])} catch { /* partial */ }
          let mark = speakerMarks.get(name)
          if (!mark) speakerMarks.set(name,mark = Decoration.mark({attributes:{style:'--speaker:'+speakerColor(name,speakers)},class:'code-speaker'}))
          marks.push([start,mark,end])
        }
      }
      marks.sort((a,b) => a[0]-b[0] || (a[2] === undefined ? 1 : -1))
      for (const [pos,deco,end] of marks) builder.add(pos,end ?? pos,deco)
      return builder.finish()
    }
  },{decorations:value => value.decorations,eventHandlers:{
    mousedown(event,view) {
      const action = event.target.closest?.('[data-action]')?.dataset.action
      if (!action) return false
      const id = action.slice(5), rect = event.target.getBoundingClientRect(), x = event.clientX-rect.left, text = event.target.textContent
      const playAt = text.indexOf('▷'), graphAt = text.indexOf('◇')
      const charWidth = rect.width/Math.max(1,text.length), column = x/charWidth
      if (column >= graphAt) host.showInGraph(id)
      else if (column >= playAt) host.play(id)
      else showReferences(id)
      event.preventDefault()
      return true
    }
  }})
  // Bracket pair colours and indent guides for visible lines.
  const structure = ViewPlugin.fromClass(class {
    constructor(view) {this.decorations = this.build(view)}
    update(update) {if (update.docChanged || update.viewportChanged) this.decorations = this.build(update.view)}
    build(view) {
      const builder = new RangeSetBuilder()
      const marks = []
      for (const {from,to} of view.visibleRanges) {
        if (settings.indentGuides) for (let pos = from; pos <= to;) {
          const line = view.state.doc.lineAt(pos)
          const indent = /^ */.exec(line.text)[0].length
          if (indent >= 2) marks.push([line.from,guideLine(indent)])
          pos = line.to+1
        }
        if (settings.bracketColors) syntaxTree(view.state).iterate({from,to,enter(node) {
          if (!'{}[]'.includes(node.name) || node.name.length !== 1) return
          let depth = 0
          for (let parent = node.node.parent; parent; parent = parent.parent) if (parent.name === 'Object' || parent.name === 'Array') depth++
          marks.push([node.from,bracketMarks[((depth-1)%3+3)%3],node.to])
        }})
      }
      marks.sort((a,b) => a[0]-b[0] || (a[2] === undefined ? -1 : 1))
      for (const [pos,deco,end] of marks) builder.add(pos,end ?? pos,deco)
      return builder.finish()
    }
  },{decorations:value => value.decorations})

  // ---------- navigation ----------
  const jump = (pos,select = true) => {
    const target = Math.min(pos,view.state.doc.length)
    view.dispatch({selection:select ? EditorSelection.cursor(target) : undefined,effects:EditorView.scrollIntoView(target,{y:'center'})})
    view.focus()
  }
  const revealNode = id => {
    const node = idx(view.state).nodes.get(id)
    if (node) jump(node.keyFrom+1)
  }
  const goToDefinition = () => {
    const pos = view.state.selection.main.head, index = idx(view.state)
    const ref = refAt(index,pos)
    const target = ref ? index.nodes.get(ref.value) : definitionAt(src(view.state),index,pos)
    if (target) {revealNode(target.id); return true}
    if (ref) host.notice('Node '+ref.value+' does not exist yet. Use the quick fix to create it.')
    return true
  }
  const symbolAtCursor = () => {
    const pos = view.state.selection.main.head, index = idx(view.state)
    const ref = refAt(index,pos)
    return ref?.value ?? nodeAt(index,pos)?.id
  }
  function listOverlay(title,items,pick,{filter = false} = {}) {
    overlay.hidden = false
    overlay.replaceChildren()
    const head = document.createElement('div'); head.className = 'code-overlay-head'
    const heading = document.createElement('strong'); heading.textContent = title
    const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label','Close')
    head.append(heading,close)
    const input = document.createElement('input'); input.type = 'search'; input.placeholder = 'Type a node ID, speaker or line'; input.setAttribute('aria-label',title)
    const list = document.createElement('div'); list.className = 'code-overlay-list'; list.setAttribute('role','listbox')
    overlay.append(head,...(filter ? [input] : []),list)
    let shown = []
    const render = () => {
      const q = input.value.trim().toLocaleLowerCase()
      shown = (q ? items.filter(item => (item.label+' '+(item.detail ?? '')).toLocaleLowerCase().includes(q)) : items).slice(0,60)
      list.replaceChildren(...shown.map((item,i) => {
        const row = document.createElement('button'); row.type = 'button'; row.setAttribute('role','option')
        if (i === 0) row.setAttribute('aria-selected','true')
        const a = document.createElement('span'); a.textContent = item.label
        const b = document.createElement('small'); b.textContent = item.detail ?? ''
        row.append(a,b)
        row.addEventListener('click',() => {hide(); pick(item)})
        return row
      }))
    }
    const hide = () => {overlay.hidden = true; overlay.replaceChildren(); view.focus()}
    close.addEventListener('click',hide)
    overlay.onkeydown = event => {
      if (event.key === 'Escape') {event.preventDefault(); hide()}
      if (event.key === 'Enter' && event.target === input && shown[0]) {event.preventDefault(); hide(); pick(shown[0])}
      if (event.key === 'ArrowDown' && event.target === input) {event.preventDefault(); list.querySelector('button')?.focus()}
    }
    input.addEventListener('input',render)
    render()
    ;(filter ? input : list.querySelector('button') ?? close).focus()
  }
  const quickOpen = () => {
    const index = idx(view.state)
    listOverlay('Go to node',symbols(index,host.graph()).map(s => ({label:s.id,detail:s.kind+' · '+s.detail,id:s.id})),item => revealNode(item.id),{filter:true})
    return true
  }
  function showReferences(id = symbolAtCursor()) {
    if (!id) return true
    const index = idx(view.state), g = host.graph()
    const refs = referencesTo(index,id)
    listOverlay(refs.length+' reference'+(refs.length === 1 ? '' : 's')+' to '+id,
      refs.map(ref => ({label:ref.node ?? 'entry',detail:(ref.field ?? '')+(ref.node ? ' · '+preview(g?.nodes?.[ref.node]) : ''),pos:ref.from})),item => jump(item.pos+1))
    return true
  }
  const renameSymbol = () => {
    const id = symbolAtCursor()
    if (!id) return true
    overlay.hidden = false
    overlay.replaceChildren()
    const form = document.createElement('form'); form.className = 'code-rename'
    const label = document.createElement('label'); label.textContent = 'Rename node '+id+' and every link to it'
    const input = document.createElement('input'); input.value = id; input.maxLength = 128
    const ok = document.createElement('button'); ok.type = 'submit'; ok.textContent = 'Rename'; ok.className = 'primary'
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancel'
    form.append(label,input,ok,cancel); overlay.append(form)
    const hide = () => {overlay.hidden = true; overlay.replaceChildren(); view.focus()}
    cancel.addEventListener('click',hide)
    form.addEventListener('keydown',event => {if (event.key === 'Escape') {event.preventDefault(); hide()}})
    form.addEventListener('submit',event => {
      event.preventDefault()
      const next = input.value.trim()
      flush()
      if (next && next !== id && host.rename(id,next)) {hide(); revealNode(next)}
    })
    input.select(); input.focus()
    return true
  }
  const formatDocument = () => {
    const text = view.state.doc.toString()
    let parsed
    try {parsed = JSON.parse(text)} catch {host.notice('Fix the JSON syntax error before formatting.'); return true}
    const next = formatGraph(parsed)
    if (next !== text) view.dispatch({changes:{from:0,to:view.state.doc.length,insert:next}})
    return true
  }
  // Ctrl+. lists the quick fixes for the diagnostics under the cursor.
  const quickFixMenu = () => {
    const pos = view.state.selection.main.head, items = []
    forEachDiagnostic(view.state,(d,from,to) => {
      if (pos < from || pos > to) return
      for (const action of d.actions ?? []) items.push({label:action.name,detail:d.source ?? d.severity,run:() => action.apply(view,from,to)})
    })
    if (!items.length) {host.notice('No quick fixes at the cursor.'); return true}
    listOverlay('Quick fixes',items,item => item.run())
    return true
  }
  const foldOthers = () => {
    const keep = nodeAt(idx(view.state),view.state.selection.main.head)?.id
    const effects = []
    for (const node of idx(view.state).order) {
      if (node.id === keep) continue
      const line = view.state.doc.lineAt(node.keyFrom), range = foldable(view.state,line.from,line.to)
      if (range) effects.push(foldEffect.of(range))
    }
    view.dispatch({effects})
    return true
  }

  // ---------- commit to and sync from the project ----------
  function nodeSlices(text,index) {
    const map = new Map()
    for (const node of index.order) map.set(node.id,text.slice(node.keyFrom,node.to))
    return map
  }
  // The committed document is kept as a CodeMirror Text and turned into a string only when a commit needs it.
  const committedText = () => committed.text ??= committed.doc.toString()
  function commit(text,parsed,index) {
    // Keep node identities for nodes whose text did not change, so the rest of the IDE stays cheap.
    const before = committed.slices ?? nodeSlices(committedText(),indexText(committedText()))
    const after = nodeSlices(text,index)
    const old = host.graph()
    const nodes = {}
    for (const id of Object.keys(parsed.nodes ?? {})) nodes[id] = before.get(id) === after.get(id) && old.nodes?.[id] ? old.nodes[id] : parsed.nodes[id]
    const next = {...parsed,nodes}
    dirty = false
    committed = {graph:next,text,slices:after}
    graph = next
    committing = true
    try {host.commit(next)} finally {committing = false}
    committed.graph = host.graph()
    graph = committed.graph
  }
  function flush() {
    if (!dirty) return
    const text = view.state.doc.toString()
    try {
      const parsed = JSON.parse(text)
      commit(text,parsed,indexText(text))
    } catch { /* Stays dirty; the banner explains. */ }
  }
  function sync(next) {
    if (committing || next === graph) return
    if (dirty) {
      flush()
      if (dirty) {showBanner('The project changed outside the editor while the JSON has an error. Reload from the project to continue.'); return}
      if (next === graph) return
    }
    const prev = graph
    graph = next
    const sameShape = prev && next && prev.entry === next.entry && prev.seed === next.seed && prev.schema === next.schema && (prev.assets === next.assets || JSON.stringify(prev.assets) === JSON.stringify(next.assets)) &&
      Object.keys(prev.nodes).length === Object.keys(next.nodes).length && Object.keys(next.nodes).every(id => Object.hasOwn(prev.nodes,id))
    const index = idx(view.state)
    if (sameShape && !index.stale) {
      const changes = []
      for (const id of Object.keys(next.nodes)) {
        if (next.nodes[id] === prev.nodes[id]) continue
        const node = index.nodes.get(id)
        if (!node) {changes.length = 0; break}
        changes.push({from:node.keyFrom,to:node.to,insert:JSON.stringify(id)+': '+JSON.stringify(next.nodes[id],null,2).replace(/\n/g,'\n    ')})
      }
      if (changes.length) {
        view.dispatch({changes,userEvent:'sync'})
        committed = {graph:next,doc:view.state.doc}
        return
      }
      if (!changes.length && Object.keys(next.nodes).every(id => next.nodes[id] === prev.nodes[id])) {committed = {...committed,graph:next}; return}
    }
    const keep = nodeAt(index,view.state.selection.main.head)?.id
    const text = formatGraph(next)
    view.dispatch({changes:{from:0,to:view.state.doc.length,insert:text},userEvent:'sync'})
    view.dispatch({effects:setIndex.of(indexText(text))})
    committed = {graph:next,text,doc:view.state.doc}
    if (keep) revealNode(keep)
  }
  // One node changed in the inspector or script view: replace just its text.
  function syncNode(id,next) {
    const node = nodeRange(view.state,id)
    if (dirty || committing || !node || !next.nodes[id] || !graph?.nodes?.[id]) {sync(next); return}
    graph = next
    view.dispatch({changes:{from:node.keyFrom,to:node.to,insert:JSON.stringify(id)+': '+JSON.stringify(next.nodes[id],null,2).replace(/\n/g,'\n    ')},userEvent:'sync'})
    committed = {graph:next,doc:view.state.doc}
  }
  function runFix(fix) {
    flush()
    const target = host.applyFix(fix)
    if (target) setTimeout(() => revealNode(target),0)
  }
  function showBanner(message) {
    if (!message && !broken) {banner.hidden = true; return}
    banner.hidden = false
    banner.replaceChildren()
    const text = document.createElement('span')
    const line = broken ? view.state.doc.lineAt(Math.min(broken.from,view.state.doc.length)).number : null
    text.textContent = message ?? 'JSON syntax error on line '+line+': '+broken.message+'. The project keeps the last valid graph.'
    const go = document.createElement('button'); go.type = 'button'; go.textContent = 'Go to error'
    go.addEventListener('click',() => broken && jump(broken.from))
    const reload = document.createElement('button'); reload.type = 'button'; reload.textContent = 'Reload from project'
    reload.addEventListener('click',() => {dirty = false; broken = null; const g = host.graph(); graph = null; sync(g); showBanner()})
    const keep = document.createElement('button'); keep.type = 'button'; keep.textContent = 'Download JSON draft'
    keep.addEventListener('click',() => {
      const url = URL.createObjectURL(new Blob([view.state.doc.toString()],{type:'application/json'}))
      const a = document.createElement('a'); a.href = url; a.download = 'graph-draft.json'; a.click()
      setTimeout(() => URL.revokeObjectURL(url),1000)
    })
    banner.append(text,...(broken ? [go] : []),reload,keep)
  }

  // ---------- breadcrumbs, status and minimap ----------
  let crumbFrame, crumbTimer
  const updateCrumbs = () => {
    crumbFrame = 0
    const index = idx(view.state), pos = view.state.selection.main.head
    const path = pathAt(src(view.state),index,pos)
    crumbs.replaceChildren(...['graph',...path].map((part,i,all) => {
      const span = document.createElement(i === 2 && part ? 'button' : 'span')
      span.textContent = typeof part === 'number' ? '['+part+']' : part
      if (span.tagName === 'BUTTON') {span.type = 'button'; span.addEventListener('click',() => host.showInGraph(String(part)))}
      return span
    }))
    const line = view.state.doc.lineAt(pos)
    cursorText = 'Ln '+line.number+', Col '+(pos-line.from+1)+(view.state.selection.ranges.length > 1 ? ' · '+view.state.selection.ranges.length+' cursors' : '')
    renderStatus()
  }
  let cursorText = '', lintText = ''
  const renderStatus = () => {
    status.textContent = [cursorText,parseText,lintText,'JSON · graph schema 1','Fira Code '+settings.weight,
      (Object.keys(graph?.nodes ?? {}).length).toLocaleString('en-US')+' nodes',(view.state.doc.length/1e6).toFixed(1)+' MB'].filter(Boolean).join('   ·   ')
  }
  const updateStatus = data => {
    const errors = data.diagnostics.filter(d => d.severity === 'error').length, warnings = data.diagnostics.length-errors
    lintText = errors+' errors · '+warnings+' warnings · checked in '+Math.round(data.ms ?? 0)+' ms'
    renderStatus()
  }
  let miniMarks = []
  function paintMinimap(diagnostics) {
    if (diagnostics) miniMarks = diagnostics
    if (!settings.minimap) return
    const dpr = devicePixelRatio || 1, w = mini.clientWidth || 70, h = mini.clientHeight || 400
    mini.width = Math.round(w*dpr); mini.height = Math.round(h*dpr)
    const ctx = mini.getContext('2d'), style = getComputedStyle(root)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    ctx.clearRect(0,0,w,h)
    const lines = view.state.doc.lines, g = host.graph()
    const color = {line:style.getPropertyValue('--edge-line'),choice:style.getPropertyValue('--edge-choice'),end:style.getPropertyValue('--edge-end')}
    const index = idx(view.state)
    const step = Math.max(1,Math.floor(index.order.length/(h*2)))
    for (let i = 0; i < index.order.length; i += step) {
      const node = index.order[i], kind = g?.nodes?.[node.id]?.kind ?? 'line'
      const a = view.state.doc.lineAt(Math.min(node.keyFrom,view.state.doc.length)).number/lines
      const b = view.state.doc.lineAt(Math.min(node.to,view.state.doc.length)).number/lines
      ctx.fillStyle = color[kind] || color.line
      // Dialogue is a faint wash; choices and endings stand out like section marks.
      ctx.globalAlpha = kind === 'line' ? .14 : .95
      if (kind === 'line') ctx.fillRect(12,a*h,w-26,Math.max(1,(b-a)*h))
      else ctx.fillRect(4,a*h,w-12,Math.max(1.5,Math.min(3,(b-a)*h)))
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = style.getPropertyValue('--error')
    for (const d of miniMarks.slice(0,500)) {
      if (d.severity !== 'error') continue
      const y = view.state.doc.lineAt(Math.min(d.from,view.state.doc.length)).number/lines*h
      ctx.fillRect(w-8,y-1,6,3)
    }
    paintViewport()
  }
  const viewport = document.createElement('div')
  viewport.className = 'code-minimap-view'
  function paintViewport() {
    if (!settings.minimap) return
    const scroller = view.scrollDOM, h = mini.clientHeight || 1
    const total = Math.max(1,scroller.scrollHeight)
    viewport.style.top = (scroller.scrollTop/total*h)+'px'
    viewport.style.height = Math.max(6,scroller.clientHeight/total*h)+'px'
  }
  const scrollFromMinimap = event => {
    const rect = mini.getBoundingClientRect(), f = Math.min(1,Math.max(0,(event.clientY-rect.top)/rect.height))
    view.scrollDOM.scrollTop = f*view.scrollDOM.scrollHeight-view.scrollDOM.clientHeight/2
  }
  mini.addEventListener('pointerdown',event => {
    scrollFromMinimap(event); mini.setPointerCapture(event.pointerId)
    mini.onpointermove = e => {if (e.buttons === 1) scrollFromMinimap(e)}
    mini.onpointerup = () => {mini.onpointermove = null}
  })

  // Incoming-link counts per node, computed once per full index (code lens runs for every visible node).
  const incomingCache = new WeakMap()
  function incomingCount(index,id) {
    let counts = incomingCache.get(index.refs)
    if (!counts) {counts = new Map(); for (const ref of index.refs) counts.set(ref.value,(counts.get(ref.value) ?? 0)+1); incomingCache.set(index.refs,counts)}
    return counts.get(id) ?? 0
  }

  // ---------- the view ----------
  const storyKeys = [
    {key:'F12',run:goToDefinition},{key:'Mod-F12',run:goToDefinition},{key:'Shift-F12',run:() => showReferences()},
    {key:'F2',run:renameSymbol},{key:'Mod-p',run:quickOpen,preventDefault:true},{key:'Mod-Shift-o',run:quickOpen,preventDefault:true},
    {key:'Shift-Alt-f',run:formatDocument},{key:'Mod-.',run:quickFixMenu,preventDefault:true},{key:'Mod-g',run:gotoLine,preventDefault:true},
    {key:'Mod-k Mod-0',run:view => foldAll(view)},{key:'Mod-k Mod-j',run:view => unfoldAll(view)},{key:'Mod-k Mod-o',run:foldOthers},
    {key:'Mod-s',run:() => {flush(); host.save(); return true},preventDefault:true}
  ]
  const state = EditorState.create({doc:committed.text,extensions:[
    storyIndex,lineNumbers(),highlightActiveLineGutter(),highlightSpecialChars(),history(),foldGutter(),drawSelection(),dropCursor(),
    EditorState.allowMultipleSelections.of(true),indentOnInput(),syntaxHighlighting(storyHighlight),bracketMatching(),closeBrackets(),
    autocompletion({override:[completionSource],activateOnTyping:true,maxRenderedOptions:80}),
    // VS Code mouse model: Ctrl+click goes to definition, Alt+click adds a cursor, Shift+Alt+drag selects a column.
    EditorView.clickAddsSelectionRange.of(event => event.altKey && !event.shiftKey),
    rectangularSelection({eventFilter:event => event.altKey && event.shiftKey}),crosshairCursor({key:'Alt'}),highlightActiveLine(),highlightSelectionMatches(),json(),
    linter(lintSource,{delay:350}),lintGutter(),hover,hints,structure,
    keymap.of([...storyKeys,...closeBracketsKeymap,...defaultKeymap,...searchKeymap,...historyKeymap,...foldKeymap,...completionKeymap,...lintKeymap,indentWithTab]),
    wrapC.of(settings.wrap ? EditorView.lineWrapping : []),whitespaceC.of(settings.whitespace ? highlightWhitespace() : []),themeC.of(fontTheme()),
    EditorView.contentAttributes.of({'aria-label':'Graph JSON','spellcheck':'false'}),
    EditorView.domEventHandlers({
      mousedown(event,view) {
        if (!(event.ctrlKey || event.metaKey) || event.button !== 0) return false
        const pos = view.posAtCoords({x:event.clientX,y:event.clientY})
        if (pos === null) return false
        view.dispatch({selection:EditorSelection.cursor(pos)})
        goToDefinition()
        event.preventDefault()
        return true
      },
      blur() {flush()}
    }),
    EditorView.updateListener.of(update => {
      if (update.docChanged && update.transactions.some(tr => !tr.isUserEvent('sync'))) dirty = true
      if (update.docChanged) {
        // Breadcrumbs and the status line settle after a typing pause, like VS Code.
        cancelAnimationFrame(crumbFrame); clearTimeout(crumbTimer)
        crumbFrame = 0; crumbTimer = setTimeout(updateCrumbs,140)
      } else if (update.selectionSet && !crumbFrame) {
        clearTimeout(crumbTimer)
        crumbFrame = requestAnimationFrame(updateCrumbs)
      }
      if (update.selectionSet || update.docChanged) {
        if (update.selectionSet && update.transactions.some(tr => tr.isUserEvent('select') || tr.isUserEvent('input') || tr.isUserEvent('delete') || tr.selection)) {
          clearTimeout(selectTimer)
          selectTimer = setTimeout(() => {
            const id = nodeAt(idx(view.state),view.state.selection.main.head)?.id
            if (id) {revealFromEditor = true; host.select(id)}
          },150)
        }
      }
      if (update.geometryChanged || update.viewportChanged) paintViewport()
    })
  ]})
  const view = new EditorView({state,parent:body})
  body.append(mini)
  const miniWrap = document.createElement('div'); miniWrap.className = 'code-minimap-wrap'
  mini.replaceWith(miniWrap); miniWrap.append(mini,viewport)
  miniWrap.hidden = !settings.minimap
  view.scrollDOM.addEventListener('scroll',() => requestAnimationFrame(paintViewport),{passive:true})
  root.classList.toggle('smooth-caret',settings.smoothCaret)

  // Toolbar
  tool('Go to node',quickOpen,'Go to node (Ctrl+P)')
  tool('Find',() => openSearchPanel(view),'Find and replace (Ctrl+F)')
  tool('Format',formatDocument,'Format document (Shift+Alt+F)')
  tool('Fold others',foldOthers,'Fold every node except the current one (Ctrl+K Ctrl+O)')
  tool('Unfold all',() => unfoldAll(view),'Unfold all (Ctrl+K Ctrl+J)')
  const compare = tool('Compare…',() => {
    const choices = [{label:'Last saved revision',detail:'Changes since your last save',source:'saved'},{label:'Imported file',detail:'Changes since the file was imported',source:'original'}]
    listOverlay('Compare the current graph with',choices,item => showDiff(item.source))
  },'Compare with the last save or the imported file')
  const toggle = (label,key) => {
    const b = tool(label,() => {settings = writeEditorSettings({[key]:!settings[key]})},label)
    b.dataset.setting = key
    b.setAttribute('aria-pressed',String(settings[key]))
    return b
  }
  toggle('Wrap','wrap'); toggle('Minimap','minimap'); toggle('Hints','inlayHints'); toggle('Ligatures','ligatures')
  tool('Editor settings',() => host.openSettings(),'Font, size and display options')

  function applySettings(next) {
    settings = next
    view.dispatch({effects:[wrapC.reconfigure(settings.wrap ? EditorView.lineWrapping : []),whitespaceC.reconfigure(settings.whitespace ? highlightWhitespace() : []),themeC.reconfigure(fontTheme())]})
    for (const b of toolbar.querySelectorAll('[data-setting]')) b.setAttribute('aria-pressed',String(settings[b.dataset.setting]))
    miniWrap.hidden = !settings.minimap
    root.classList.toggle('smooth-caret',settings.smoothCaret)
    view.dispatch({effects:setIndex.of(idx(view.state))})
    requestAnimationFrame(() => paintMinimap())
    renderStatus()
  }
  const onSettings = event => applySettings(event.detail)
  window.addEventListener('scriptorium:editor-settings',onSettings)

  // Diff of changed nodes only, side by side.
  function showDiff(source) {
    flush()
    const current = host.graph()
    let base = null
    if (source === 'saved') base = host.savedGraph()
    else {const raw = host.originalText(); if (raw) try {base = JSON.parse(raw.replace(/^\uFEFF/,''))} catch {base = null}}
    if (!base) {host.notice(source === 'saved' ? 'There is no saved revision to compare with yet.' : 'This project has no imported file to compare with.'); return}
    const ids = [...new Set([...Object.keys(base.nodes ?? {}),...Object.keys(current.nodes)])]
    const changed = ids.filter(id => JSON.stringify(base.nodes?.[id]) !== JSON.stringify(current.nodes[id]))
    const top = ['schema','seed','entry','assets'].filter(key => JSON.stringify(base[key]) !== JSON.stringify(current[key]))
    const pick = (g,list) => {
      const out = {}
      for (const key of top) out[key] = g[key]
      out.nodes = {}
      for (const id of list) if (g.nodes && Object.hasOwn(g.nodes,id)) out.nodes[id] = g.nodes[id]
      return formatGraph(out)
    }
    const added = changed.filter(id => !base.nodes?.[id]).length, removed = changed.filter(id => !current.nodes[id]).length
    overlay.hidden = false
    overlay.className = 'code-overlay code-diff'
    overlay.replaceChildren()
    const head = document.createElement('div'); head.className = 'code-overlay-head'
    const title = document.createElement('strong')
    title.textContent = changed.length ? changed.length+' nodes differ · '+added+' added · '+removed+' removed'+(top.length ? ' · '+top.join(', ')+' changed' : '') : 'No differences'
    const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label','Close comparison')
    head.append(title,close)
    const labels = document.createElement('div'); labels.className = 'code-diff-labels'
    labels.innerHTML = ''
    const l = document.createElement('span'); l.textContent = source === 'saved' ? 'Last saved' : 'Imported file'
    const r = document.createElement('span'); r.textContent = 'Current'
    labels.append(l,r)
    const holder = document.createElement('div'); holder.className = 'code-diff-body'
    overlay.append(head,labels,holder)
    const shared = [EditorView.editable.of(false),EditorState.readOnly.of(true),syntaxHighlighting(storyHighlight),json(),lineNumbers(),themeC.of(fontTheme())]
    const merge = new MergeView({a:{doc:pick(base,changed),extensions:shared},b:{doc:pick(current,changed),extensions:shared},parent:holder,
      collapseUnchanged:{margin:3,minSize:6},diffConfig:{scanLimit:20000,timeout:1500}})
    const hide = () => {merge.destroy(); overlay.hidden = true; overlay.className = 'code-overlay'; overlay.replaceChildren(); view.focus()}
    close.addEventListener('click',hide)
    overlay.onkeydown = event => {if (event.key === 'Escape') hide()}
    close.focus()
  }
  void compare

  // Finish the syntax tree in idle slices right after opening. Until it is complete every keystroke has to
  // re-parse up to the viewport (12+ ms on 6.7 MB); with a full tree an edit costs about 1 ms.
  let parseText = ''
  const idle = window.requestIdleCallback ?? (fn => setTimeout(() => fn({timeRemaining:() => 12}),16))
  let parseStopped = false
  const parseAll = deadline => {
    if (parseStopped) return
    const state = view.state, length = state.doc.length
    if (syntaxTreeAvailable(state,length)) {parseText = ''; renderStatus(); return}
    ensureSyntaxTree(state,length,Math.max(4,Math.min(40,deadline.timeRemaining())))
    const done = syntaxTree(state).length
    parseText = 'Parsing '+Math.min(99,Math.floor(done/length*100))+'%'
    renderStatus()
    idle(parseAll,{timeout:200})
  }
  idle(parseAll,{timeout:200})

  container.replaceChildren(root)
  try {await document.fonts.load(settings.weight+' '+settings.fontSize+'px "Fira Code"','{"a":1}'); view.requestMeasure()} catch { /* fallback fonts */ }
  requestAnimationFrame(() => {paintMinimap(); updateCrumbs()})
  forceLinting(view)

  return {
    element:root,
    view,
    sync(next) {sync(next)},
    syncNode(id,next) {syncNode(id,next)},
    reveal(id) {
      if (revealFromEditor) {revealFromEditor = false; return}
      const index = idx(view.state), current = nodeAt(index,view.state.selection.main.head)?.id
      if (current !== id) revealNode(id)
    },
    flush,
    focus() {view.focus()},
    undo() {return undo(view)},
    redo() {return redo(view)},
    parsed() {return syntaxTreeAvailable(view.state,view.state.doc.length)},
    destroy() {
      parseStopped = true
      window.removeEventListener('scriptorium:editor-settings',onSettings)
      worker?.terminate()
      view.destroy()
    }
  }
}
