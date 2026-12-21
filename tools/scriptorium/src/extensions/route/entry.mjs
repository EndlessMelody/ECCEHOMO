import {defineExtension} from '../../sdk/index.mjs'

const runId='scriptorium.routeProbe.run'
const cancelId='scriptorium.routeProbe.cancel'
export const activate=defineExtension(ctx=>{
  let result, pending, stale=false, issue='', completedVersion, progress=0
  ctx.on('document.changed',()=>{
    stale=Boolean(result||pending)
    pending?.abort()
  })
  ctx.registerCommand(cancelId,()=>pending?.abort())
  ctx.registerCommand(runId,async()=>{
    pending?.abort()
    const controller=new AbortController()
    pending=controller
    issue=''
    stale=false
    progress=0
    try {
      const snapshot=ctx.snapshot()
      const response=await ctx.run('analyze',{graph:snapshot.graph},{signal:controller.signal,onProgress:value=>{progress=value}})
      if(pending!==controller)return
      ctx.publish(response.value.findings,response.run)
      result=response.value
      completedVersion=response.run.contentVersion
    } catch(error) {
      if(pending!==controller)return
      issue=controller.signal.aborted?'Route analysis cancelled.':String(error.message??error)
    } finally {
      if(pending===controller)pending=undefined
    }
  })
  ctx.registerView('scriptorium.routeProbe.results',()=>{
    const status=pending?'Analyzing · '+Math.round(progress*100)+'%':stale?'The draft changed. Run the analysis again.':!result?'Run the analysis to inspect routes from the start node.':
      result.reachable+' reachable nodes · '+result.endingCount+' distinct endings · '+result.joinCount+' dialogue joins · '+(result.paths??'Path count unavailable')+(result.paths===null?'':' paths')+' · v'+completedVersion
    return {
      text:issue?status+' '+issue:status,
      rows:stale||!result?[]:[
        ...result.endings.map(node=>({label:'Ending',detail:node,node})),
        ...result.joins.map(node=>({label:'Join',detail:node,node})),
        ...result.findings.map(finding=>({label:finding.message,detail:finding.node,node:finding.node,...(finding.field?{field:finding.field}:{})}))
      ],
      actions:pending?[{command:cancelId,title:'Cancel route analysis'}]:[{command:runId,title:'Rerun route analysis'}]
    }
  })
  return {dispose:()=>pending?.abort()}
})
