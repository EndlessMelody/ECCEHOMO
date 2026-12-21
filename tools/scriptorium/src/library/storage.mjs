import {fingerprint} from '../sdk/index.mjs'

const STORE = 'drafts'
const activeKey = 'active'
const shelfPrefix = 'project:'

function recordId(record) {
  const id=record?.project?.studioId
  if(typeof id==='string'&&/^[a-zA-Z0-9:_-]{1,100}$/.test(id))return id
  if(record?.project?.demo)return 'sample-v1'
  const title=record?.project?.title
  const seed=record?.project?.graph?.seed
  if(typeof title==='string'&&(seed==null||Number.isFinite(seed)))return 'legacy-'+fingerprint({title,seed:seed??null})
  return 'legacy:'+record?.revision
}

function archiveCurrent(store,current,nextId) {
  if(!current?.project)return
  const id=recordId(current)
  if(id!==nextId)store.put(current,shelfPrefix+id)
}

export class ConflictError extends Error {
  constructor(expected, actual) {
    super('Expected revision ' + expected + ', found ' + actual)
    this.name = 'ConflictError'
    this.expected = expected
    this.actual = actual
  }
}

export async function openLibrary(name = 'eccehomo:scriptorium:v1') {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    let blocked = false
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onerror = () => reject(request.error)
    request.onblocked = () => {
      blocked = true
      reject(new DOMException('Draft database is blocked.', 'InvalidStateError'))
    }
    request.onsuccess = () => {
      if (blocked) request.result.close()
      else resolve(request.result)
    }
  })
  db.onversionchange = () => db.close()

  function transaction(mode) {
    if (mode === 'readonly') return db.transaction(STORE, mode)
    try { return db.transaction(STORE, mode, { durability: 'strict' }) }
    catch (error) {
      if (!(error instanceof TypeError)) throw error
      return db.transaction(STORE, mode)
    }
  }
  return {
    read(id = 'active') {
      return new Promise((resolve, reject) => {
        const tx = transaction('readonly')
        const request = tx.objectStore(STORE).get(id)
        tx.oncomplete = () => resolve(request.result ?? null)
        tx.onabort = () => reject(tx.error ?? new DOMException('Draft read aborted.', 'AbortError'))
      })
    },
    save(id, expectedRevision, project) {
      return new Promise((resolve, reject) => {
        const snapshot = structuredClone(project)
        const tx = transaction('readwrite')
        const store = tx.objectStore(STORE)
        const request = store.get(id)
        let record
        let failure
        tx.oncomplete = () => resolve(record)
        tx.onabort = () => reject(failure ?? tx.error ?? new DOMException('Draft save aborted.', 'AbortError'))
        request.onsuccess = () => {
          try {
            const current = request.result
            const actual = current?.revision ?? 0
            if (actual !== expectedRevision) throw new ConflictError(expectedRevision, actual)
            record = { revision: actual + 1, project: snapshot, savedAt: new Date().toISOString(),
              previous: current&&(id!==activeKey||recordId(current)===recordId({project:snapshot,revision:actual+1})) ?
                { revision: current.revision, project: current.project, savedAt: current.savedAt } : null }
            if(id===activeKey)archiveCurrent(store,current,recordId(record))
            store.put(record, id)
          } catch (error) {
            failure = error
            tx.abort()
          }
        }
      })
    },
    listProjects() {
      return new Promise((resolve,reject)=>{
        const tx=transaction('readonly')
        const request=tx.objectStore(STORE).openCursor()
        const rows=new Map()
        tx.onabort=()=>reject(tx.error??new DOMException('Project list aborted.','AbortError'))
        tx.oncomplete=()=>resolve([...rows.values()].sort((a,b)=>Number(b.active)-Number(a.active)||String(b.savedAt).localeCompare(String(a.savedAt))))
        request.onsuccess=()=>{
          const cursor=request.result
          if(!cursor)return
          const active=cursor.key===activeKey
          if(active||typeof cursor.key==='string'&&cursor.key.startsWith(shelfPrefix)) {
            const record=cursor.value
            if(record?.project) {
              const id=active?recordId(record):cursor.key.slice(shelfPrefix.length)
              if(active||!rows.has(id)) rows.set(id,{id,active,title:String(record.project.title??'Untitled project'),
                nodes:Object.keys(record.project.graph?.nodes??{}).length,savedAt:record.savedAt})
            }
          }
          cursor.continue()
        }
      })
    },
    readProject(id) {
      return this.read(shelfPrefix+id)
    },
    activate(expectedRevision, project, archiveId = null) {
      return new Promise((resolve,reject)=>{
        const snapshot=structuredClone(project)
        const tx=transaction('readwrite')
        const store=tx.objectStore(STORE)
        const request=store.get(activeKey)
        let next,failure
        tx.oncomplete=()=>resolve(next)
        tx.onabort=()=>reject(failure??tx.error??new DOMException('Project switch aborted.','AbortError'))
        function commit(current,archived) {
          try {
            if(archiveId&&(!archived||archived.savedAt!==archiveId.savedAt||archived.revision!==archiveId.revision)) throw new ConflictError(archiveId.revision,archived?.revision??0)
            archiveCurrent(store,current,snapshot.studioId)
            next={revision:expectedRevision+1,project:snapshot,
              savedAt:new Date().toISOString(),previous:archived?.previous??null}
            store.put(next,activeKey)
          } catch(error) {failure=error;tx.abort()}
        }
        request.onsuccess=()=>{
          const current=request.result
          const revision=current?.revision??0
          if(revision!==expectedRevision){failure=new ConflictError(expectedRevision,revision);tx.abort();return}
          if(!archiveId){commit(current,null);return}
          const archived=store.get(shelfPrefix+archiveId.id)
          archived.onsuccess=()=>commit(current,archived.result)
        }
      })
    },
    close() { db.close() }
  }
}
