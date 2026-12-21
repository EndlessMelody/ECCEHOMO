/** Structural graph analysis for the non-canon integration probe. */
export function analyze({graph},progress=()=>{}) {
  const nodes=graph?.nodes
  if(!nodes||typeof nodes!=='object'||Array.isArray(nodes))throw Error('Expected a node record.')
  const ids=Object.keys(nodes)
  const first=graph.entry
  const has=id=>typeof id==='string'&&Object.hasOwn(nodes,id)
  const queue=has(first)?[first]:[]
  const reachable=new Set(queue)
  const indegree=new Map()
  const outgoing=new Map()
  const endings=[]
  const broken=[]
  if(!queue.length)broken.push({code:'ROUTE_ENTRY',node:ids[0]??'',severity:'warning',message:'No valid start node is set.'})
  for(let index=0;index<queue.length;index++) {
    const id=queue[index],node=nodes[id]
    const links=node?.kind==='line'?[{target:node.next,field:'next'}]:
      node?.kind==='choice'&&Array.isArray(node.options)?node.options.map((option,i)=>({target:option?.next,field:'options.'+i+'.next'})):[]
    const targets=[]
    if(node?.kind==='end')endings.push(id)
    for(const {target,field} of links) {
      if(!has(target)) {
        if(broken.length<60)broken.push({code:'ROUTE_LINK',node:id,field,severity:'warning',message:'A route link points to a missing node.'})
        continue
      }
      targets.push(target)
      indegree.set(target,(indegree.get(target)??0)+1)
      if(!reachable.has(target)){reachable.add(target);queue.push(target)}
    }
    outgoing.set(id,targets)
    if(index%128===0)progress(Math.min(.9,(index+1)/Math.max(ids.length,1)))
  }
  const joins=queue.filter(id=>(indegree.get(id)??0)>1&&nodes[id]?.kind==='line')
  const ordered=queue.filter(id=>!indegree.has(id))
  const ways=new Map([[first,1n]])
  const remaining=new Map(indegree)
  for(let index=0;index<ordered.length;index++) {
    const from=ordered[index]
    for(const to of outgoing.get(from)) {
      const count=(ways.get(to)??0n)+(ways.get(from)??0n)
      ways.set(to,count>10n**120n?10n**120n:count)
      const next=remaining.get(to)-1
      remaining.set(to,next)
      if(next===0)ordered.push(to)
    }
  }
  const count=endings.reduce((total,id)=>total+(ways.get(id)??0n),0n)
  const cyclic=ordered.length!==queue.length
  const orphaned=ids.filter(id=>!reachable.has(id)).slice(0,40)
  progress(1)
  return {reachable:queue.length,endings:endings.slice(0,100),endingCount:endings.length,joins:joins.slice(0,100),joinCount:joins.length,
    paths:cyclic||broken.length?null:count>=10n**120n?'≥ 10^120':String(count),cyclic,
    findings:broken.filter(finding=>finding.node).concat(orphaned.map(node=>({code:'ROUTE_ORPHAN',node,severity:'info',message:'This node is unreachable from the start.'})))}
}
