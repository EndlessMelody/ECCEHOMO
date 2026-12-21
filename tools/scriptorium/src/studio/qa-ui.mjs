// Section 3 · Playtest & QA page: traces, coverage, text fit and route tests.
import {el,button,page,panel,contents,stats,stat,chip,empty,table,later,saveFile} from './kit.mjs'
import {coverage,routeTests,fitProfiles,boxMetrics,fitReport,gameFont,bugReport,wrapCount} from './qa.mjs'

const when = iso => {try {return new Date(iso).toLocaleString()} catch {return iso}}

export function mountQa(pane,ctx) {
  const traceHost = el('div'), coverHost = el('div'), fitHost = el('div'), testHost = el('div')
  let hash = null, useCut = Boolean(ctx.project().studio.demoCut)

  async function renderTraces() {
    hash ??= await ctx.graphHash()
    const traces = [...ctx.project().studio.traces].reverse()
    const browser = navigator.userAgent
    traceHost.replaceChildren(
      el('div',{class:'button-row'},button('Start a playtest',() => ctx.open('preview'),{class:'primary'}),
        el('span',{class:'muted',text:'In Playtest, use “Record trace” to save the exact route. Current graphHash: '+hash.slice(0,16)+'…'})),
      !traces.length ? empty('No traces yet.') : table(['Trace','Steps','Recorded','Graph',''],traces.map(trace => [
        el('div',{},el('strong',{text:trace.name}),trace.note ? el('div',{class:'muted',text:trace.note}) : null),
        trace.steps.length+' → '+trace.steps.at(-1).id,when(trace.at),
        trace.graphHash === hash ? chip('same graph','good') : chip('graph changed','warn'),
        [button('Replay',() => ctx.replay(trace)),
          button('Copy bug report',async () => {
            const text = bugReport(trace,{seed:ctx.project().graph.seed,browser})
            try {await navigator.clipboard.writeText(text); ctx.notice('Bug report copied.')} catch {saveFile('bug-'+trace.id.slice(0,8)+'.md',text,'text/markdown;charset=utf-8')}
          }),
          button('Delete',() => ctx.edit(p => {p.studio.traces = p.studio.traces.filter(t => t.id !== trace.id)}) && renderTraces())]])))
  }

  function renderCoverage() {
    const project = ctx.project(), cut = project.studio.demoCut
    const c = coverage(project.graph,{traces:project.studio.traces,checkpoints:project.checkpoints,cut:useCut && cut ? cut : null})
    const scope = el('label',{class:'studio-inline'},el('input',{type:'checkbox',checked:useCut && Boolean(cut),disabled:!cut,
      onchange:event => {useCut = event.target.checked; renderCoverage()}}),cut ? 'Only the Kickstarter demo cut ('+cut.length+' nodes)' : 'Mark a demo cut in Production to measure just the demo')
    const bar = el('div',{class:'studio-progress',role:'img','aria-label':Math.round(c.ratio*100)+'% covered'},el('span',{class:'p-locked',style:'width:'+(c.ratio*100).toFixed(1)+'%'}))
    coverHost.replaceChildren(scope,
      stats(stat('nodes seen',(c.ratio < .1 ? (c.ratio*100).toFixed(1) : Math.round(c.ratio*100))+'%',c.visited+' of '+c.total),stat('options taken',c.optionsTaken+' / '+c.options),stat('ways into unseen parts',c.entryPoints.length)),bar,
      el('p',{class:'muted',text:'Counts every recorded trace and playtest checkpoint.'}),
      c.entryPoints.length ? el('h3',{text:'Play from here to see something new'}) : null,
      c.entryPoints.length ? table(['Unseen node','',''],c.entryPoints.map(id => [id,button('Play from here',() => ctx.play(id)),button('Go',() => ctx.locate(id))]),{limit:100}) : null,
      c.untakenOptions.length ? el('details',{},el('summary',{text:c.untakenOptions.length+' options nobody has picked yet'}),
        table(['Choice','Option','Leads to',''],c.untakenOptions.map(o => [o.choice,o.label || o.option,o.next,button('Go',() => ctx.locate(o.choice))]),{limit:200})) : null)
  }

  // Text fit: measures with a canvas in the game's font, then previews a line in a scaled game textbox.
  const canvas = document.createElement('canvas').getContext('2d')
  let profile = fitProfiles[0], scale = 1, report = null
  const measurer = size => {
    canvas.font = size+'px '+gameFont
    const cache = new Map()
    return text => {let w = cache.get(text); if (w === undefined) {w = canvas.measureText(text).width; cache.set(text,w)} return w}
  }
  function preview(text,speaker) {
    const box = boxMetrics(profile,scale)
    const fit = Math.min(1,760/box.width)
    const lines = wrapCount(text,box.width,measurer(box.fontSize))
    return el('div',{class:'fit-preview-wrap'},el('p',{class:'muted',text:profile.label+' · '+Math.round(box.fontSize)+' px · box '+Math.round(box.width)+' px · '+lines+' lines'+(fit < 1 ? ' · shown at '+Math.round(fit*100)+'%' : '')}),
      el('div',{class:'fit-preview',style:'width:'+box.width*fit+'px'},
        speaker ? el('div',{class:'fit-name',style:'font-size:'+box.fontSize*fit*.8+'px',text:speaker}) : null,
        el('p',{class:'fit-line',lang:'vi',style:'width:'+box.width+'px;font-size:'+box.fontSize+'px;transform:scale('+fit+');font-family:'+gameFont+
          ';margin-bottom:'+(-(1-fit)*lines*box.fontSize*box.lineHeight)+'px',text})))
  }
  function renderFit() {
    const maxLines = ctx.project().studio.fit.maxLines
    const pick = el('select',{'aria-label':'Screen'},...fitProfiles.map(p => el('option',{value:p.id,text:p.label})))
    pick.value = profile.id
    pick.addEventListener('change',() => {profile = fitProfiles.find(p => p.id === pick.value); report = null; renderFit()})
    const size = el('select',{'aria-label':'Player text size'},...[[1,'Text size 100%'],[1.15,'115%'],[1.3,'130%']].map(([v,t]) => el('option',{value:v,text:t})))
    size.value = String(scale)
    size.addEventListener('change',() => {scale = Number(size.value); report = null; renderFit()})
    const limit = el('input',{type:'number',min:1,max:8,value:maxLines,'aria-label':'Maximum lines'})
    limit.addEventListener('change',() => ctx.edit(p => {p.studio.fit.maxLines = Math.min(8,Math.max(1,Math.round(Number(limit.value) || 3)))}) && (report = null,renderFit()))
    const results = el('div'), sample = el('div')
    const run = async () => {
      await document.fonts?.ready
      report = await later(results,'Measuring every line…',() => {const box = boxMetrics(profile,scale); return fitReport(ctx.project().graph,profile,measurer(box.fontSize),{scale,maxLines})})
      renderFit()
    }
    fitHost.replaceChildren(el('div',{class:'studio-inline'},pick,size,el('span',{text:'Max lines'}),limit,button('Check every line',run,{class:'primary'})),
      el('p',{class:'muted',text:'Uses the game’s dialogue box: Palatino at clamp(17px, 1.875vw, 38px), line height 1.62, width min(76rem, screen − safe margins). Fonts missing on this computer are replaced, so check on the target device before shipping.'}),
      results,sample)
    if (report) results.replaceChildren(stats(stat('lines over '+maxLines,report.rows.length),stat('font size',Math.round(report.box.fontSize)+' px'),stat('box width',Math.round(report.box.width)+' px')),
      !report.rows.length ? empty('Every line fits.') : table(['Node','Lines','Dialogue',''],report.rows.map(row => [row.id,chip(String(row.lines),'bad'),row.text.slice(0,120)+(row.text.length > 120 ? '…' : ''),
        [button('Preview',() => sample.replaceChildren(preview(row.text,row.speaker))),button('Edit',() => ctx.locate(row.id,'text'))]]),{limit:300}))
    const id = ctx.selected(), node = id !== undefined ? ctx.project().graph.nodes[id] : null
    if (!sample.childNodes.length && node?.kind === 'line') sample.replaceChildren(preview(node.text ?? '',node.speaker))
  }

  function renderTests() {
    const max = el('input',{type:'number',min:10,max:100000,value:5000,'aria-label':'Step budget'})
    const out = el('div')
    const run = () => {
      const r = routeTests(ctx.project().graph,{maxSteps:Number(max.value) || 5000})
      out.replaceChildren(el('p',{},r.ok ? chip('All route tests pass','good') : chip('Some route tests fail','bad')),
        el('ul',{class:'studio-checks'},...r.results.map(t => el('li',{class:t.ok ? 'ok' : 'fail'},el('strong',{text:(t.ok ? '✓ ' : '✗ ')+t.label}),el('span',{class:'muted',text:' · '+t.detail}),
          ...(t.ok ? [] : t.nodes.slice(0,8).map(id => button(id,() => ctx.locate(id))))))))
    }
    testHost.replaceChildren(el('div',{class:'studio-inline'},el('span',{text:'Step budget'}),max,button('Run route tests',run,{class:'primary'})),
      el('p',{class:'muted'},'The same checks run in CI with ',el('code',{text:'npm run test:routes -- path/to/graph.json'}),' (exit code 1 on failure).'),out)
    run()
  }

  pane.replaceChildren(page('Playtest & QA','Know the demo has been played end to end, every line fits the screen, and every route can finish.',
    contents([['traces','Recorded traces'],['coverage','Coverage'],['fit','Text fit'],['tests','Route tests']]),
    panel('traces','Recorded traces','Exact routes with the graph hash. Replay them, or turn them into a bug report with seed, graphHash, seq and input.',traceHost),
    panel('coverage','Coverage','How much of the story playtesters have actually seen.',coverHost),
    panel('fit','Text fit','Finds lines that overflow the game’s dialogue box on each screen size.',fitHost),
    panel('tests','Route tests','Structural checks that should always pass before a build.',testHost)))
  renderTraces(); renderCoverage(); renderFit(); renderTests()
}
