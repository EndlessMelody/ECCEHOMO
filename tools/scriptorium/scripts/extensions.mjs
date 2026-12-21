import {runCli} from '../kit/cli.mjs'
import {fileURLToPath} from 'node:url'

try {
  await runCli(process.argv.slice(2), {
    root:fileURLToPath(new URL('../',import.meta.url)),
    sdk:new URL('../src/sdk/',import.meta.url),
    fixture:new URL('../assets/sample.graph.json',import.meta.url),
  })
} catch (error) {
  console.error(error.message)
  process.exitCode=1
}
