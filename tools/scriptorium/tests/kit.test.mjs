import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {crc32} from 'node:zlib'
import {runCli} from '../kit/cli.mjs'

const repository = fileURLToPath(new URL('../',import.meta.url))
const evidence = join(repository,'artifacts')
const sdk = new URL('../src/sdk/',import.meta.url)
const fixture = new URL('../assets/sample.graph.json',import.meta.url)

function sandbox() {
  mkdirSync(evidence,{recursive:true})
  return mkdtempSync(join(evidence,'extension-kit-test-'))
}

function unpack(path,destination) {
  const archive=readFileSync(path)
  const end=archive.length-22
  assert.equal(archive.readUInt32LE(end),0x06054b50)
  const entries=archive.readUInt16LE(end+10)
  let row=archive.readUInt32LE(end+16)
  const names=[]
  for(let i=0;i<entries;i++){
    assert.equal(archive.readUInt32LE(row),0x02014b50)
    const size=archive.readUInt32LE(row+20)
    const len=archive.readUInt16LE(row+28)
    const offset=archive.readUInt32LE(row+42)
    const name=archive.subarray(row+46,row+46+len).toString('utf8')
    assert.match(name,/^(?:[a-zA-Z0-9][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
    assert.equal(archive.readUInt32LE(offset),0x04034b50)
    assert.equal(archive.readUInt32LE(offset+18),size)
    assert.equal(archive.subarray(offset+30,offset+30+len).toString('utf8'),name)
    const body=archive.subarray(offset+30+len,offset+30+len+size)
    assert.equal(crc32(body),archive.readUInt32LE(row+16))
    const target=join(destination,...name.split('/'))
    mkdirSync(dirname(target),{recursive:true})
    writeFileSync(target,body,{flag:'wx'})
    names.push(name)
    row+=46+len
  }
  assert.equal(row,end)
  assert.equal(new Set(names).size,entries)
  return names
}

function launch(cwd,...args) {
  const env={...process.env}
  delete env.NODE_TEST_CONTEXT
  return spawnSync(process.execPath,args,{cwd,env,encoding:'utf8',timeout:15000})
}
function command(cwd,...args) { return launch(cwd,'cli.mjs',...args) }
function pass(result,contains) {
  assert.equal(result.status,0,result.stdout+result.stderr)
  if(contains)assert.match(result.stdout,contains)
}

test('archive alone creates, validates, develops, tests and packages a separately extractable worker extension',async()=>{
  const root=sandbox()
  const published=await runCli(['starter'],{root,sdk,fixture})
  const detached=join(root,'clean')
  const kitEntries=unpack(published.filename,detached)
  assert.ok(kitEntries.includes('sdk/index.mjs'))
  assert.ok(kitEntries.includes('templates/workers/inventory.mjs'))
  assert.ok(kitEntries.includes('cli.mjs'))
  assert.ok(!kitEntries.some(name=>/^src\/|^artifacts\/|node_modules/.test(name)))

  pass(command(detached,'create','demo','--name','Kiểm kê độc lập'),/Workspace:/)
  pass(command(detached,'validate','local.demo'),/local\.demo@1\.0\.0/)
  const workspace=join(detached,'artifacts','extension-workspaces','extension-local.demo')
  const manifestPath=join(workspace,'extension','manifest.json')
  const manifestBytes=readFileSync(manifestPath,'utf8')
  assert.match(manifestBytes,/Kiểm kê độc lập/)
  pass(command(detached,'dev','demo','--once'),/real worker share the fixture contract/)
  pass(command(detached,'test','demo'),/real worker share the fixture contract/)
  pass(command(detached,'package','demo'),/Archive:/)

  const dir=join(detached,'artifacts','extension-packages','extension-local.demo-1.0.0')
  const portable=join(root,'paired')
  const extensionEntries=unpack(dir+'.zip',portable)
  assert.ok(extensionEntries.includes('review-candidate.mjs'))
  assert.ok(extensionEntries.includes('extension/manifest.json'))
  assert.deepEqual(readFileSync(join(portable,'sdk','index.mjs')),readFileSync(join(detached,'sdk','index.mjs')))
  const result=launch(portable,'--test','extension/test.mjs')
  pass(result,/real worker share the fixture contract/)

  let rejected=command(detached,'package','demo')
  assert.equal(rejected.status,1)
  assert.match(rejected.stderr,/output already exists/)

  rejected=command(detached,'create','../outside')
  assert.equal(rejected.status,1)
  assert.match(rejected.stderr,/dotted module ID/)
  assert.equal(existsSync(join(detached,'outside')),false)

  const bad={...JSON.parse(manifestBytes),apiVersion:2}
  writeFileSync(manifestPath,JSON.stringify(bad))
  rejected=command(detached,'validate','demo')
  assert.equal(rejected.status,1)
  assert.match(rejected.stderr,/Extension API major is unsupported/)
  writeFileSync(manifestPath,manifestBytes)
  const workspaceSdk=join(workspace,'sdk','index.mjs')
  writeFileSync(workspaceSdk,'corrupt')
  rejected=command(detached,'test','demo')
  assert.equal(rejected.status,1)
  assert.match(rejected.stderr,/Frozen SDK v1 mismatch/)
})
