import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createJobPool} from '../src/foundation/jobs.mjs'

const moduleURL = new URL('./known-worker.mjs', import.meta.url)

class FakeWorker extends EventTarget {
  messages = []
  terminated = false

  postMessage(value) {
    this.messages.push(value)
  }

  emit(envelope) {
    this.dispatchEvent(new MessageEvent('message', {data:envelope}))
  }

  reply(type, value, extra = {}) {
    this.emit({v:1,id:this.messages.at(-1).id,type,value,...extra})
  }

  terminate() {
    this.terminated = true
  }
}

function fixture(options = {}) {
  const workers = []
  const pool = createJobPool({
    workerFactory(url, opts) {
      assert.equal(url, moduleURL)
      assert.equal(opts.type, 'module')
      const worker = new FakeWorker()
      workers.push(worker)
      return worker
    },
    ...options,
  })
  const run = (owner, params = {}) => pool.run({owner,moduleURL,payload:{text:'Mẫu'},...params})
  return {pool,workers,run}
}

test('jobs are bounded and queued FIFO, progress is monotone, results detach and late replies are ignored', async () => {
  const views = [], progress = []
  const {pool,workers,run} = fixture({concurrency:2,changed:rows => views.push(rows)})
  const input = {nested:{value:3}}
  const first = run('writer', {payload:input,onProgress:value=>progress.push(value)})
  const second = run('reader')
  const third = run('writer')
  input.nested.value = 8

  assert.equal(workers.length,2)
  assert.deepEqual(pool.list().map(row=>row.status), ['running','running','queued'])
  assert.deepEqual(workers[0].messages[0], {v:1,id:'job-1',payload:{nested:{value:3}}})

  workers[0].reply('result', 'wrong-worker', {id:'job-2'})
  workers[0].reply('progress', .7)
  workers[0].reply('progress', .2)
  assert.deepEqual(progress,[.7,.7])

  workers[1].reply('result', 9)
  assert.equal(await second,9)
  assert.equal(workers.length,3)
  assert.equal(workers[1].terminated,true)

  const output = {routes:[1]}
  workers[0].reply('result',output)
  workers[0].reply('result',null)
  output.routes.push(2)
  assert.deepEqual(await first,{routes:[1]})

  workers[2].reply('result',false)
  assert.equal(await third,false)
  assert.ok(workers.every(worker=>worker.terminated))
  assert.deepEqual(pool.list().map(row=>row.status),Array(3).fill('succeeded'))
  assert.ok(pool.list().every(row=>row.progress===1 && row.finishedAt>=row.startedAt && row.elapsedMs>=0))
  assert.ok(views.length>0)
  pool.dispose()
})

test('running and queued cancellation releases resources and preserves unrelated jobs',async () => {
  const {pool,workers,run} = fixture({concurrency:1})
  const first=assert.rejects(run('closing'),{name:'AbortError'})
  const second=assert.rejects(run('closing'),{name:'AbortError'})
  const controller=new AbortController()
  const third=assert.rejects(run('open',{signal:controller.signal}),{name:'AbortError'})
  assert.equal(pool.cancelOwner('closing'),2)
  assert.equal(workers.length,2)
  assert.equal(workers[0].terminated,true)
  controller.abort()
  await Promise.all([first,second,third])
  assert.ok(workers.every(worker=>worker.terminated))
  assert.deepEqual(pool.list().map(row=>row.status),Array(3).fill('cancelled'))
  pool.dispose()
  await assert.rejects(run('closed'),{name:'AbortError'})
})

test('invalid versions, progress, result values, corrupt transport and worker errors fail explicitly',async()=>{
  const scenarios=[
    {emit:worker=>worker.reply('result',null,{v:2}),name:'WorkerProtocolError'},
    {emit:worker=>worker.reply('progress',-1),name:'WorkerProtocolError'},
    {emit:worker=>worker.reply('result',{nested:new Map()}),name:'WorkerProtocolError'},
    {emit:worker=>worker.reply('bogus','hello'),name:'WorkerProtocolError'},
    {emit:worker=>worker.dispatchEvent(new Event('messageerror')),name:'WorkerProtocolError'},
    {emit:worker=>worker.dispatchEvent(new Event('error')),name:'WorkerError'},
    {emit:worker=>worker.reply('error','Known failure.'),name:'WorkerError'},
  ]
  const {pool,workers,run}=fixture()
  for(const {emit,name} of scenarios){
    const pending=assert.rejects(run('module'),{name})
    const worker=workers.at(-1)
    emit(worker)
    await pending
    assert.equal(worker.terminated,true)
    assert.equal(pool.list().at(-1).status,'failed')
  }
  await assert.rejects(run('module',{payload:()=>null}))
  assert.equal(workers.length,scenarios.length)
  pool.dispose()
})

test('queue limits, deadlines and disposal can never leave jobs pending',async()=>{
  const {pool,workers,run}=fixture({concurrency:1})
  const started=assert.rejects(run('driver'),{name:'AbortError'})
  const short=assert.rejects(run('deadline',{timeout:5}),{name:'TimeoutError'})
  await short
  assert.equal(workers.length,1)
  assert.equal(pool.list().at(-1).status,'timed-out')
  const pending=Array.from({length:64},()=>assert.rejects(run('blocked'),{name:'AbortError'}))
  await assert.rejects(run('over-limit'),{name:'JobQueueFullError'})
  pool.dispose()
  await Promise.all([started,...pending])
  assert.equal(workers[0].terminated,true)
  assert.ok(pool.list().every(row=>['cancelled','timed-out'].includes(row.status)))
  await assert.rejects(run('closed'),{name:'AbortError'})
})

test('startup failure and running deadline each release capacity',async()=>{
  const {pool,workers,run}=fixture({concurrency:1})
  const short=assert.rejects(run('deadline',{timeout:5}),{name:'TimeoutError'})
  const next=run('next')
  await short
  assert.equal(workers[0].terminated,true)
  workers[1].reply('result','ok')
  assert.equal(await next,'ok')
  pool.dispose()

  const broken=fixture({workerFactory(){throw Error('no worker')}})
  await assert.rejects(broken.run('worker'),{name:'WorkerError'})
  assert.equal(broken.pool.list().at(-1).status,'failed')
  broken.pool.dispose()
})
