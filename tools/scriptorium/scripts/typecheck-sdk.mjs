import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const from=process.env.SCRIPTORIUM_REFERENCE_DEPS
const compiler=resolve(from??root,'node_modules','typescript','bin','tsc')
if(!existsSync(compiler))throw Error('Set SCRIPTORIUM_REFERENCE_DEPS to a checkout with an installed TypeScript compiler.')
const status=spawnSync(process.execPath,[compiler,'--project',resolve(root,'tsconfig.sdk.json')],{cwd:root,stdio:'inherit'})
if(status.status!==0)process.exit(status.status??1)
