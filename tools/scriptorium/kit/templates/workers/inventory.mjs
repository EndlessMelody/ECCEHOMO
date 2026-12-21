import {serveJob} from '../../sdk/index.mjs'
import {summarize} from '../service.mjs'

const endpoint = typeof globalThis.postMessage === 'function' ? globalThis : await (async () => {
  const {parentPort} = await import('node:worker_threads')
  const listeners = new Map()
  return {
    postMessage:(value)=>parentPort.postMessage(value),
    addEventListener(type,callback) {
      const listener = data=>callback({data})
      listeners.set(callback,listener)
      parentPort.on(type,listener)
    },
    removeEventListener:(type,callback)=>parentPort.off(type,listeners.get(callback)),
  }
})()

serveJob((payload, progress)=>{
  progress(.5)
  return summarize(payload)
},endpoint)
