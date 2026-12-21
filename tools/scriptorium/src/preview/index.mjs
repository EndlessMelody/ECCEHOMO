import {el, button} from '../ui.mjs'
import {has, links} from '../domain/project.mjs'
import {simulateFacts} from './facts.mjs'

export function validTrail(graph, trail) {
  if (!trail?.length || trail[0].id !== graph.entry) return false
  if (!trail.every(step => has(graph.nodes, step.id))) return false
  return trail.slice(1).every((step,index) => {
    const source = graph.nodes[trail[index].id]
    return links(source).some(link => link.to === step.id && (source.kind === 'line' || link.port === step.via))
  })
}

export function mountPreview(host, {graph, start = graph.entry, trail, onLocate, onCheckpoint, onSelect, onRecord, facts = []}) {
  const nodes = graph.nodes
  const get = id => has(nodes,id) ? nodes[id] : undefined
  const seeded = validTrail(graph,trail) && trail.at(-1).id === start
  const initial = seeded ? trail.map(step => ({...step})) : [{id:start}]
  let route = initial.slice()
  let baseline, feedback = ''
  function step(next,via) {
    if (!get(next)) feedback = 'Broken link: ' + (next || 'no target') + '.'
    else if (route.length >= initial.length + 10000) feedback = 'The playtest reached its 10,000-step limit.'
    else { route.push(via === undefined ? {id:next} : {id:next,via}); feedback = '' }
    draw(true)
  }
  function describe(path,index) {
    const item = path[index]
    if (!item) return 'This step has not been reached'
    const origin = get(path[index-1]?.id)
    const label = origin?.kind === 'choice' && origin.options.find(option => option.id === item.via)?.label
    return label ? label + ' → ' + item.id : item.id
  }
  function compare(id) {
    let diff = 0
    while (diff < Math.min(baseline.length,route.length) && baseline[diff].id === route[diff].id && baseline[diff].via === route[diff].via) diff++
    return el('section',{class:'comparison'},
      el('h3',{text: id === baseline.at(-1).id ? 'Compare at ' + id : 'Compare runs'}),
      el('div',{class:'compare-columns'}, ...[['Run A',baseline],['Run B',route]].map(([label,path]) =>
        el('section',{},el('h4',{text:label}), el('p',{text:diff === baseline.length && diff === route.length ? 'Same path' : 'Differs from step ' + diff + ' · ' + describe(path,diff)}),
          el('small',{text:path.slice(-12).map(item => item.id).join(' → ')})))))
  }
  function draw(focus = false) {
    const id = route.at(-1).id
    const node = get(id)
    const heading = el('h2',{text:'Playtest · ' + id,tabindex:'-1'})
    const panel = el('article',{class:'player'},heading)
    if (!seeded && start !== graph.entry) panel.append(el('p',{class:'warning',text:'Starting mid-scene. Earlier history is unknown.'}))
    if (!node) panel.append(el('p',{text:'Node not found.'}))
    if (node?.kind === 'line') panel.append(el('h3',{class:'player-speaker',text:node.speaker}),
      el('p',{class:'player-line',text:node.text}),button('Continue',() => step(node.next),{class:'primary'}))
    if (node?.kind === 'choice') panel.append(el('h3',{text:'Choose a route'}),
      el('div',{class:'preview-choices'},...node.options.map(option => button(option.label || option.id || 'Empty option',() => step(option.next,option.id)))))
    if (node?.kind === 'end') panel.append(el('p',{class:'player-line',text:'◇  Ending reached.'}))
    if (feedback) panel.append(el('p',{role:'alert',class:'warning',text:feedback}))
    panel.append(el('div',{class:'player-actions'},
      button('Step back',() => {route.pop();feedback = '';draw(true)},{disabled:route.length <= 1}),
      button('Restart',() => {route = initial.slice();feedback = '';draw(true)}),
      button('Keep as Run A',() => {baseline = route.slice();draw(true)}),
      button('Save playtest checkpoint',() => onCheckpoint?.(route),{disabled:!validTrail(graph,route)}),
      onRecord ? button('Record trace',() => onRecord(route),{disabled:!validTrail(graph,route),title:'Save this exact route with the graph hash for replay and bug reports'}) : null,
      button('Show node in graph',() => onLocate?.(id),{disabled:!node})))
    const history = route.flatMap((item,index) => item.via === undefined ? [] : [describe(route,index)])
    if (history.length) panel.append(el('ol',{'aria-label':'Choices made'},...history.slice(-30).map(text => el('li',{text}))))
    if (facts.length) {
      const {values,checks}=simulateFacts(route,facts)
      const describeFact=key=>JSON.parse(key).join(' · ')
      const list=el('details',{class:'subsection',open:checks.some(check=>check.state==='Contradiction')},
        el('summary',{text:'Inventory and knowledge simulation'}),
        el('p',{text:'Editorial rules apply only inside Scriptorium.'}))
      for(const [key,value] of values) list.append(el('p',{text:describeFact(key)+' · '+(value?'Yes':'No')}))
      for(const check of checks) list.append(el('p',{class:check.state==='Contradiction'?'warning':'',text:check.node+' · '+describeFact(check.key)+' · '+check.state}))
      panel.append(list)
    }
    if (baseline) panel.append(compare(id))
    host.replaceChildren(panel)
    if (focus) {onSelect?.(id);heading.focus()}
  }
  draw()
}
