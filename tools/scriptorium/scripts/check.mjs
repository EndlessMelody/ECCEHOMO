import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
for (const name of ['src', 'scripts', 'tests'].flatMap(dir => readdirSync(root + dir, { recursive: true }).filter(file => file.endsWith('.mjs')).map(file => dir + '/' + file))) {
  const result = spawnSync(process.execPath, ['--check', root + name], { cwd: root, stdio: 'inherit' })
  if (result.status !== 0) process.exit(1)
}
console.log('Syntax checks passed')
