import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../src/extensions/catalog.mjs'
import {checkPlayground,diagnosticReport} from '../src/renaissance/developer.mjs'

test('playground checks the reviewed manifest with the public SDK and a stable fingerprint',()=>{
  const {manifest}=catalog[0]
  const original=checkPlayground('manifest',JSON.stringify(manifest))
  const reordered=Object.fromEntries(Object.entries(manifest).reverse())
  assert.deepEqual(original.value,manifest)
  assert.equal(original.fingerprint,checkPlayground('manifest',JSON.stringify(reordered)).fingerprint)
  assert.throws(()=>checkPlayground('manifest',JSON.stringify({...manifest,apiVersion:2})),{code:'API_VERSION'})
  assert.throws(()=>checkPlayground('manifest',JSON.stringify({...manifest,activationEvents:['onCommand:foreign.run']})),{code:'BAD_MANIFEST'})
})

test('playground validates worker request envelopes without executing content',()=>{
  const payload={text:'<script>throw new Error("Executed")</script>'}
  const request={v:1,id:'sample:1',payload}
  assert.deepEqual(checkPlayground('request',JSON.stringify(request)).value,request)
  assert.throws(()=>checkPlayground('request','{"v":2,"id":"sample:1","payload":null}'),{code:'BAD_PAYLOAD'})
  assert.throws(()=>checkPlayground('request','{"v":1,"id":"sample:1","payload":null,"type":"result"}'),{code:'BAD_PAYLOAD'})
  assert.throws(()=>checkPlayground('json','{"item":1,"\\u0069tem":2}'),/Duplicate/)
  assert.throws(()=>checkPlayground('json','{"item":1e400}'),/supported JSON range/)
  assert.throws(()=>checkPlayground('eval','"data"'),{code:'BAD_PAYLOAD'})
})

test('diagnostic reports whitelist lifecycle metadata and omit worker payloads and text',()=>{
  const secret='hidden-playground-input'
  const report=diagnosticReport({
    modules:[{id:'test.fixture',version:'1.0.0',state:'failed',approved:['jobs.run'],timing:2,
      error:{code:'BAD_MODULE',message:secret},manifest:{secret}}],
    rows:[{id:'job:1',owner:'test.fixture',status:'failed',progress:.5,elapsedMs:23,error:secret,payload:{secret}}],
    info:{contentVersion:7,persistedRevision:3,graph:{secret}},safeMode:false,developmentMode:true
  })
  assert.deepEqual(report,{
    schema:1,sdkApiVersion:1,safeMode:false,developmentMode:true,contentVersion:7,persistedRevision:3,
    modules:[{id:'test.fixture',version:'1.0.0',state:'failed',approved:['jobs.run'],activationMs:2,errorCode:'BAD_MODULE'}],
    jobs:[{id:'job:1',owner:'test.fixture',status:'failed',progress:.5,elapsedMs:23}]
  })
  assert.equal(JSON.stringify(report).includes(secret),false)
})

