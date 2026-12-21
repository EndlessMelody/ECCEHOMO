// Section 1 · Writing feel: the Writing tools page, review comments in the inspector, and the Manuscript view.
import {el,button,page,panel,contents,stats,stat,chip,empty,table,later,setField,getField} from './kit.mjs'
import {typographyReport,typographyRuleIds,spellingReport,speakerVariants,voiceProfiles,snippets,buildSnippet,commentSummary,words} from './writing.mjs'
import {has,links} from '../domain/project.mjs'

const short = (text,max = 90) => {const t = String(text ?? ''); return t.length > max ? t.slice(0,max-1)+'…' : t}

// ---------- Writing tools page ----------
export function mountWritingTools(pane,ctx) {
  const enabled = new Set(typographyRuleIds.map(rule => rule.id))
  let typo = null, spelling = null
  const typoHost = el('div'), spellHost = el('div'), nameHost = el('div'), voiceHost = el('div'), commentHost = el('div'), snippetHost = el('div')

  function renderTypography() {
    if (!typo) {typoHost.replaceChildren(empty('Scan to find decomposed Vietnamese (NFD) text, straight quotes, "...", double spaces and stray spaces before punctuation.')); return}
    if (!typo.length) {typoHost.replaceChildren(empty('Every line and option label is clean.')); return}
    const apply = rows => ctx.edit(p => {for (const row of rows) if (has(p.graph.nodes,row.node)) setField(p.graph.nodes[row.node],row.field,row.fixed)}) &&
      (ctx.notice('Fixed '+rows.length+' strings.'),scanTypography())
    typoHost.replaceChildren(
      stats(stat('strings to fix',typo.length),stat('decomposed (NFD)',typo.filter(r => r.nfc).length,'look identical, break search and the hash')),
      el('div',{class:'button-row'},button('Fix all '+typo.length,() => apply(typo),{class:'primary'})),
      table(['Node','Before','After',''],typo.map(row => [row.node,short(row.text),short(row.fixed),
        [button('Fix',() => apply([row])),button('Go',() => ctx.locate(row.node,row.field))]])))
  }
  const scanTypography = async () => {typo = await later(typoHost,'Scanning dialogue…',() => typographyReport(ctx.project().graph,[...enabled])); renderTypography()}

  function renderSpelling() {
    const dictionary = ctx.project().studio.dictionary
    const dict = el('div',{class:'studio-chips'},...dictionary.slice(0,400).map(word => el('span',{class:'studio-chip removable'},word,
      button('×',() => ctx.edit(p => {p.studio.dictionary = p.studio.dictionary.filter(w => w !== word)}) && renderSpelling(),{'aria-label':'Remove '+word+' from the dictionary'}))))
    const addInput = el('input',{placeholder:'Add names or invented words, separated by commas','aria-label':'Add words to the project dictionary'})
    const add = () => {
      const list = addInput.value.split(',').map(w => w.trim()).filter(Boolean)
      if (list.length && ctx.edit(p => {p.studio.dictionary = [...new Set([...p.studio.dictionary,...list])]})) {addInput.value = ''; renderSpelling()}
    }
    addInput.addEventListener('keydown',event => {if (event.key === 'Enter') add()})
    const body = !spelling ? empty('Scan to find rare words one letter or tone mark away from a common word, such as "nguời" next to "người".')
      : !spelling.length ? empty('No likely typos found.')
      : table(['Word','Uses','Did you mean','In','' ],spelling.map(row => [row.word,row.count,row.suggestion+' ('+row.suggestionCount+'×)',
        row.nodes.map(id => button(id,() => ctx.locate(id))),
        [button('Replace',() => replaceWord(row.word,row.suggestion)),button('Add to dictionary',() => {
          ctx.edit(p => {p.studio.dictionary = [...new Set([...p.studio.dictionary,row.word])]})
          spelling = spelling.filter(r => r.word !== row.word); renderSpelling()})]]))
    spellHost.replaceChildren(body,el('h3',{text:'Project dictionary · '+dictionary.length}),el('div',{class:'studio-inline'},addInput,button('Add',add)),dict)
  }
  function replaceWord(from,to) {
    const pattern = new RegExp('(^|[^\\p{L}\\p{M}])('+from.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')(?=$|[^\\p{L}\\p{M}])','giu')
    let count = 0
    const swap = text => text.normalize('NFC').replace(pattern,(m,lead,word) => {count++; return lead+(word[0] === word[0].toLocaleUpperCase('vi') ? to[0].toLocaleUpperCase('vi')+to.slice(1) : to)})
    ctx.edit(p => {
      for (const node of Object.values(p.graph.nodes)) {
        if (node.kind === 'line' && typeof node.text === 'string' && pattern.test(node.text.normalize('NFC'))) {pattern.lastIndex = 0; node.text = swap(node.text)}
        pattern.lastIndex = 0
        if (node.kind === 'choice') for (const option of node.options) option.label = swap(option.label ?? '')
      }
    })
    ctx.notice('Replaced '+count+' × "'+from+'" with "'+to+'".')
    spelling = spelling.filter(r => r.word !== from)
    renderSpelling()
  }
  const scanSpelling = async () => {spelling = await later(spellHost,'Checking words…',() => spellingReport(ctx.project().graph,ctx.project().studio.dictionary)); renderSpelling()}

  function renderNames() {
    const pairs = speakerVariants(ctx.project().graph)
    nameHost.replaceChildren(!pairs.length ? empty('No near-duplicate speaker names.') : table(['Keep','Change','',''],pairs.map(pair => [
      pair.keep+' ('+pair.keepCount+')',pair.change+' ('+pair.changeCount+')',
      button('Rename to '+pair.keep,() => {ctx.edit(p => {for (const node of Object.values(p.graph.nodes)) if (node.kind === 'line' && node.speaker === pair.change) node.speaker = pair.keep}); renderNames()}),
      button('Keep both',() => {ctx.edit(p => {p.studio.dictionary = [...new Set([...p.studio.dictionary,pair.change])]}); renderNames()})])))
  }

  function renderVoice() {
    const profiles = voiceProfiles(ctx.project().graph).filter(p => p.lines >= 3)
    voiceHost.replaceChildren(!profiles.length ? empty('Write a few lines per character to see their voice.') :
      el('div',{class:'studio-cards'},...profiles.map(profile => el('article',{class:'studio-card voice-card'},
        el('h3',{text:profile.speaker}),
        el('p',{class:'muted',text:profile.lines+' lines · '+profile.meanWords+' words per line · '+Math.round(profile.questionRate*100)+'% questions · '+Math.round(profile.exclaimRate*100)+'% exclamations'}),
        profile.distinctive.length ? el('div',{class:'studio-chips'},...profile.distinctive.map(d => chip(d.word+' ×'+d.count))) : el('p',{class:'muted',text:'No distinctive words yet.'}),
        profile.outliers.length ? el('details',{},el('summary',{text:profile.outliers.length+' lines out of character length'}),
          ...profile.outliers.map(o => button(o.id+' · '+o.count+' words · '+o.reason,() => ctx.locate(o.id,'text')))) : null))))
  }

  function renderSnippets() {
    const id = ctx.selected(), graph = ctx.project().graph
    const node = id !== undefined && has(graph.nodes,id) ? graph.nodes[id] : null
    snippetHost.replaceChildren(
      el('p',{class:'muted',text:node ? 'Inserts after '+id+(node.kind === 'line' && node.next ? ' and continues to '+node.next+'.' : '.') : 'Select a dialogue node first; snippets are inserted after it.'}),
      el('div',{class:'studio-cards'},...snippets.map(s => el('article',{class:'studio-card'},el('h3',{text:s.label}),el('p',{class:'muted',text:s.detail}),
        button('Insert',() => ctx.insertSnippet(s.id),{disabled:!node || node.kind !== 'line'})))))
  }

  function renderComments() {
    const project = ctx.project(), summary = commentSummary(project.studio.comments,project.graph)
    const open = project.studio.comments.filter(c => !c.resolved && !c.parent)
    commentHost.replaceChildren(stats(stat('open threads',summary.open),stat('resolved',summary.resolved),stat('on deleted nodes',summary.orphaned)),
      !open.length ? empty('No open review comments. Add one from the node inspector.') :
      table(['Node','Comment','By',''],open.map(c => [c.node,short(c.body,120)+(c.suggestion ? ' · suggests a rewrite' : ''),c.author || '—',
        [button('Go',() => ctx.locate(c.node)),button('Resolve',() => {ctx.edit(p => {const t = p.studio.comments.find(x => x.id === c.id); if (t) t.resolved = true}); renderComments()})]])))
  }

  const rules = el('div',{class:'studio-chips'},...typographyRuleIds.map(rule => {
    const input = el('input',{type:'checkbox',checked:true})
    input.addEventListener('change',() => {input.checked ? enabled.add(rule.id) : enabled.delete(rule.id)})
    return el('label',{class:'studio-chip toggle'},input,rule.label)
  }))
  pane.replaceChildren(page('Writing tools','Polish dialogue across the whole story. Every change goes through Undo.',
    contents([['typography','Unicode & typography'],['spelling','Spelling'],['names','Speaker names'],['voice','Voice'],['snippets','Snippets'],['comments','Review comments']]),
    panel('typography','Unicode & typography','Normalises Vietnamese to NFC and fixes common typing habits. Choose the rules, then scan.',rules,
      el('div',{class:'button-row'},button('Scan',scanTypography,{class:'primary'})),typoHost),
    panel('spelling','Spelling','Finds likely typos without a bundled dictionary. Names and invented words go in the project dictionary.',
      el('div',{class:'button-row'},button('Check spelling',scanSpelling,{class:'primary'})),spellHost),
    panel('names','Speaker names','The same character spelled two ways splits their colour, voice script and stats.',nameHost),
    panel('voice','Voice consistency','How each character talks: line length, questions, exclamations and words they use more than others.',voiceHost),
    panel('snippets','Snippets','Insert a ready-made structure with fresh node IDs.',snippetHost),
    panel('comments','Review comments','Threads stay in this Scriptorium project. They are never exported to the runtime graph.',commentHost)))
  renderTypography(); renderSpelling(); renderNames(); renderVoice(); renderSnippets(); renderComments()
  const onSelect = () => renderSnippets()
  window.addEventListener('scriptorium:selection',onSelect)
  return () => window.removeEventListener('scriptorium:selection',onSelect)
}

