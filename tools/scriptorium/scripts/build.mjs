import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
function rejectLinks(path) {
  const entry = lstatSync(path)
  if (entry.isSymbolicLink()) throw Error('Unexpected link: ' + path)
  if (entry.isDirectory()) for (const child of readdirSync(path)) rejectLinks(path + '/' + child)
}
const out = fileURLToPath(new URL('dist', root))
if (existsSync(out)) rejectLinks(out)
mkdirSync(out, { recursive: true })
for (const name of ['index.html', 'src', 'assets']) {
  const source = fileURLToPath(new URL(name, root))
  rejectLinks(source)
  cpSync(source, out + '/' + name, { recursive: true })
}
console.log('Standalone browser build at ' + out)
