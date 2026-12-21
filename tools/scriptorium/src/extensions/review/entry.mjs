import {defineExtension,SDKError} from '../../sdk/index.mjs'
export const activate=defineExtension(ctx=>{
  ctx.registerCommand('scriptorium.reviewFixture.run',async()=>{
    const node=ctx.selection()
    const snapshot=ctx.snapshot()
    const target=node&&Object.hasOwn(snapshot.graph.nodes,node)?snapshot.graph.nodes[node]:null
    if(target?.kind!=='line')throw new SDKError('PRECONDITION','Select a dialogue node before trying the proposal.')
    const {run,value}=await ctx.run('reviewLine',{intent:'reviewLine',location:{node},line:{text:target.text}})
    if(!value.edits.length)return 'Offline demo: no trailing whitespace to remove.'
    ctx.propose({run,title:'Offline demo · Trim trailing whitespace',edits:value.edits})
    return 'An offline proposal is ready for review.'
  })
})
