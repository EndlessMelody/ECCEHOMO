import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readdirSync, writeFileSync, existsSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {addFiles, canonicalRoot, readFile, safeDirectory, writeNewDirectory} from './fixture-io.mjs'
import {zipFiles} from './archive.mjs'

const kitDir = fileURLToPath(new URL('./',import.meta.url))
const versions = new Map(Object.entries({
  'index.d.mts':'d6158b8db15e11524ce32a6d33f04b510303c2042bee39c1ccf0bf5e84ea72d4',
  'index.mjs':'53571f4ed83e1044a09dad01b6ddb4dd24c0f7d2adf61bceb14358898945c9f1',
  'manifest.schema.json':'22976b5fefb21371f5cd7f55fa9b47fe733f3cb0122da6cd590934ec5b7ccee8',
  'package.json':'4b797532a861f35b0b2f3d85295364bbbeec8dfa743fa343a03312c649088823',
  'protocol.fixture.json':'d276d2b656a97e2283b611b18c50f509f5e38bce3db51c47732232d6d7b75543',
  'README.md':'309f8de11651aade354bce11b45b52e7f79ed4598a176a9d294b17ab7847656a',
}))
const checksum = data=>createHash('sha256').update(data).digest('hex')
const json = data=>Buffer.from(JSON.stringify(data,null,2)+'\n')
const moduleIdPattern = /^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)+$/

function frozenFiles(sdkDir) {
  canonicalRoot(sdkDir)
  const files = new Map()
  for (const [name, fingerprint] of versions) {
    const data = readFile(join(sdkDir,name))
    if (checksum(data)!==fingerprint) throw Error('Frozen SDK v1 mismatch: '+name)
    files.set('sdk/'+name,data)
  }
  return files
}

function parseArgs(args) {
  const [verb, rawId, ...tail] = args
  if (verb==='starter' && rawId===undefined) return {verb}
  if (!['create','dev','validate','test','package'].includes(verb) || !rawId) {
    throw Error('Usage: create <id> [--name <title>] | dev <id> [--once] | validate <id> | test <id> | package <id> | starter')
  }
  const id = rawId.includes('.') ? rawId : 'local.'+rawId
  if (id.length>80 || !moduleIdPattern.test(id)) {
    throw Error('Use a dotted module ID like local.inventory or a slug like inventory.')
  }
  if (verb==='create' && tail.length===2 && tail[0]==='--name' && tail[1].trim() && tail[1].length<=120) {
    return {verb,id,name:tail[1].trim()}
  }
  if (verb==='dev' && tail.length===1 && tail[0]==='--once') return {verb,id,once:true}
  if (tail.length) throw Error('Unsupported options for '+verb+'.')
  return {verb,id,name:id}
}

function checkNode(result, label) {
  if (result.error) throw result.error
  if (result.status!==0) throw Error(label+' failed'+(result.signal?' ('+result.signal+')':'.'))
}

function runner(dir,args,label) {
  checkNode(spawnSync(process.execPath,args,{cwd:dir,stdio:'inherit'}),label)
}

function draftManifest(id,name) {
  const command={id:id+'.count',title:'Count graph nodes'}
  const view={id:id+'.inventory',title:'Graph inventory',dock:'right'}
  return {
    id,name,version:'1.0.0',apiVersion:1,
    activationEvents:['onCommand:'+command.id,'onView:'+view.id],
    capabilities:['narrative.read','jobs.run'],
    jobs:['inventory'],
    contributes:{commands:[command],views:[view]},
  }
}

function reviewedCatalog(manifest) {
  const workers=Object.fromEntries((manifest.jobs??[]).map(job=>[job,
    './extension/workers/'+job+'.mjs']))
  const workerEntries=Object.entries(workers).map(([job,path])=>
    '    '+JSON.stringify(job)+':new URL('+JSON.stringify(path)+',import.meta.url),')
  return Buffer.from([
    "import {manifest} from './extension/manifest.mjs'",
    'export const reviewCandidate = {',
    '  manifest,',
    '  approved:'+JSON.stringify(manifest.capabilities)+',',
    "  load:()=>import('./extension/entry.mjs'),",
    '  workers:{',
    ...workerEntries,
    '  },',
    '}',
    '',
  ].join('\n'))
}

const workspaceDocs = Buffer.from([
  '# SCRIPTORIUM extension',
  '',
  'Edit the extension manifest and module files, then run node --test extension/test.mjs.',
  'The bundled sample is a non-canon draft. Tests run independently of the IDE and use only the bundled SDK.',
  'When present, review-candidate.mjs proposes a static catalog registration. The owner must approve its module and worker code before registration.',
  '',
].join('\n'))

function commonFiles(sdk,fixture,packageName) {
  return new Map([
    ...frozenFiles(sdk),
    ['fixture.graph.json',readFile(fixture)],
    ['package.json',json({name:packageName,private:true,type:'module',scripts:{test:'node --test extension/test.mjs'}})],
    ['README.md',workspaceDocs],
  ])
}

