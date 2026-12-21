// Section 4 · Production page: asset board, voice scripts, localisation and the Kickstarter demo slicer.
import {el,button,page,panel,contents,stats,stat,chip,empty,table,toCsv,parseCsv,saveFile,pickFile} from './kit.mjs'
import {assetManifest,assetStatuses,voiceScript,matchVoiceFiles,l10nRows,l10nProgress,toXliff,fromXliff,fromCsvRows,demoCut,sliceGraph} from './production.mjs'
import {simulateEndings} from './story.mjs'
import {routeTests} from './qa.mjs'
import {validate} from '../domain/validate.mjs'

const statusLabel = {missing:'Missing',brief:'Brief written',commissioned:'Commissioned',delivered:'Delivered'}

export function mountProduction(pane,ctx) {
  const assetHost = el('div'), voiceHost = el('div'), l10nHost = el('div'), demoHost = el('div')
  const name = suffix => ctx.filename(suffix).replace(/\.json$/,'')

  // ---------- asset board ----------
  let kindFilter = 'all'
  function renderAssets() {
    const project = ctx.project(), rows = assetManifest(project.graph,project.studio.assets)
    const kinds = [...new Set(rows.flatMap(r => r.kinds))].sort()
    const filter = el('select',{'aria-label':'Asset type'},el('option',{value:'all',text:'All types'}),...kinds.map(k => el('option',{value:k,text:k})))
    filter.value = kindFilter
    filter.addEventListener('change',() => {kindFilter = filter.value; renderAssets()})
    const shown = kindFilter === 'all' ? rows : rows.filter(r => r.kinds.includes(kindFilter))
    const set = (id,patch) => ctx.edit(p => {
      const prev = Object.hasOwn(p.studio.assets,id) ? p.studio.assets[id] : {status:'missing',note:''}
      Object.defineProperty(p.studio.assets,id,{value:{...prev,...patch},enumerable:true,writable:true,configurable:true})
    })
    const card = r => {
      const move = el('select',{'aria-label':'Status of '+r.id},...assetStatuses.map(s => el('option',{value:s,text:statusLabel[s]})))
      move.value = r.status
      move.addEventListener('change',() => set(r.id,{status:move.value}) && renderAssets())
      const note = el('textarea',{rows:2,placeholder:'Brief for the artist or composer','aria-label':'Brief for '+r.id,value:r.note})
      note.addEventListener('change',() => set(r.id,{note:note.value.slice(0,2000)}))
      return el('article',{class:'asset-card'},el('header',{},el('strong',{text:r.id}),r.defined ? null : chip('not in graph.assets','warn')),
        el('div',{class:'studio-chips'},...r.kinds.map(k => chip(k)),chip(r.uses+' uses')),
        r.nodes.length ? el('div',{class:'asset-uses'},...r.nodes.slice(0,4).map(id => button(id,() => ctx.locate(id)))) : null,note,move)
    }
    const counts = Object.fromEntries(assetStatuses.map(s => [s,shown.filter(r => r.status === s).length]))
    assetHost.replaceChildren(
      el('div',{class:'studio-inline'},filter,button('Download manifest (CSV)',() => saveFile(name('.assets')+'.csv',toCsv([['asset','types','uses','in graph.assets','status','brief','used in'],
        ...rows.map(r => [r.id,r.kinds.join(' '),r.uses,r.defined ? 'yes' : 'no',r.status,r.note,r.nodes.join(' ')])]),'text/csv;charset=utf-8'))),
      stats(...assetStatuses.map(s => stat(statusLabel[s],counts[s]))),
      !rows.length ? empty('The story does not reference any media yet. Add background, actor, music, voice or video IDs in the inspector.') :
      el('div',{class:'asset-board'},...assetStatuses.map(s => el('section',{class:'asset-column s-'+s},el('h3',{text:statusLabel[s]+' · '+counts[s]}),
        ...shown.filter(r => r.status === s).slice(0,150).map(card)))))
  }

  // ---------- voice scripts ----------
  let speaker = null, narrator = false, voiceMatch = null
  function renderVoice() {
    const project = ctx.project(), graph = project.graph
    const counts = new Map()
    for (const node of Object.values(graph.nodes)) if (node.kind === 'line' && node.speaker) counts.set(node.speaker,(counts.get(node.speaker) ?? 0)+1)
    const cast = [...counts].sort((a,b) => b[1]-a[1])
    const pick = el('select',{'aria-label':'Actor'},el('option',{value:'',text:'Everyone'}),...cast.map(([n,c]) => el('option',{value:n,text:n+' · '+c+' lines'})))
    pick.value = speaker ?? ''
    pick.addEventListener('change',() => {speaker = pick.value || null; renderVoice()})
    const nar = el('input',{type:'checkbox',checked:narrator})
    nar.addEventListener('change',() => {narrator = nar.checked; renderVoice()})
    const rows = voiceScript(graph,{scenes:project.studio.scenes,notes:project.notes,speaker,narrators:narrator ? [] : ['NAR']})
    const csv = () => toCsv([['line','scene','speaker','text','direction','previous line','voice asset','file name'],...rows.map(r => [r.id,r.scene,r.speaker,r.text,r.direction,r.context,r.voice,r.file+'.wav'])])
    const md = () => '# Voice script · '+(speaker ?? 'all actors')+'\n\n'+rows.map(r => '**'+r.id+'**'+(r.scene ? ' · '+r.scene : '')+' · `'+r.file+'.wav`\n'+
      (r.context ? '> '+r.context+'\n' : '')+'\n'+r.speaker+': '+r.text+(r.direction ? '\n\n*'+r.direction+'*' : '')+'\n').join('\n---\n\n')
    const importFiles = () => {
      const input = el('input',{type:'file',multiple:true,accept:'audio/*'})
      // Only file names are used; the audio itself is never read or stored.
      input.addEventListener('change',() => {voiceMatch = matchVoiceFiles(graph,[...input.files].map(f => f.name)); renderVoice()})
      input.click()
    }
    const link = el('input',{type:'checkbox'})
    voiceHost.replaceChildren(
      el('div',{class:'studio-inline'},pick,el('label',{class:'studio-inline'},nar,'Include narration (NAR)')),
      stats(stat('lines to record',rows.length),stat('characters',rows.reduce((a,r) => a+r.text.length,0).toLocaleString('vi')),stat('with directions',rows.filter(r => r.direction).length,'from editorial notes')),
      el('div',{class:'button-row'},button('Download CSV',() => saveFile(name('.voice-'+(speaker ? speaker.replace(/\W+/g,'-') : 'all'))+'.csv',csv(),'text/csv;charset=utf-8'),{class:'primary'}),
        button('Download script (Markdown)',() => saveFile(name('.voice-'+(speaker ? speaker.replace(/\W+/g,'-') : 'all'))+'.md',md(),'text/markdown;charset=utf-8')),
        button('Match recorded files…',importFiles)),
      voiceMatch ? el('div',{class:'voice-match'},
        el('p',{text:voiceMatch.matched.length+' files match a line · '+voiceMatch.unmatched.length+' do not'}),
        voiceMatch.unmatched.length ? el('details',{},el('summary',{text:'Unmatched files'}),el('p',{class:'muted',text:voiceMatch.unmatched.slice(0,200).join(', ')})) : null,
        el('label',{class:'studio-inline'},link,'Also set the voice field on matched lines (adds the asset IDs to graph.assets in the runtime graph)'),
        button('Mark matched voice lines as delivered',() => {
          ctx.edit(p => {
            for (const {file,id} of voiceMatch.matched) {
              const asset = file.replace(/\.[^.]+$/,'')
              Object.defineProperty(p.studio.assets,asset,{value:{status:'delivered',note:'Recorded: '+file},enumerable:true,writable:true,configurable:true})
              if (link.checked && p.graph.nodes[id]?.kind === 'line') {
                p.graph.nodes[id].voice = asset
                if (!Object.hasOwn(p.graph.assets,asset)) Object.defineProperty(p.graph.assets,asset,{value:{},enumerable:true,writable:true,configurable:true})
              }
            }
          }) && (ctx.notice(voiceMatch.matched.length+' voice lines marked delivered.'),voiceMatch = null,renderVoice(),renderAssets())
        },{class:'primary',disabled:!voiceMatch.matched.length})) : null,
      !rows.length ? empty('No lines for this actor.') : table(['Line','Speaker','Text','Previous line','File'],rows.map(r => [r.id,r.speaker,r.text,r.context,r.file]),{limit:150}))
  }

  // ---------- localisation ----------
  let lang = Object.keys(ctx.project().studio.translations)[0] ?? 'en', onlyMissing = true, query = ''
  function renderL10n() {
    const project = ctx.project(), graph = project.graph, tableData = project.studio.translations[lang] ?? {}
    const langs = [...new Set([lang,...Object.keys(project.studio.translations)])]
    const pick = el('select',{'aria-label':'Target language'},...langs.map(l => el('option',{value:l,text:l})))
    pick.value = lang
    pick.addEventListener('change',() => {lang = pick.value; renderL10n()})
    const add = el('input',{placeholder:'Add language (en, ja, zh-Hans…)','aria-label':'Add a target language',class:'studio-lang-input'})
    add.addEventListener('keydown',event => {
      if (event.key !== 'Enter') return
      const code = add.value.trim()
      if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(code)) {ctx.notice('Use a language code such as en, ja or zh-Hans.'); return}
      lang = code
      ctx.edit(p => {if (!Object.hasOwn(p.studio.translations,code)) p.studio.translations[code] = {}}) && renderL10n()
    })
    const progress = l10nProgress(graph,tableData)
    const save = (patch) => ctx.edit(p => {
      const t = {...(p.studio.translations[lang] ?? {})}
      for (const [k,v] of Object.entries(patch)) Object.defineProperty(t,k,{value:v,enumerable:true,writable:true,configurable:true})
      p.studio.translations[lang] = t
    })
    const importFile = async () => {
      const file = await pickFile('.csv,.xlf,.xliff,.xml,text/csv')
      if (!file) return
      try {
        const result = /<xliff/i.test(file.text) ? fromXliff(file.text,graph) : fromCsvRows(parseCsv(file.text),graph)
        if (save(result.table)) ctx.notice('Imported '+Object.keys(result.table).length+' translations'+(result.unknown.length ? ' · '+result.unknown.length+' keys no longer exist' : '')+'.')
        renderL10n()
      } catch (error) {ctx.notice('Could not import: '+error.message)}
    }
    const search = el('input',{type:'search',placeholder:'Filter by node, speaker or text','aria-label':'Filter strings',value:query})
    search.addEventListener('change',() => {query = search.value; renderL10n()})
    const missing = el('input',{type:'checkbox',checked:onlyMissing})
    missing.addEventListener('change',() => {onlyMissing = missing.checked; renderL10n()})
    let rows = l10nRows(graph,tableData)
    if (onlyMissing) rows = rows.filter(r => !r.target.trim())
    if (query) {const q = query.toLocaleLowerCase('vi'); rows = rows.filter(r => (r.node+' '+(r.speaker ?? '')+' '+r.text+' '+r.target).toLocaleLowerCase('vi').includes(q))}
    l10nHost.replaceChildren(
      el('div',{class:'studio-inline'},el('span',{text:'Source: vi →'}),pick,add),
      stats(stat(lang+' translated',Math.round(progress.ratio*100)+'%',progress.done+' of '+progress.total+' strings')),
      el('div',{class:'studio-progress'},el('span',{class:'p-locked',style:'width:'+(progress.ratio*100).toFixed(1)+'%'})),
      el('div',{class:'button-row'},
        button('Export CSV',() => saveFile(name('.'+lang)+'.csv',toCsv([['key','node','field','speaker','source','target'],...l10nRows(graph,tableData).map(r => [r.key,r.node,r.field,r.speaker ?? '',r.text,r.target])]),'text/csv;charset=utf-8')),
        button('Export XLIFF 1.2',() => saveFile(name('.'+lang)+'.xlf',toXliff(graph,tableData,{target:lang}),'application/xliff+xml;charset=utf-8')),
        button('Import CSV or XLIFF…',importFile)),
      el('p',{class:'muted',text:'Translations stay in this Scriptorium project, keyed by node and option ID. The runtime graph keeps the Vietnamese source.'}),
      el('div',{class:'studio-inline'},search,el('label',{class:'studio-inline'},missing,'Only untranslated')),
      !rows.length ? empty(onlyMissing ? 'Everything is translated.' : 'No strings match.') :
      table(['Key','Source','Translation'],rows.map(r => {
        const input = el('textarea',{rows:2,value:r.target,'aria-label':'Translation of '+r.key,lang})
        input.addEventListener('change',() => save({[r.key]:input.value}))
        return [r.key,el('div',{lang:'vi'},r.speaker ? el('strong',{text:r.speaker+': '}) : null,r.text),input]
      }),{limit:150}))
  }

  // ---------- demo slicer ----------
  function renderDemo() {
    const project = ctx.project(), graph = project.graph, studio = project.studio
    const stops = studio.demoStops
    const cut = demoCut(graph,stops)
    const thanksInput = el('textarea',{rows:2,placeholder:'Optional last line, e.g. “Cảm ơn bạn đã chơi bản demo!”','aria-label':'Thank-you line',value:studio.demoThanks})
    thanksInput.addEventListener('change',() => ctx.edit(p => {p.studio.demoThanks = thanksInput.value.slice(0,2000)}) && renderDemo())
    const sliced = sliceGraph(graph,cut,{thanks:studio.demoThanks})
    const issues = validate(sliced.graph).issues.filter(i => i.severity === 'error')
    const tests = routeTests(sliced.graph)
    const sim = simulateEndings(sliced.graph,{runs:400,seed:graph.seed ?? 1})
    const saved = studio.demoCut && studio.demoCut.length === cut.length && studio.demoCut.every((id,i) => id === cut[i])
    const addStop = () => {
      const id = ctx.selected()
      if (id === undefined) {ctx.notice('Select the node where the demo should stop.'); return}
      ctx.edit(p => {p.studio.demoStops = [...new Set([...p.studio.demoStops,id])]}) && renderDemo()
    }
    demoHost.replaceChildren(
      el('p',{class:'muted',text:'The demo is everything reachable from the start without going past a stop node. Links that leave the demo go to a generated ending.'}),
      el('div',{class:'studio-chips'},...stops.map(id => el('span',{class:'studio-chip removable'},'⏹ '+id,
        button('×',() => ctx.edit(p => {p.studio.demoStops = p.studio.demoStops.filter(s => s !== id)}) && renderDemo(),{'aria-label':'Remove stop '+id}))),
        stops.length ? null : chip('No stops: the demo would be the whole story','warn')),
      el('div',{class:'button-row'},button('Stop the demo at the selected node',addStop),button('Go to start',() => ctx.locate(graph.entry))),
      thanksInput,
      stats(stat('nodes in the demo',cut.length,Math.round(cut.length/Math.max(1,Object.keys(graph.nodes).length)*100)+'% of the story'),
        stat('average playthrough',Math.round(sim.averageMinutes)+' min','400 seeded runs'),stat('demo endings',sim.endings.filter(e => e.reachable).length),
        stat('links cut',sliced.redirected),stat('errors',issues.length)),
      el('p',{},tests.ok && !issues.length ? chip('The demo is a valid, closed graph','good') : chip('The demo has problems','bad'),
        ...tests.results.filter(t => !t.ok).map(t => chip(t.label+': '+t.detail,'bad'))),
      el('div',{class:'button-row'},
        button(saved ? 'Demo cut saved' : 'Save as the demo cut',() => ctx.edit(p => {p.studio.demoCut = cut}) && (ctx.notice('Saved the demo cut ('+cut.length+' nodes). Coverage can now focus on it.'),renderDemo()),{class:'primary',disabled:saved}),
        button('Download demo runtime graph',() => saveFile(name('.demo.graph')+'.json',JSON.stringify(sliced.graph,null,2)+'\n','application/json;charset=utf-8'),{disabled:!tests.ok || issues.length > 0}),
        studio.demoCut ? button('Clear demo cut',() => ctx.edit(p => {p.studio.demoCut = null}) && renderDemo()) : null))
  }

  pane.replaceChildren(page('Production','Turn the story into a production plan: art and music, voice recording, translation and the Kickstarter demo.',
    contents([['assets','Asset board'],['voice','Voice scripts'],['l10n','Localisation'],['demo','Kickstarter demo']]),
    panel('assets','Asset board','Every background, actor, music, voice and video ID the story uses. Status is a record only: no files are created.',assetHost),
    panel('voice','Voice scripts','One sheet per actor in story order, with the line before for context and directions from editorial notes.',voiceHost),
    panel('l10n','Localisation','Translate dialogue and option labels with stable keys. Export for a translator, import their file back.',l10nHost),
    panel('demo','Kickstarter demo slicer','Cut a closed, valid demo out of the story and export it as its own runtime file.',demoHost)))
  renderAssets(); renderVoice(); renderL10n(); renderDemo()
}
