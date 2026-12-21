import {defineExtension} from '../sdk/index.mjs'
import {manifest} from './manifest.mjs'

const command = manifest.contributes.commands[0]
const view = manifest.contributes.views[0]

function inventory(graph) {
  const nodes = Object.values(graph.nodes)
  const counts = {total: nodes.length, line: 0, choice: 0, end: 0}
  for (const node of nodes) {
    switch (node.kind) {
      case 'line': counts.line++; break
      case 'choice': counts.choice++; break
      case 'end': counts.end++; break
    }
  }
  return counts
}

export const activate = defineExtension(context => {
  const measure = () => inventory(context.snapshot().graph)
  const controls = [
    context.registerCommand(command.id, measure),
    context.registerView(view.id, () => {
      const {total, line, choice, end} = measure()
      return {
        text: 'Tổng số nút: ' + total,
        rows: [
          {label: 'Lời thoại', detail: String(line)},
          {label: 'Lựa chọn', detail: String(choice)},
          {label: 'Kết thúc', detail: String(end)},
        ],
        actions: [{command: command.id, title: command.title}],
      }
    }),
  ]
  return {dispose: () => controls.forEach(control => control.dispose())}
})

export default activate