// Section 2 · Story structure page: route explorer, ending heatmap, pacing, scenes and lint.
import {el,button,page,panel,contents,stats,stat,chip,empty,table,later} from './kit.mjs'
import {followRoute,endingsReachable,simulateEndings,pacing,suggestScenes,sceneReport,lint,lintRules,stepsToEnd} from './story.mjs'

const SVG = 'http://www.w3.org/2000/svg'
const svg = (tag,attrs = {},...children) => {
  const node = document.createElementNS(SVG,tag)
  for (const [k,v] of Object.entries(attrs)) if (v != null) node.setAttribute(k,v)
  node.append(...children.filter(Boolean))
  return node
}
const minutes = seconds => seconds >= 60 ? (seconds/60).toFixed(seconds >= 600 ? 0 : 1)+' min' : Math.round(seconds)+' s'

export function mountStoryTools(pane,ctx) {
  const picks = new Map()
  let start = ctx.project().graph.entry, simulation = null
  const routeHost = el('div'), endingHost = el('div'), paceHost = el('div'), sceneHost = el('div'), lintHost = el('div')

  // ---------- route explorer ----------
  function renderRoute() {
    const graph = ctx.project().graph
    if (!Object.hasOwn(graph.nodes,start)) start = graph.entry
    const route = followRoute(graph,start,picks)
    const last = route.steps.at(-1)
    const pace = pacing(graph,route.steps)
    const choicePoints = route.steps.filter(step => graph.nodes[step.id]?.kind === 'choice')
    const startSelect = el('input',{value:start,'aria-label':'Route start node',list:'studio-node-ids',class:'studio-node-input'})
    startSelect.addEventListener('change',() => {if (Object.hasOwn(graph.nodes,startSelect.value)) {start = startSelect.value; renderAll()}})
    const ending = last && graph.nodes[last.id]?.kind === 'end'
    const outcome = ending ? chip('◇ '+last.id,'good') : chip(route.stop === 'loop' ? '↺ loops at '+last.id : route.stop === 'missing' ? 'broken link → '+last.id : 'stopped','bad')
    const open = endingsReachable(graph,start)
    routeHost.replaceChildren(
      el('div',{class:'studio-inline'},el('span',{text:'Start at'}),startSelect,
        button('Entry',() => {start = graph.entry; picks.clear(); renderAll()}),
        button('Selected node',() => {if (ctx.selected() !== undefined) {start = ctx.selected(); renderAll()}},{disabled:ctx.selected() === undefined})),
      stats(stat('nodes on this route',route.steps.length),stat('lines',pace.lines),stat('reading time',minutes(pace.seconds),'game model: 160 wpm or 40 chars/s'),
        stat('choices',choicePoints.length),stat('endings reachable from start',open.length)),
      el('p',{},'Outcome: ',outcome),
      !choicePoints.length ? empty('No choices on this route.') :
        el('ol',{class:'studio-route'},...choicePoints.map(step => {
          const node = graph.nodes[step.id]
          const select = el('select',{'aria-label':'Option at '+step.id},...node.options.map((option,i) => el('option',{value:i,text:(option.label || option.id)+' → '+option.next})))
          select.value = String(Math.min(picks.get(step.id) ?? 0,node.options.length-1))
          select.addEventListener('change',() => {picks.set(step.id,Number(select.value)); renderAll()})
          return el('li',{},button(step.id,() => ctx.locate(step.id)),select)
        })),
      el('div',{class:'button-row'},
        button('Playtest this route',() => ctx.playTrail(start,route.steps),{class:'primary'}),
        button('Read in Manuscript',() => ctx.openManuscript(start,picks)),
        button('Reset choices',() => {picks.clear(); renderAll()})))
    renderPacing(graph,route,pace)
  }

  // ---------- pacing ----------
  function renderPacing(graph,route,pace) {
    if (!pace.points.length) {paceHost.replaceChildren(empty('Nothing to chart on this route.')); return}
    const W = 1000, H = 150, total = Math.max(1,pace.seconds), maxLine = Math.max(...pace.points.map(p => p.seconds),1)
    const x = t => 8+(t/total)*(W-16)
    const chart = svg('svg',{viewBox:'0 0 '+W+' '+H,class:'studio-pace',role:'img','aria-label':'Pacing chart: '+minutes(pace.seconds)+', '+pace.choices+' choices'})
    const long = pace.longestWithoutChoice
    if (long.seconds > 0) {
      const a = pace.points.find(p => p.id === long.from), b = pace.points.find(p => p.id === long.to)
      if (a && b) var stretch = svg('rect',{x:x(a.start),y:4,width:Math.max(3,x(b.start+b.seconds)-x(a.start)),height:H-28,class:'pace-stretch'},
        svg('title',{},'Longest stretch without a choice: '+minutes(long.seconds)))
    }
    // Long routes: lines are bucketed into ~400 columns (average reading time, most frequent speaker).
    const lines = pace.points.filter(p => !p.choice && !p.end)
    const buckets = lines.length > 600 ? 400 : 0
    if (buckets) {
      const width = total/buckets, cols = Array.from({length:buckets},() => ({seconds:0,count:0,speakers:new Map(),first:null}))
      for (const p of lines) {
        const c = cols[Math.min(buckets-1,Math.floor(p.start/width))]
        c.seconds += p.seconds; c.count++; c.first ??= p.id
        c.speakers.set(p.speaker,(c.speakers.get(p.speaker) ?? 0)+1)
      }
      const avgMax = Math.max(...cols.map(c => c.count ? c.seconds/c.count : 0),1)
      cols.forEach((c,i) => {
        if (!c.count) return
        const h = Math.max(2,(c.seconds/c.count/avgMax)*(H-40)), speaker = [...c.speakers].sort((a,b) => b[1]-a[1])[0][0]
        const bar = svg('rect',{x:x(i*width),y:H-24-h,width:Math.max(1,x((i+1)*width)-x(i*width)-.4),height:h,fill:ctx.speakerColor(speaker),class:'pace-line'},
          svg('title',{},c.count+' lines from '+c.first+' · average '+(c.seconds/c.count).toFixed(1)+' s'))
        bar.addEventListener('click',() => ctx.locate(c.first,'text'))
        chart.append(bar)
      })
    }
    for (const p of pace.points) {
      if (buckets && !p.choice && !p.end) {
        if (p.background) chart.append(svg('rect',{x:x(p.start)-1,y:H-18,width:2,height:8,class:'pace-bg'}))
        continue
      }
      if (p.choice) chart.append(svg('line',{x1:x(p.start),x2:x(p.start),y1:4,y2:H-24,class:'pace-choice'},svg('title',{},p.id+' · choice with '+p.options+' options')))
      else if (p.end) chart.append(svg('circle',{cx:x(p.start),cy:H-30,r:5,class:'pace-end'}))
      else {
        const h = Math.max(2,(p.seconds/maxLine)*(H-40))
        const bar = svg('rect',{x:x(p.start),y:H-24-h,width:Math.max(1,x(p.start+p.seconds)-x(p.start)-.5),height:h,fill:ctx.speakerColor(p.speaker),class:'pace-line'},
          svg('title',{},p.id+' · '+(p.speaker ?? '')+' · '+p.seconds.toFixed(1)+' s'))
        bar.addEventListener('click',() => ctx.locate(p.id,'text'))
        chart.append(bar)
      }
      if (p.background) chart.append(svg('rect',{x:x(p.start)-1,y:H-18,width:3,height:8,class:'pace-bg'},svg('title',{},'Background → '+p.background)))
      if (p.bgm) chart.append(svg('rect',{x:x(p.start)-1,y:H-9,width:3,height:8,class:'pace-bgm'},svg('title',{},'Music → '+p.bgm)))
    }
    if (stretch) chart.append(stretch)
    const step = [1,2,5,10,15,30,60,120,240].find(n => total/60/n <= 12) ?? 480
    for (let m = 0; m <= total/60; m += step) chart.append(svg('text',{x:x(m*60),y:H-1,class:'pace-axis','text-anchor':m ? 'middle' : 'start'},m+' min'))
    paceHost.replaceChildren(chart,
      el('p',{class:'muted'},'Bars are lines (height = reading time, colour = speaker). Vertical marks are choices; ticks below are background and music changes. ',
        long.seconds > 0 ? el('strong',{text:'Longest stretch without a choice: '+minutes(long.seconds)+' ('+long.from+' → '+long.to+').'}) : null),
      long.seconds > 0 ? el('div',{class:'button-row'},button('Go to the start of the stretch',() => ctx.locate(long.from))) : null)
  }

  // ---------- endings ----------
  function renderEndings() {
    const runs = el('input',{type:'number',min:100,max:100000,step:100,value:1000,'aria-label':'Simulated playthroughs'})
    const seed = el('input',{type:'number',min:0,max:4294967295,value:ctx.project().graph.seed ?? 1,'aria-label':'Simulation seed'})
    const run = async () => {
      const host = el('div'); endingHost.replaceChildren(controls,host)
      simulation = await later(host,'Playing '+runs.value+' routes…',() => simulateEndings(ctx.project().graph,{runs:Math.min(100000,Math.max(100,Number(runs.value) || 1000)),seed:Number(seed.value) || 0}))
      renderEndings()
    }
    const controls = el('div',{class:'studio-inline'},el('span',{text:'Playthroughs'}),runs,el('span',{text:'Seed'}),seed,button('Simulate',run,{class:'primary'}))
    if (!simulation) {endingHost.replaceChildren(controls,empty('Plays random routes (a uniform pick at every choice) with a fixed seed, so a result can be reproduced.')); return}
    const s = simulation, max = Math.max(...s.endings.map(e => e.share),.0001)
    const never = s.endings.filter(e => e.reachable && !e.count)
    endingHost.replaceChildren(controls,
      stats(stat('playthroughs',s.runs),stat('finished',s.finished),stat('average length',minutes(s.averageMinutes*60),Math.round(s.averageLines)+' lines'),
        stat('unreachable endings',s.unreachable.length),stat('never hit',never.length,'reachable but rare')),
      el('div',{class:'studio-bars'},...s.endings.slice(0,120).map(e => el('button',{type:'button',class:'studio-bar'+(e.reachable ? '' : ' unreachable'),onclick:() => ctx.locate(e.id),
        title:e.id+' · '+e.count+' of '+s.runs},
        el('span',{class:'studio-bar-label',text:e.id}),el('span',{class:'studio-bar-track'},el('span',{class:'studio-bar-fill',style:'width:'+(e.share/max*100).toFixed(1)+'%'})),
        el('span',{class:'studio-bar-value',text:e.reachable ? (e.share*100).toFixed(e.share < .01 ? 2 : 1)+'%' : 'unreachable'})))),
      s.stuck.length ? el('p',{class:'problem',text:s.stuck.reduce((a,b) => a+b.count,0)+' playthroughs got stuck (loop or broken link) at: '+s.stuck.slice(0,8).map(x => x.id).join(', ')}) : null)
  }

  // ---------- scenes ----------
  function renderScenes() {
    const project = ctx.project(), scenes = project.studio.scenes
    const report = sceneReport(project.graph,scenes,ctx.issues())
    const totals = {draft:0,revised:0,locked:0}
    for (const row of report.rows) totals[row.status] += row.words
    const all = Math.max(1,totals.draft+totals.revised+totals.locked)
    const progress = el('div',{class:'studio-progress',role:'img','aria-label':'Words by status'},
      ...['locked','revised','draft'].map(status => el('span',{class:'p-'+status,style:'width:'+(totals[status]/all*100)+'%',title:status+' · '+totals[status]+' words'})))
    const setStatus = (id,status) => ctx.edit(p => {const s = p.studio.scenes.find(x => x.id === id); if (s) s.status = status}) && renderScenes()
    const rename = (id,name) => ctx.edit(p => {const s = p.studio.scenes.find(x => x.id === id); if (s && name.trim()) s.name = name.trim()})
    const fromSelection = () => {
      const ids = [...ctx.selection()]
      if (!ids.length) {ctx.notice('Select nodes in the graph or outline first.'); return}
      ctx.edit(p => {
        for (const s of p.studio.scenes) s.nodes = s.nodes.filter(id => !ids.includes(id))
        p.studio.scenes.push({id:'scene-'+crypto.randomUUID().slice(0,8),name:'New scene',status:'draft',nodes:ids})
      }) && renderScenes()
    }
    const suggest = () => ctx.confirm('Suggest scenes from IDs','Groups every node by its ID prefix (c12.q, c12.b0.3 → c12). Replaces the current '+scenes.length+' scenes.','Create scenes',
      () => ctx.edit(p => {p.studio.scenes = suggestScenes(p.graph)}) && renderScenes())
    sceneHost.replaceChildren(
      el('div',{class:'button-row'},button('Suggest from IDs',suggest),button('New scene from selection',fromSelection)),
      scenes.length ? el('div',{},progress,el('p',{class:'muted',text:'Locked '+Math.round(totals.locked/all*100)+'% · revised '+Math.round(totals.revised/all*100)+'% · draft '+Math.round(totals.draft/all*100)+'% of words · '+report.unassigned+' nodes in no scene'})) : null,
      !scenes.length ? empty('No scenes yet. Suggest them from node IDs, or select nodes and create one.') :
      table(['Scene','Status','Nodes','Words','Reading','Choices','Errors',''],report.rows.map(row => {
        const status = el('select',{'aria-label':'Status of '+row.name},...['draft','revised','locked'].map(v => el('option',{value:v,text:v})))
        status.value = row.status
        status.addEventListener('change',() => setStatus(row.id,status.value))
        const name = el('input',{value:row.name,'aria-label':'Scene name',class:'studio-cell-input'})
        name.addEventListener('change',() => rename(row.id,name.value))
        return [name,status,row.present+(row.missing ? ' ('+row.missing+' deleted)' : ''),row.words.toLocaleString('vi'),minutes(row.minutes*60),row.choices,
          row.errors ? chip(String(row.errors),'bad') : '0',
          [button('Go',() => row.nodes[0] && ctx.locate(row.nodes.find(id => Object.hasOwn(project.graph.nodes,id)) ?? row.nodes[0])),
            button('Delete',() => ctx.edit(p => {p.studio.scenes = p.studio.scenes.filter(s => s.id !== row.id)}) && renderScenes())]]
      }),{limit:400}),
      scenes.length > 1 ? sceneMap(report) : null)
  }
  function sceneMap(report) {
    const rows = report.rows.slice(0,60), ids = new Set(rows.map(r => r.id))
    const edges = report.edges.filter(e => ids.has(e.from) && ids.has(e.to))
    // Columns by BFS depth from the scene holding the entry node.
    const entry = rows.find(r => r.nodes.includes(ctx.project().graph.entry))?.id ?? rows[0].id
    const depth = new Map([[entry,0]]), queue = [entry]
    for (const id of queue) for (const e of edges) if (e.from === id && !depth.has(e.to)) {depth.set(e.to,depth.get(id)+1); queue.push(e.to)}
    for (const r of rows) if (!depth.has(r.id)) depth.set(r.id,Math.max(0,...depth.values())+1)
    const columns = new Map()
    for (const r of rows) {const d = depth.get(r.id); if (!columns.has(d)) columns.set(d,[]); columns.get(d).push(r)}
    const pos = new Map(), BW = 150, BH = 44, GX = 60, GY = 16
    for (const [d,list] of columns) list.forEach((r,i) => pos.set(r.id,{x:10+d*(BW+GX),y:10+i*(BH+GY)}))
    const W = Math.max(...[...pos.values()].map(p => p.x))+BW+20, H = Math.max(...[...pos.values()].map(p => p.y))+BH+20
    const map = svg('svg',{viewBox:'0 0 '+W+' '+H,class:'studio-scene-map',width:Math.min(W,1100),role:'img','aria-label':'Scene map'})
    for (const e of edges) {
      const a = pos.get(e.from), b = pos.get(e.to)
      map.append(svg('path',{d:'M'+(a.x+BW)+' '+(a.y+BH/2)+' C'+(a.x+BW+GX/2)+' '+(a.y+BH/2)+' '+(b.x-GX/2)+' '+(b.y+BH/2)+' '+b.x+' '+(b.y+BH/2),class:'scene-edge','stroke-width':Math.min(6,1+Math.log2(e.count))},
        svg('title',{},e.from+' → '+e.to+' · '+e.count+' links')))
    }
    for (const r of rows) {
      const p = pos.get(r.id)
      const g = svg('g',{class:'scene-box s-'+r.status,transform:'translate('+p.x+' '+p.y+')',tabindex:0},
        svg('rect',{width:BW,height:BH,rx:10}),svg('text',{x:10,y:18,class:'scene-name'},r.name.slice(0,18)),
        svg('text',{x:10,y:34,class:'scene-meta'},r.present+' nodes · '+Math.round(r.minutes)+' min'+(r.errors ? ' · '+r.errors+' err' : '')))
      g.addEventListener('click',() => r.nodes[0] && ctx.locate(r.nodes[0]))
      map.append(g)
    }
    return el('div',{class:'studio-scene-wrap'},el('h3',{text:'Scene map'}),map)
  }

  // ---------- lint ----------
  function renderLint() {
    const settings = ctx.project().studio.lint
    const toggles = el('div',{class:'studio-chips'},...lintRules.map(rule => {
      const input = el('input',{type:'checkbox',checked:!settings.disabled.includes(rule.id)})
      input.addEventListener('change',() => ctx.edit(p => {
        p.studio.lint.disabled = input.checked ? p.studio.lint.disabled.filter(id => id !== rule.id) : [...p.studio.lint.disabled,rule.id]
      }) && renderLint())
      return el('label',{class:'studio-chip toggle'},input,rule.label)
    }))
    const max = el('input',{type:'number',min:40,max:2000,value:settings.maxChars,'aria-label':'Line length limit'})
    max.addEventListener('change',() => ctx.edit(p => {p.studio.lint.maxChars = Math.min(2000,Math.max(40,Math.round(Number(max.value) || 220)))}) && renderLint())
    const found = lint(ctx.project().graph,settings)
    const counts = new Map()
    for (const f of found) counts.set(f.rule,(counts.get(f.rule) ?? 0)+1)
    lintHost.replaceChildren(toggles,el('div',{class:'studio-inline'},el('span',{text:'Line length limit (characters)'}),max),
      el('div',{class:'studio-chips'},...[...counts].map(([rule,n]) => chip(lintRules.find(r => r.id === rule).label+' · '+n,n ? 'warn' : ''))),
      !found.length ? empty('No findings. 🎉') : table(['Rule','Node','Finding',''],found.map(f => [lintRules.find(r => r.id === f.rule).label,f.node,f.message,
        button('Go',() => ctx.locate(f.node,f.field))]),{limit:300}))
  }

  function renderAll() {renderRoute()}
  const ids = el('datalist',{id:'studio-node-ids'},...Object.keys(ctx.project().graph.nodes).slice(0,5000).map(id => el('option',{value:id})))
  const dead = (() => {const d = stepsToEnd(ctx.project().graph); return Object.keys(ctx.project().graph.nodes).filter(id => !d.has(id)).length})()
  pane.replaceChildren(page('Story structure','Understand the shape of the story: where routes go, how long they take and how they end.',
    contents([['route','Route explorer'],['pacing','Pacing'],['endings','Endings'],['scenes','Scenes'],['lint','Lint']]),ids,
    panel('route','Route explorer','Pick an option at each choice and see the exact path, its reading time and the endings still open.',routeHost),
    panel('pacing','Pacing','The route above as a timeline. The shaded band is the longest stretch without a choice.',paceHost),
    panel('endings','Ending heatmap',dead ? dead+' nodes cannot reach any ending.' : 'Every node can reach an ending.',endingHost),
    panel('scenes','Scenes and chapters','Group nodes into named scenes and track drafting progress. Scenes are Scriptorium-only data.',sceneHost),
    panel('lint','Lint rules','Structural checks on top of the validator. Turn off the ones that do not fit your story.',lintHost)))
  renderRoute(); renderEndings(); renderScenes(); renderLint()
}
