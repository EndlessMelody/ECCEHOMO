import {defineExtension} from '../sdk/index.mjs'
import {manifest} from './manifest.mjs'
import {adaptSnapshot} from './adapter.mjs'
import {summarize} from './service.mjs'

export const activate = defineExtension(context => {
  const command = manifest.contributes.commands[0]
  const view = manifest.contributes.views[0]
  const snapshot = () => adaptSnapshot(context.snapshot())
  const registrations = [
    context.registerCommand(command.id, async () => {
      const {value} = await context.run('inventory',snapshot())
      return value
    }),
    context.registerView(view.id, () => {
      const counts = summarize(snapshot())
      return {
        text:'Total nodes: '+counts.total,
        rows:[
          {label:'Dialogue',detail:String(counts.line)},
          {label:'Choice',detail:String(counts.choice)},
          {label:'Ending',detail:String(counts.end)},
        ],
        actions:[{command:command.id,title:command.title}],
      }
    }),
  ]
  return {dispose:()=>registrations.forEach(registration=>registration.dispose())}
})

export default activate
