// Usage: node score-routing.mjs observed.json [routing-cases.json]
// observed.json maps each case ID to a list of skill names, e.g. {"T01":["eh-story"]}.
import {readFileSync} from 'node:fs'
const read = path => JSON.parse(readFileSync(path,'utf8'))
const cases = read(process.argv[3] || new URL('./routing-cases.json',import.meta.url))
const observations = read(process.argv[2])
if (!observations || Array.isArray(observations) || typeof observations !== 'object') throw Error('Expected a JSON object')
const ids = new Set(cases.map(c=>c.id))
if (!cases.length || ids.size !== cases.length || Object.keys(observations).some(id=>!ids.has(id))) throw Error('Empty, unknown or duplicate case IDs')
const totals={cases:cases.length,unobserved:0,requiredHits:0,requiredMisses:0,forbiddenHits:0,unjudgedExtras:0}
const records=cases.map(({id,require:must,exclude})=>{
 if (!Object.hasOwn(observations,id)) { totals.unobserved++; return {id,status:'NOT_RUN'} }
 const got=observations[id]
 if (!Array.isArray(got) || got.some(s=>typeof s!=='string'||!s.trim())) throw Error('Invalid observations for '+id)
 const actual=[...new Set(got)]
 const missed=must.filter(s=>!actual.includes(s))
 const forbidden=actual.filter(s=>exclude.includes(s))
 const extras=actual.filter(s=>!exclude.includes(s)&&!must.includes(s))
 totals.requiredHits+=must.length-missed.length
 totals.requiredMisses+=missed.length
 totals.forbiddenHits+=forbidden.length
 totals.unjudgedExtras+=extras.length
 return {id,status:missed.length||forbidden.length?'FAIL':'MATCHED_CONSTRAINTS',missed,forbidden,extras}
})
console.log(JSON.stringify({totals,records},null,2))
process.exitCode=totals.requiredMisses||totals.forbiddenHits||totals.unobserved?1:0