// ---------- review comments in the inspector ----------
export function commentSection(ctx,id) {
  const project = ctx.project(), all = project.studio.comments
  const threads = all.filter(c => c.node === id && !c.parent)
  const box = el('section',{class:'inspector-section studio-review'},el('h3',{text:'Review · '+threads.filter(t => !t.resolved).length+' open'}))
  const node = project.graph.nodes[id]
  for (const thread of threads) {
    const replies = all.filter(c => c.parent === thread.id)
    const item = el('article',{class:'studio-comment'+(thread.resolved ? ' resolved' : '')},
      el('header',{},el('strong',{text:thread.author || 'Reviewer'}),el('small',{class:'muted',text:thread.at ? new Date(thread.at).toLocaleString() : ''})),
      el('p',{text:thread.body}))
    if (thread.suggestion !== undefined) item.append(el('blockquote',{class:'studio-suggestion',text:thread.suggestion}),
      button('Apply suggestion',() => ctx.edit(p => {
        if (p.graph.nodes[id]?.kind === 'line') p.graph.nodes[id].text = thread.suggestion
        const t = p.studio.comments.find(c => c.id === thread.id); if (t) t.resolved = true
      }),{disabled:thread.resolved || node?.kind !== 'line'}))
    for (const reply of replies) item.append(el('div',{class:'studio-reply'},el('strong',{text:(reply.author || 'Reviewer')+': '}),reply.body))
    const replyInput = el('input',{placeholder:'Reply','aria-label':'Reply to comment'})
    replyInput.addEventListener('keydown',event => {
      if (event.key !== 'Enter' || !replyInput.value.trim()) return
      ctx.edit(p => {p.studio.comments.push({id:crypto.randomUUID(),node:id,parent:thread.id,body:replyInput.value.trim(),author:ctx.author(),at:new Date().toISOString(),resolved:false})})
    })
    item.append(el('div',{class:'studio-inline'},replyInput,
      button(thread.resolved ? 'Reopen' : 'Resolve',() => ctx.edit(p => {const t = p.studio.comments.find(c => c.id === thread.id); if (t) t.resolved = !t.resolved}))))
    box.append(item)
  }
  const input = el('textarea',{rows:2,placeholder:'Leave a review comment','aria-label':'New review comment'})
  const suggest = el('input',{type:'checkbox','aria-label':'Suggest a rewrite of the dialogue'})
  const rewrite = el('textarea',{rows:2,hidden:true,'aria-label':'Suggested dialogue',value:node?.kind === 'line' ? node.text ?? '' : ''})
  suggest.addEventListener('change',() => {rewrite.hidden = !suggest.checked})
  box.append(input,node?.kind === 'line' ? el('label',{class:'studio-inline'},suggest,'Suggest a rewrite') : null,rewrite,
    button('Comment',() => {
      if (!input.value.trim()) return
      ctx.edit(p => {p.studio.comments.push({id:crypto.randomUUID(),node:id,body:input.value.trim(),author:ctx.author(),at:new Date().toISOString(),resolved:false,
        ...(suggest.checked ? {suggestion:rewrite.value} : {})})})
    }))
  return box
}