function assertPortableNames(files) {
  const seen = new Set()
  for (const name of files.keys()) {
    const key=name.toLowerCase()
    if (seen.has(key) || name.split('/').some(part=>/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) {
      throw Error('File name is not portable: '+name)
    }
    seen.add(key)
  }
}

async function inspect(dir, id) {
  safeDirectory(dir,join(dir,'extension'))
  const sdkDir=join(dir,'sdk')
  safeDirectory(dir,sdkDir)
  frozenFiles(sdkDir)
  const {validateManifest}=await import(pathToFileURL(join(sdkDir,'index.mjs')).href)
  const raw = readFile(join(dir,'extension','manifest.json'))
  const manifest=validateManifest(JSON.parse(raw.toString('utf8')))
  if (manifest.id!==id) throw Error('Manifest ID must match the workspace ID.')
  const sources=new Map()
  addFiles(sources,join(dir,'extension'),'extension/')
  assertPortableNames(sources)
  for (const file of ['extension/entry.mjs','extension/test.mjs',
    ...(manifest.jobs??[]).map(job=>'extension/workers/'+job+'.mjs')]) {
    if (!sources.has(file)) throw Error('Required extension file is missing: '+file)
  }
  for (const path of sources.keys()) {
    if (/^extension\/workers\/[^/]+\.mjs$/.test(path) &&
        !(manifest.jobs??[]).some(job=>path==='extension/workers/'+job+'.mjs')) {
      throw Error('Worker has no declared job: '+path)
    }
    if (/\.[mc]?js$/.test(path)) runner(dir,['--check',path],'Syntax check for '+path)
  }

  // The metadata is authoritative. Review bundles always ship this data-only wrapper.
  const manifestWrapper=readFile(join(kitDir,'templates','manifest.mjs'))
  if (!sources.get('extension/manifest.mjs')?.equals(manifestWrapper)) {
    throw Error('Use the generated manifest.mjs wrapper and edit manifest.json instead.')
  }
  return {manifest,sources}
}

function testExtension(dir, watch = false) {
  runner(dir,[...(watch?['--watch']:[]),'--test','extension/test.mjs'],'Extension fixture')
}

function publish(root,path,filename,files) {
  assertPortableNames(files)
  if(existsSync(path) || existsSync(filename)) throw Error('Package output already exists. Use a new version or directory.')
  const bytes = zipFiles(files)
  writeNewDirectory(root,path,files)
  writeFileSync(filename,bytes,{flag:'wx'})
  console.log('Portable source: '+path+'\nArchive: '+filename+'\nSHA-256: '+checksum(bytes))
  return {path,filename,sha256:checksum(bytes)}
}

function starter(root,sdk,fixture) {
  const path=join(root,'artifacts','scriptorium-extension-author-kit-v1')
  const files=new Map([...frozenFiles(sdk),['fixture.graph.json',readFile(fixture)]])
  for (const file of ['cli.mjs','archive.mjs','fixture-io.mjs','README.md']) {
    files.set(file,readFile(join(kitDir,file)))
  }
  addFiles(files,join(kitDir,'templates'),'templates/')
  files.set('package.json',json({name:'scriptorium-extension-author-kit',private:true,type:'module',
    scripts:Object.fromEntries(['create','dev','validate','test','package'].map(verb=>['extension:'+verb,'node cli.mjs '+verb]))}))
  return publish(root,path,path+'.zip',files)
}

export async function runCli(args,{
  root=kitDir,
  sdk=new URL('./sdk/',import.meta.url),
  fixture=new URL('./fixture.graph.json',import.meta.url),
}={}) {
  root=canonicalRoot(root)
  sdk=fileURLToPath(sdk)
  fixture=fileURLToPath(fixture)
  const {verb,id,name,once}=parseArgs(args)
  if (verb==='starter') return starter(root,sdk,fixture)

  const parent=join(root,'artifacts','extension-workspaces')
  const path=join(parent,'extension-'+id)
  if (verb==='create') {
    if(existsSync(path)) throw Error('Workspace already exists: '+id)
    const files=commonFiles(sdk,fixture,id.toLowerCase())
    addFiles(files,join(kitDir,'templates'),'extension/')
    files.set('extension/manifest.json',json(draftManifest(id,name)))
    writeNewDirectory(root,path,files)
    console.log('Workspace: '+path)
    return {path}
  }
  safeDirectory(root,path)
  const {manifest,sources}=await inspect(path,id)
  if (verb==='validate') {
    console.log('Manifest and source valid: '+manifest.id+'@'+manifest.version)
    return {manifest}
  }
  if (verb==='test' || verb==='dev') {
    testExtension(path,verb==='dev'&&!once)
    return {manifest}
  }

  testExtension(path)
  const files=new Map([
    ...commonFiles(join(path,'sdk'),join(path,'fixture.graph.json'),manifest.id.toLowerCase()),
    ...sources,
    ['review-candidate.mjs',reviewedCatalog(manifest)],
  ])
  const destination=join(root,'artifacts','extension-packages',
    'extension-'+id+'-'+manifest.version.replace('+','-build-'))
  return publish(root,destination,destination+'.zip',files)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try { await runCli(process.argv.slice(2)) }
  catch(error) { console.error(error.message);process.exitCode=1 }
}

