import {button,el} from '../ui.mjs'
import {has} from '../domain/project.mjs'

export const factKinds = ['Inventory','Knowledge']
export const factActions = ['Set present','Set absent','Require present','Require absent']

export function simulateFacts(trail,rules) {
  const values = new Map(), checks = []
  const byNode = new Map()
  for (const rule of rules) {
    if (!rule.subject.trim() || !rule.fact.trim()) continue
    if (!byNode.has(rule.node)) byNode.set(rule.node,[])
    byNode.get(rule.node).push(rule)
  }
  for (const {id} of trail) for (const rule of byNode.get(id) ?? []) {
    const key = JSON.stringify([rule.kind,rule.subject,rule.fact])
    const value = rule.action==='Set present' || rule.action==='Require present'
    if (rule.action.startsWith('Set ')) values.set(key,value)
    else {
      const actual = values.get(key)
      if (checks.length===32) checks.shift()
      checks.push({node:id,key,state:actual === undefined ? 'Unknown' : actual === value ? 'Satisfied' : 'Contradiction'})
    }
  }
  return {values,checks}
}

export function renderFacts(project,edit,selected) {
  const rules=project.facts??[]
  const section=el('section',{class:'editorial-record'},
    el('div',{class:'view-heading'},el('h3',{text:'Conditions and state'}),
      button('Add rule',()=>edit(p=>{
        p.facts??=[]
        if(p.facts.length<200)p.facts.push({id:crypto.randomUUID(),node:selected??'',subject:'',fact:'',kind:factKinds[0],action:factActions[0]})
      }),{disabled:rules.length>=200})),
    el('p',{text:'Declare an inventory or knowledge change on entering a node. Requirements flag contradictions during simulation and never block runtime choices.'}))
  for (const [index,rule] of rules.entries()) {
    const field=(label,key,options)=>{
      const control=options?el('select',{},...options.map(option=>el('option',{value:option,text:option||'Unlinked'}))):el('input',{maxlength:120})
      control.value=rule[key]
      control.addEventListener('change',()=>edit(p=>{p.facts[index][key]=control.value}))
      return el('label',{},el('span',{text:label}),control)
    }
    const missing=rule.node && !has(project.graph.nodes,rule.node)
    section.append(el('fieldset',{class:'fields'},el('legend',{text:'Rule '+(index+1)}),
      field('Node','node',['',...(missing?[rule.node]:[]),...Object.keys(project.graph.nodes)]),
      missing?el('p',{class:'warning',text:'The node was deleted.'}):null,
      field('Type','kind',factKinds),field('Action','action',factActions),field('Character','subject'),field('Item or detail','fact'),
      button('Remove rule',()=>edit(p=>p.facts.splice(index,1)))))
  }
  return section
}
