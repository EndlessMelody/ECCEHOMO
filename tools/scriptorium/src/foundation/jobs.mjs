import {checkedJSON} from '../sdk/index.mjs'

const MAX_WAITING = 64
const MAX_FINISHED = 80
const MAX_TIMEOUT_MS = 120000
const workerOptions = Object.freeze({type:'module'})

function abortError(message) {
  return new DOMException(message, 'AbortError')
}

function failure(name, message) {
  const error = new Error(message)
  error.name = name
  return error
}

export function createJobPool({
  concurrency = 2,
  workerFactory = (url, options) => new Worker(url, options),
  changed,
} = {}) {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new RangeError('Job concurrency must be an integer from 1 to 8.')
  }

  const waiting = []
  const jobs = new Map()
  const finished = []
  let running = 0
  let serial = 0
  let disposed = false
  let draining = false
  let notifyPending = false

  function list() {
    return [...jobs.values()].map(job => ({
      id:job.id,
      owner:job.owner,
      status:job.status,
      progress:job.progress,
      queuedAt:job.queuedAt,
      startedAt:job.startedAt,
      finishedAt:job.finishedAt,
      elapsedMs:job.elapsedMs ?? Math.max(0, Math.round(performance.now() - job.queuedClock)),
      error:job.error,
    }))
  }

  function notify() {
    if (!changed || notifyPending) return
    notifyPending = true
    queueMicrotask(() => {
      notifyPending = false
      try { changed(list()) } catch { /* Observers cannot interrupt job lifecycle. */ }
    })
  }

  function removeWorker(job) {
    const worker = job.worker
    if (!worker) return
    job.worker = null
    for (const [type, listener] of job.listeners) {
      worker.removeEventListener(type, listener)
    }
    job.listeners.length = 0
    try { worker.terminate() } catch { /* The worker may already be closed. */ }
  }

  function finish(job, status, value, resume = true) {
    if (job.status !== 'queued' && job.status !== 'running') return false
    if (job.status === 'running') running--
    else waiting.splice(waiting.indexOf(job), 1)

    job.status = status
    job.finishedAt = Date.now()
    job.elapsedMs = Math.max(0, Math.round(performance.now() - job.queuedClock))
    if (status === 'succeeded') job.progress = 1
    else job.error = String(value.message).slice(0, 500)

    clearTimeout(job.timer)
    job.signal?.removeEventListener('abort', job.abort)
    removeWorker(job)
    finished.push(job.id)
    if (finished.length > MAX_FINISHED) jobs.delete(finished.shift())

    if (status === 'succeeded') job.resolve(value)
    else job.reject(value)

    job.payload = null
    job.moduleURL = null
    job.signal = null
    job.onProgress = null
    job.resolve = null
    job.reject = null
    notify()
    if (resume) drain()
    return true
  }

  function protocolError(job, message) {
    finish(job, 'failed', failure('WorkerProtocolError', message))
  }

  function receive(job, message) {
    if (job.status !== 'running' || message?.id !== job.id) return
    if (message.v !== 1 || Object.keys(message).length !== 4 ||
        !['v','id','type','value'].every(key => Object.hasOwn(message,key))) {
      protocolError(job, 'Invalid worker response envelope.')
      return
    }

    switch (message.type) {
      case 'progress':
        if (!Number.isFinite(message.value) || message.value < 0 || message.value > 1) {
          protocolError(job, 'Worker progress must be a finite number from 0 to 1.')
          return
        }
        job.progress = Math.max(job.progress, message.value)
        try { job.onProgress?.(job.progress) } catch { /* Ignore observer errors. */ }
        notify()
        return
      case 'result': {
        let data
        try { data = checkedJSON(message.value) } catch {
          protocolError(job, 'Worker result is not bounded JSON.')
          return
        }
        finish(job, 'succeeded', data)
        return
      }
      case 'error':
        if (typeof message.value !== 'string' || message.value.length > 500) {
          protocolError(job, 'Worker error must be a string of at most 500 characters.')
          return
        }
        finish(job, 'failed', failure('WorkerError', message.value || 'Worker reported an error.'))
        return
      default:
        protocolError(job, 'Unknown worker response type.')
    }
  }

  function start(job) {
    job.status = 'running'
    job.startedAt = Date.now()
    running++
    notify()
    try {
      const worker = workerFactory(job.moduleURL, workerOptions)
      if (job.status !== 'running') {
        worker.terminate()
        return
      }
      if (!worker || !['addEventListener','removeEventListener','postMessage','terminate']
          .every(method => typeof worker[method] === 'function')) {
        worker?.terminate?.()
        throw new TypeError('The worker factory returned an incompatible worker.')
      }
      job.worker = worker
      job.listeners.push(
        ['message', event => receive(job, event.data)],
        ['messageerror', () => protocolError(job, 'Worker response could not be decoded.')],
        ['error', event => finish(job, 'failed', failure('WorkerError',
          typeof event.message === 'string' && event.message
            ? event.message.slice(0, 500)
            : 'Worker could not start or stopped unexpectedly.'))],
      )
      for (const [type, listener] of job.listeners) worker.addEventListener(type, listener)
      worker.postMessage({v:1,id:job.id,payload:job.payload})
    } catch {
      finish(job, 'failed', failure('WorkerError', 'Could not launch the job worker.'))
    }
  }

  function drain() {
    if (disposed || draining) return
    draining = true
    try {
      while (!disposed && waiting.length && running < concurrency) start(waiting.shift())
    } finally {
      draining = false
    }
  }

  async function run({owner, moduleURL, payload, signal, timeout = 15000, onProgress}) {
    if (disposed) throw abortError('The job pool is disposed.')
    if (signal?.aborted) throw abortError('The job was cancelled.')
    if (typeof owner !== 'string' || !owner.trim() || owner.length > 128) {
      throw new TypeError('The job owner must be a non-empty ID of at most 128 characters.')
    }
    if (!moduleURL) throw new TypeError('A reviewed worker module URL is required.')
    if (signal && (typeof signal.addEventListener !== 'function' ||
        typeof signal.removeEventListener !== 'function')) {
      throw new TypeError('The job signal must be an AbortSignal.')
    }
    if (!Number.isInteger(timeout) || timeout < 1 || timeout > MAX_TIMEOUT_MS) {
      throw new RangeError('Job timeout must be an integer from 1 to 120000 ms.')
    }
    if (waiting.length >= MAX_WAITING) throw failure('JobQueueFullError', 'Job queue is full.')

    const data = checkedJSON(payload)
    return new Promise((resolve, reject) => {
      const job = {
        id:'job-' + ++serial,
        owner,
        moduleURL,
        payload:data,
        signal,
        onProgress,
        status:'queued',
        progress:0,
        queuedAt:Date.now(),
        queuedClock:performance.now(),
        startedAt:null,
        finishedAt:null,
        elapsedMs:null,
        error:null,
        worker:null,
        listeners:[],
        resolve,
        reject,
      }
      job.abort = () => finish(job, 'cancelled', abortError('The job was cancelled.'))
      job.timer = setTimeout(() => finish(job, 'timed-out',
        new DOMException('The job exceeded its time budget.', 'TimeoutError')), timeout)
      jobs.set(job.id, job)
      waiting.push(job)
      signal?.addEventListener('abort', job.abort, {once:true})
      notify()
      drain()
    })
  }

  function cancelOwner(owner) {
    let count = 0
    for (const job of jobs.values()) {
      if (job.owner === owner &&
          finish(job, 'cancelled', abortError('The job owner was closed.'), false)) count++
    }
    drain()
    return count
  }

  function dispose() {
    if (disposed) return
    disposed = true
    for (const job of jobs.values()) {
      finish(job, 'cancelled', abortError('The job pool is disposed.'), false)
    }
  }

  return {run, cancelOwner, list, dispose}
}
