// P-006: copies the browser ESM builds of CodeMirror 6 (MIT) and the Fira Code variable font (OFL)
// from node_modules into src/vendor and assets/fonts. Bare imports are rewritten to relative paths, so
// the shipped package keeps zero runtime dependencies and works under `script-src 'self'`.
// Run after `npm ci` when the pinned versions change:  npm run vendor
import {copyFileSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)),'..')
const modules = resolve(root,'node_modules')
const vendor = resolve(root,'src/vendor')
const fonts = resolve(root,'assets/fonts')
const packages = ['@codemirror/state','@codemirror/view','@codemirror/language','@codemirror/commands','@codemirror/search',
  '@codemirror/autocomplete','@codemirror/lint','@codemirror/lang-json','@codemirror/merge','@codemirror/streamparser',
  '@lezer/common','@lezer/highlight','@lezer/lr','@lezer/json','style-mod','w3c-keyname','crelt','@marijn/find-cluster-break']
const fileName = name => name.replace(/^@/,'').replace('/','-')+'.mjs'

function entry(name) {
  const manifest = JSON.parse(readFileSync(resolve(modules,name,'package.json'),'utf8'))
  const dot = manifest.exports?.['.'] ?? manifest.exports
  const pick = value => typeof value === 'string' ? value : value?.import ?? value?.default
  return {manifest,file:resolve(modules,name,pick(dot) ?? manifest.module ?? manifest.main)}
}

rmSync(vendor,{recursive:true,force:true})
mkdirSync(resolve(vendor,'licenses'),{recursive:true})
const manifest = {generated:'scripts/vendor.mjs',proposal:'P-006@1',packages:{}}
for (const name of packages) {
  const {manifest:pkg,file} = entry(name)
  let code = readFileSync(file,'utf8')
  // Only module statements (line starts with import/export); prose in comments may say `from "module"`.
  code = code.replace(/^((?:import|export)\b[^;'"]*?(?:\bfrom\s*|import\s*))(['"])([^'"./][^'"]*)\2/gm,(match,lead,quote,spec) => {
    if (!packages.includes(spec)) throw Error(name+' imports unvendored module '+spec)
    return lead+quote+'./'+fileName(spec)+quote
  })
  code = code.replace(/\n\/\/# sourceMappingURL=.*$/m,'')
  writeFileSync(resolve(vendor,fileName(name)),'// '+name+'@'+pkg.version+' · '+pkg.license+' · vendored by scripts/vendor.mjs (P-006)\n'+code)
  const license = readdirSync(resolve(modules,name)).find(file => /^licen[cs]e/i.test(file))
  if (license) copyFileSync(resolve(modules,name,license),resolve(vendor,'licenses',fileName(name).replace('.mjs','.txt')))
  manifest.packages[name] = {version:pkg.version,license:pkg.license,sha256:createHash('sha256').update(code).digest('hex')}
}

mkdirSync(fonts,{recursive:true})
const fira = resolve(modules,'@fontsource-variable/fira-code')
for (const subset of ['latin','latin-ext']) copyFileSync(resolve(fira,'files','fira-code-'+subset+'-wght-normal.woff2'),resolve(fonts,'fira-code-'+subset+'-wght.woff2'))
copyFileSync(resolve(fira,'LICENSE'),resolve(fonts,'fira-code-OFL.txt'))
const firaPkg = JSON.parse(readFileSync(resolve(fira,'package.json'),'utf8'))
manifest.packages['@fontsource-variable/fira-code'] = {version:firaPkg.version,license:firaPkg.license,subsets:['latin','latin-ext']}
writeFileSync(resolve(vendor,'manifest.json'),JSON.stringify(manifest,null,2)+'\n')
if (!existsSync(resolve(vendor,'codemirror-view.mjs'))) throw Error('Vendoring failed')
console.log('Vendored '+packages.length+' modules and Fira Code into src/vendor and assets/fonts')
