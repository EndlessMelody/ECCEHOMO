import {defineExtension} from '../sdk/index.mjs'
export const activate=defineExtension(context=>{
  const list=()=>Object.keys(context.snapshot().graph.nodes)
  const command=context.registerCommand('starter.outline.show',()=>list().length)
  const view=context.registerView('starter.outline.panel',()=>({
    text:'Total nodes: '+list().length,
    rows:list().slice(0,10).map(node=>({label:node,node}))
  }))
  return {dispose(){view.dispose();command.dispose()}}
})
