import {routeManifest} from './route/manifest.mjs'
import {reviewManifest} from './review/manifest.mjs'

// Only this reviewed registry can select executable extension and worker URLs.
export const catalog = [
  {
    manifest:routeManifest,
    approved:['narrative.read','navigation.focus','diagnostics.publish','jobs.run'],
    workers:{analyze:new URL('./route/worker.mjs',import.meta.url)},
    load:()=>import('./route/entry.mjs')
  },
  {
    manifest:reviewManifest,
    approved:['narrative.read','jobs.run','proposals.create'],
    workers:{reviewLine:new URL('./review/worker.mjs',import.meta.url)},
    load:()=>import('./review/entry.mjs')
  }
]
