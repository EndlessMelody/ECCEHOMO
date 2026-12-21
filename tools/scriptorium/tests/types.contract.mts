import {defineExtension,validateManifest} from '../src/sdk/index.mjs'
import type {Manifest, RunIdentity, JSONValue, Edit, Location} from '../src/sdk/index.mjs'

const manifest:Manifest={id:'scriptorium.fixture',name:'Fixture',version:'1.0.0',apiVersion:1,activationEvents:[],
  capabilities:['narrative.read'],contributes:{commands:[],views:[]}}
const location:Location={node:'m0.0'}
const draftEdit:Edit={kind:'setLine',node:location.node,field:'text',value:'Chào'}
validateManifest(manifest)
export const activate=defineExtension(ctx=>{
  const snapshot=ctx.snapshot()
  ctx.focus(location)
  const input:JSONValue={seed:snapshot.graph.seed}
  const command=ctx.registerCommand('scriptorium.fixture.run',async()=>{
    const {run,value}=await ctx.run('review',input)
    const identity:RunIdentity=run
    if(value)ctx.propose({run:identity,title:'Review',edits:[draftEdit]})
  })
  // @ts-expect-error project versions exposed to an extension are immutable
  snapshot.contentVersion=2
  // @ts-expect-error no database or direct mutation capability is exposed
  ctx.database.write(draftEdit)
  return command
})