// ---------- Manuscript view: one route read as a screenplay, edited in place ----------
export function renderManuscript(scene,ctx,state) {
  const graph = ctx.project().graph
  const start = state.start !== undefined && has(graph.nodes,state.start) ? state.start : graph.entry
  const sheet = el('article',{class:'manuscript',lang:'vi'})
  const seen = new Set()
  let id = start, count = 0, words = 0
  const limit = state.limit ?? 300
  while (id !== undefined && has(graph.nodes,id) && count < limit) {
    if (seen.has(id)) {sheet.append(el('p',{class:'ms-note',text:'↺ Loops back to '+id+'.'})); break}
    seen.add(id); count++
    const node = graph.nodes[id], nodeId = id
    if (node.kind === 'line') {
      const text = el('textarea',{class:'ms-text',rows:1,'data-field':'text','aria-label':'Dialogue of '+id,value:node.text ?? ''})
      const fit = () => {text.style.height = 'auto'; text.style.height = text.scrollHeight+'px'}
      text.addEventListener('input',() => {ctx.live(nodeId,'ms:'+nodeId,n => {n.text = text.value},text); fit()})
      requestAnimationFrame(fit)
      const narration = !node.speaker || /^(NAR|narrator|người kể)$/i.test(node.speaker)
      sheet.append(el('section',{class:'ms-line'+(narration ? ' narration' : '')+(ctx.selected() === id ? ' current' : ''),'data-node':id},
        narration ? null : el('button',{type:'button',class:'ms-speaker',text:node.speaker,style:'--speaker:'+ctx.speakerColor(node.speaker),onclick:() => ctx.select(nodeId)}),
        text,el('button',{type:'button',class:'ms-id',text:id,title:'Select '+id,onclick:() => ctx.select(nodeId)})))
      words += (node.text ?? '').trim().split(/\s+/).filter(Boolean).length
      id = node.next
    } else if (node.kind === 'choice') {
      const pick = Math.min(state.picks.get(id) ?? 0,node.options.length-1)
      sheet.append(el('section',{class:'ms-choice','data-node':id},el('h3',{text:'◆ Choice · '+id}),
        el('ol',{},...node.options.map((option,i) => el('li',{class:i === pick ? 'chosen' : ''},
          el('button',{type:'button',text:(option.label || option.id)+'  → '+option.next,onclick:() => {state.picks.set(nodeId,i); ctx.redraw()}}))))))
      id = node.options[pick]?.next
    } else {
      sheet.append(el('section',{class:'ms-end'},el('h3',{text:'◇ Ending · '+id})))
      id = undefined
    }
  }
  if (count >= limit && id !== undefined) sheet.append(button('Continue reading ('+limit+' more nodes)',() => {state.limit = limit+300; ctx.redraw()}))
  const minutes = words/160
  const head = el('div',{class:'view-heading'},el('div',{},el('small',{text:'MANUSCRIPT'}),el('h2',{text:'From '+start})),
    el('div',{class:'button-row'},
      el('span',{class:'muted',text:count+' nodes · '+words.toLocaleString('vi')+' words · about '+Math.max(1,Math.round(minutes))+' min reading'}),
      button('Start here',() => {state.start = ctx.selected(); state.limit = 300; ctx.redraw()},{disabled:ctx.selected() === undefined}),
      button('From the start',() => {state.start = undefined; state.limit = 300; ctx.redraw()}),
      button('Playtest this route',() => ctx.playRoute(start,state.picks))))
  scene.replaceChildren(el('section',{class:'script-view manuscript-view'},head,sheet))
  scene.querySelector('.ms-line.current')?.scrollIntoView({block:'center'})
}
export {words,links,getField,buildSnippet}
