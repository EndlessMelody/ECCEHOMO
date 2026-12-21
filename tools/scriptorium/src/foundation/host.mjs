import {SDKError, checkedJSON, fingerprint, immutableJSON, validateManifest} from '../sdk/index.mjs'

const error = (code, message) => new SDKError(code, message)
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const abortReason = () => new DOMException('Module operation canceled.', 'AbortError')
const isText = (value, max = 1000) => typeof value === 'string' && value.length > 0 && value.length <= max
function exact(value, keys) {
  return record(value) && Object.keys(value).every(key => keys.includes(key))
}

function cleanLocation(value) {
  if (!exact(value, ['node','field']) || !isText(value.node,128) ||
      (value.field !== undefined && !isText(value.field,128))) throw error('BAD_PAYLOAD','A valid node location is required.')
  return value.field === undefined ? {node:value.node} : {node:value.node,field:value.field}
}

function cleanFinding(value) {
  const clean = checkedJSON(value)
  if (!exact(clean, ['id','severity','code','message','detail','node','field']) ||
      !['error','warning','info'].includes(clean.severity) || !isText(clean.code,128) ||
      !isText(clean.message,3000) || (clean.detail !== undefined && !isText(clean.detail,3000)) ||
      (clean.id !== undefined && !isText(clean.id,128)) ||
      (clean.node !== undefined && clean.node !== null && !isText(clean.node,128)) ||
      (clean.field !== undefined && clean.field !== null && !isText(clean.field,128))) {
    throw error('BAD_PAYLOAD','Invalid finding.')
  }
  return clean
}

function cleanEdits(edits) {
  const clean = checkedJSON(edits)
  if (!Array.isArray(clean) || clean.length < 1 || clean.length > 100) throw error('BAD_PAYLOAD','A proposal requires 1–100 edits.')
  for (const edit of clean) {
    if (edit?.kind === 'setLine' && exact(edit,['kind','node','field','value']) &&
        isText(edit.node,128) && ['speaker','text'].includes(edit.field) &&
        isText(edit.value,edit.field === 'speaker' ? 64 : 100_000)) continue
    if (edit?.kind === 'connect' && exact(edit,['kind','node','target','optionId']) &&
        isText(edit.node,128) && isText(edit.target,128) &&
        (edit.optionId===undefined || isText(edit.optionId,64))) continue
    throw error('BAD_PAYLOAD','Unsupported or invalid proposal edit.')
  }
  return clean
}

export function createHost({catalog, documents, jobs, changed, settings, tokens = {}, safeMode = false}) {
  const modulesById = new Map()
  const commandOwners = new Map()
  const viewOwners = new Map()
  const listeners = new Set()
  const localSettings = new Map()
  const themeTokens = immutableJSON(tokens)
  let disposed = false
  let serial = 0

  function notify() {
    for (const listener of [changed,...listeners]) {
      try { listener?.() } catch { /* A host observer cannot stop a module operation. */ }
    }
  }

  for (const entry of catalog) {
    const manifest = immutableJSON(validateManifest(entry.manifest))
    if (modulesById.has(manifest.id)) throw error('BAD_MANIFEST','Duplicate module: ' + manifest.id)
    const approved = Array.isArray(entry.approved) ? entry.approved : []
    const item = {
      manifest, load:entry.load, workers:Object.freeze({...entry.workers ?? entry.workerMap}),
      granted:new Set(manifest.capabilities.filter(capability => approved.includes(capability))),
      enabled:entry.enabled !== false, state:'idle', failure:null, timing:null, pending:null, activation:null,
      commands:new Map(), views:new Map(), events:new Set(), findings:[], proposals:new Map(), currentRun:null,
    }
    modulesById.set(manifest.id,item)
    for (const [list,owners] of [[manifest.contributes.commands,commandOwners],[manifest.contributes.views,viewOwners]]) {
      for (const contribution of list) {
        if (owners.has(contribution.id)) throw error('BAD_MANIFEST','Duplicate contribution: ' + contribution.id)
        owners.set(contribution.id,{item,contribution})
      }
    }
  }

  function checkDependencies(item, stack = new Set(), done = new Set()) {
    const id = item.manifest.id
    if (stack.has(id)) throw error('DEPENDENCY_CYCLE','Required dependency cycle at ' + id + '.')
    if (done.has(id)) return
    stack.add(id)
    for (const required of item.manifest.dependencies ?? []) {
      const dependency = modulesById.get(required)
      if (!dependency || !dependency.enabled) throw error('DEPENDENCY_UNAVAILABLE','Required module unavailable: ' + required)
      checkDependencies(dependency,stack,done)
    }
    stack.delete(id)
    done.add(id)
  }

  function getModule(id) {
    const item = modulesById.get(id)
    if (!item) throw error('UNKNOWN_MODULE','Unknown module: '+id)
    return item
  }
  function checkAvailable(item) {
    if (disposed || safeMode || !item.enabled) throw error('DISABLED','Module is disabled: '+item.manifest.id)
  }
  function requireContext(item, activation, capability, ready = false) {
    checkAvailable(item)
    if (!activation || activation !== item.activation || activation.controller.signal.aborted || (ready && item.state !== 'active')) {
      throw error('INACTIVE','Module context is inactive: '+item.manifest.id)
    }
    if (capability && !item.granted.has(capability)) throw error('CAPABILITY_DENIED','Capability unavailable: '+capability)
  }
  function failureInfo(item, cause) {
    item.failure = {code:typeof cause?.code === 'string' ? cause.code : 'MODULE_ERROR',
      message:String(cause?.message ?? cause).slice(0,1000)}
  }
  function cancelRun(item) {
    const tracked = item.currentRun
    item.currentRun = null
    tracked?.controller.abort(abortReason())
    if (tracked) jobs?.cancelOwner(item.manifest.id)
  }
  function stop(item) {
    const prior = item.activation
    item.activation = null
    prior?.controller.abort(abortReason())
    cancelRun(item)
    item.commands.clear()
    item.views.clear()
    item.events.clear()
    item.findings = []
    item.proposals.clear()
    callDisposer(prior?.disposer)
  }
  function callDisposer(disposer) {
    try {
      const result = typeof disposer === 'function' ? disposer() : disposer?.dispose?.()
      if (result?.then) Promise.resolve(result).catch(()=>{})
    } catch { /* A disposer cannot restore a revoked context. */ }
  }
  function disposable(remove) {
    let live = true
    return Object.freeze({dispose() {if (live) {live=false;remove()}}})
  }
  function references(run, snapshot) {
    return run.projectId === snapshot.projectId &&
      run.documentId === snapshot.documentId &&
      run.contentVersion === snapshot.contentVersion
  }
  function readSnapshot() {
    const {projectId,documentId,contentVersion,persistedRevision,graph,sidecars,settings} = documents.snapshot()
    const snapshot = {projectId,documentId,contentVersion,persistedRevision,graph,sidecars}
    if (settings !== undefined) snapshot.settings = settings
    return snapshot
  }
  function documentFingerprint(snapshot) {
    return fingerprint({graph:snapshot.graph,sidecars:snapshot.sidecars,settings:snapshot.settings ?? {}})
  }
  function assertRun(item, run) {
    const tracked = item.currentRun
    const snapshot = readSnapshot()
    if (!tracked?.complete || tracked.run !== run || tracked.signal.aborted ||
        !references(run,snapshot) || documentFingerprint(snapshot)!==run.inputFingerprint) {
      throw error('STALE','Analysis run is stale or was not issued to this module.')
    }
  }
  function setRegistration(item, activation, kind, id, handler) {
    requireContext(item,activation)
    const registry = kind === 'command' ? item.commands : item.views
    const owner = (kind === 'command' ? commandOwners : viewOwners).get(id)
    if (owner?.item !== item || typeof handler !== 'function' || registry.has(id)) {
      throw error('BAD_CONTRIBUTION','Invalid or duplicate ' + kind + ': ' + id)
    }
    registry.set(id,handler)
    return disposable(()=>{if (item.activation===activation && registry.get(id)===handler) registry.delete(id)})
  }
  function settingsKey(key) {
    if (!isText(key,128) || ['__proto__','constructor','prototype'].includes(key)) throw error('BAD_PAYLOAD','Invalid setting key.')
    return key
  }

  function context(item, activation) {
    const check = (capability, ready) => requireContext(item,activation,capability,ready)
    const id = item.manifest.id
    return Object.freeze({
      snapshot() { check('narrative.read'); return immutableJSON(readSnapshot()) },
      selection() { check('narrative.read'); return documents.selection?.() ?? null },
      focus(location) { check('navigation.focus',true); documents.focus(cleanLocation(checkedJSON(location))) },
      registerCommand(key,handler) { return setRegistration(item,activation,'command',key,handler) },
      registerView(key,handler) { return setRegistration(item,activation,'view',key,handler) },
      on(event,listener) {
        check('narrative.read')
        if (event !== 'document.changed' || typeof listener !== 'function') throw error('BAD_PAYLOAD','Unsupported event.')
        item.events.add(listener)
        return disposable(()=>{if (item.activation===activation) item.events.delete(listener)})
      },
      publish(values,run) {
        check('diagnostics.publish',true)
        assertRun(item,run)
        if (!Array.isArray(values) || values.length>500) throw error('BAD_PAYLOAD','A run may publish up to 500 findings.')
        const next = checkedJSON(values).map(cleanFinding)
        item.findings = next.map((finding,index)=>({...finding,id:finding.id ?? run.runId + ':' + index,owner:id,run}))
        notify()
      },
      async run(job,payload,{onProgress,timeout,signal}={}) {
        check('jobs.run',true)
        const moduleURL = Object.hasOwn(item.workers,job) ? item.workers[job] : null
        if (!(item.manifest.jobs ?? []).includes(job) || !moduleURL || !jobs) throw error('JOB_DENIED','Job is absent from the reviewed worker catalog.')
        const input = checkedJSON(payload)
        if (signal !== undefined && !(signal instanceof AbortSignal)) throw error('BAD_PAYLOAD','Expected an AbortSignal.')
        if (timeout !== undefined && (!Number.isInteger(timeout) || timeout<1 || timeout>120_000)) throw error('BAD_PAYLOAD','Invalid timeout.')
        if (onProgress !== undefined && typeof onProgress !== 'function') throw error('BAD_PAYLOAD','Invalid progress listener.')
        signal?.throwIfAborted()
        const snapshot = readSnapshot()
        const inputFingerprint = documentFingerprint(snapshot)
        cancelRun(item)
        item.findings=[]
        item.proposals.clear()
        const controller = new AbortController()
        const run = Object.freeze({moduleId:id,projectId:snapshot.projectId,documentId:snapshot.documentId,
          contentVersion:snapshot.contentVersion,inputFingerprint,runId:id+':'+(++serial)})
        const activeSignal = signal ? AbortSignal.any([controller.signal,signal]) : controller.signal
        const tracked = {run,controller,signal:activeSignal,complete:false}
        item.currentRun = tracked
        activeSignal.addEventListener('abort',()=>{
          if(item.currentRun!==tracked)return
          item.currentRun=null
          item.findings=[]
          item.proposals.clear()
          notify()
        },{once:true})
        notify()
        try {
          const value = await jobs.run({owner:id,moduleURL,payload:input,signal:activeSignal,timeout,
            onProgress:progress=>{
              if (item.currentRun !== tracked || activeSignal.aborted || !onProgress) return
              try { onProgress(checkedJSON(progress)) } catch { /* Progress is advisory. */ }
            }})
          activeSignal.throwIfAborted()
          check('jobs.run',true)
          const current = readSnapshot()
          if (item.currentRun !== tracked || !references(run,current) || documentFingerprint(current)!==run.inputFingerprint) {
            throw error('STALE','Analysis run was superseded.')
          }
          const output = checkedJSON(value)
          tracked.complete=true
          notify()
          return Object.freeze({run,value:output})
        } catch(cause) {
          if (item.currentRun===tracked) {item.currentRun=null;notify()}
          throw cause
        }
      },
      propose(value) {
        check('proposals.create',true)
        if (!exact(value,['run','title','edits']) || !isText(value.title,200)) throw error('BAD_PAYLOAD','Invalid proposal.')
        assertRun(item,value.run)
        if (item.proposals.size>=100) throw error('BAD_PAYLOAD','A run may create up to 100 proposals.')
        const proposal = Object.freeze({id:id+':proposal:'+ ++serial,owner:id,run:value.run,title:value.title,edits:immutableJSON(cleanEdits(value.edits))})
        item.proposals.set(proposal.id,proposal)
        notify()
        return checkedJSON(proposal)
      },
      settings:Object.freeze({
        get(key) {
          check('settings.read')
          key=settingsKey(key)
          const value=settings?.get ? settings.get(id,key) : localSettings.get(id)?.get(key)
          return value===undefined ? null : checkedJSON(value)
        },
        set(key,value) {
          check('settings.write',true)
          key=settingsKey(key)
          const clean=checkedJSON(value)
          if (settings?.set) settings.set(id,key,clean)
          else {
            if (!localSettings.has(id)) localSettings.set(id,new Map())
            localSettings.get(id).set(key,clean)
          }
        }
      }),
      get tokens() { check('theme.read'); return themeTokens }
    })
  }

  async function activate(id) {
    const item=getModule(id)
    checkAvailable(item)
    if (item.state === 'active') return
    if (item.pending) return item.pending
    const started=performance.now()
    const activation={controller:new AbortController()}
    item.activation=activation
    item.state='activating'
    item.failure=null
    const operation=Promise.resolve().then(async()=>{
      try {
        checkDependencies(item)
        for (const dependency of item.manifest.dependencies ?? []) {
          await activate(dependency)
          requireContext(item,activation)
        }
        requireContext(item,activation)
        const implementation=await item.load()
        requireContext(item,activation)
        if (typeof implementation?.activate!=='function') throw error('BAD_MODULE','Module does not export activate().')
        const disposer=await implementation.activate(context(item,activation))
        if (item.activation !== activation) callDisposer(disposer)
        requireContext(item,activation)
        activation.disposer=disposer
        checkDependencies(item)
        item.state='active'
      } catch(cause) {
        if (item.activation===activation) {
          stop(item)
          item.state='failed'
          failureInfo(item,cause)
        }
        throw cause
      } finally {
        if (item.pending===operation) {
          item.pending=null
          item.timing=performance.now()-started
          notify()
        }
      }
    })
    item.pending=operation
    notify()
    return operation
  }

  async function invoke(owners,id,kind) {
    const owner=owners.get(id)
    if (!owner) throw error('UNKNOWN_CONTRIBUTION','Unknown '+kind+': '+id)
    const {item}=owner
    checkAvailable(item)
    const event=(kind==='command'?'onCommand:':'onView:')+id
    if (item.state!=='active' && !item.manifest.activationEvents.includes(event)) {
      throw error('INACTIVE','The contribution has no lazy activation event.')
    }
    await activate(item.manifest.id)
    const activation=item.activation
    requireContext(item,activation,undefined,true)
    const handler=(kind==='command'?item.commands:item.views).get(id)
    if (!handler) throw error('BAD_CONTRIBUTION','Module did not register '+kind+': '+id)
    try {
      const value=await handler()
      requireContext(item,activation,undefined,true)
      const output=value===undefined ? undefined : checkedJSON(value)
      if (kind==='command') notify()
      return output
    } catch(cause) {
      if (item.activation===activation) {failureInfo(item,cause);notify()}
      throw cause
    }
  }
  function cleanView(value,item) {
    if (!exact(value,['text','rows','actions']) || (value.text!==undefined && typeof value.text!=='string') ||
        (value.rows!==undefined && (!Array.isArray(value.rows) || value.rows.length>500)) ||
        (value.actions!==undefined && (!Array.isArray(value.actions) || value.actions.length>40))) throw error('BAD_PAYLOAD','Invalid declarative view.')
    for (const row of value.rows ?? []) {
      if (!exact(row,['label','detail','node','field']) || !isText(row.label,3000) ||
          (row.detail!==undefined && typeof row.detail!=='string') ||
          (row.node!==undefined && !isText(row.node,128)) ||
          (row.field!==undefined && !isText(row.field,128))) throw error('BAD_PAYLOAD','Invalid view row.')
    }
    for (const action of value.actions ?? []) {
      if (!exact(action,['command','title']) || !isText(action.title,200) || commandOwners.get(action.command)?.item!==item) {
        throw error('BAD_PAYLOAD','A view action must refer to an owned command.')
      }
    }
    return value
  }
  function contributions(owners) {
    return [...owners.values()].map(({item,contribution})=>({...contribution,moduleId:item.manifest.id,
      enabled:!disposed&&!safeMode&&item.enabled,state:displayState(item)}))
  }
  function displayState(item) {
    return disposed || safeMode || !item.enabled ? 'disabled' : item.state
  }
  function disable(id) {
    const root=getModule(id)
    root.enabled=false
    const affected=new Set([id])
    let size
    do {
      size=affected.size
      for (const item of modulesById.values()) {
        if (item.manifest.dependencies?.some(dependency=>affected.has(dependency))) affected.add(item.manifest.id)
      }
    } while (affected.size!==size)
    for (const owner of affected) {
      const item=modulesById.get(owner)
      stop(item)
      item.state='idle'
      item.pending=null
    }
    notify()
  }
  function enable(id) {
    const item=getModule(id)
    item.enabled=true
    item.failure=null
    if (item.state==='failed') item.state='idle'
    notify()
  }
  function documentChanged() {
    if (disposed) return
    const snapshot=documents.snapshot()
    for (const item of modulesById.values()) {
      if (item.currentRun && !references(item.currentRun.run,snapshot)) {
        cancelRun(item)
        item.findings=[]
        item.proposals.clear()
      }
      if (item.state==='active' && item.events.size) {
        const activation=item.activation
        for (const listener of [...item.events]) {
          if (!item.events.has(listener) || item.activation!==activation) continue
          try {
            Promise.resolve(listener(immutableJSON({projectId:snapshot.projectId,documentId:snapshot.documentId,
              contentVersion:snapshot.contentVersion}))).catch(cause=>{
              if (item.activation===activation) {failureInfo(item,cause);notify()}
            })
          } catch(cause) {if (item.activation===activation) failureInfo(item,cause)}
        }
      }
    }
    notify()
  }
  function activeRecords(read) {
    const active=[...modulesById.values()].filter(item=>displayState(item)==='active' && item.currentRun?.complete)
    if (!active.length) return []
    const snapshot=documents.snapshot()
    return checkedJSON(active.flatMap(item=>references(item.currentRun.run,snapshot) ? read(item) : []))
  }
  function accept(id) {
    for (const item of modulesById.values()) {
      const proposal=item.proposals.get(id)
      if (!proposal) continue
      requireContext(item,item.activation,'proposals.create',true)
      assertRun(item,proposal.run)
      if (documents.apply(checkedJSON(proposal))!==true) throw error('BAD_PAYLOAD','Editor rejected the proposal.')
      item.proposals.delete(id)
      notify()
      return true
    }
    throw error('STALE','Proposal is unavailable or stale.')
  }

  return Object.freeze({
    modules:()=>[...modulesById.values()].map(item=>({manifest:item.manifest,id:item.manifest.id,name:item.manifest.name,
      version:item.manifest.version,enabled:!disposed&&!safeMode&&item.enabled,state:displayState(item),
      approved:[...item.granted],error:item.failure ? {...item.failure} : null,timing:item.timing})),
    commands:()=>contributions(commandOwners),
    views:()=>contributions(viewOwners),
    execute:id=>invoke(commandOwners,id,'command'),
    async openView(id) {
      const value=await invoke(viewOwners,id,'view')
      return cleanView(value,viewOwners.get(id)?.item)
    },
    activate,disable,enable,documentChanged,
    findings:()=>activeRecords(item=>item.findings),
    proposals:()=>activeRecords(item=>[...item.proposals.values()]),
    accept,
    subscribe(listener) {
      if (typeof listener!=='function') throw error('BAD_PAYLOAD','Expected a host observer.')
      listeners.add(listener)
      return disposable(()=>listeners.delete(listener))
    },
    dispose() {
      if (disposed) return
      disposed=true
      for (const item of modulesById.values()) stop(item)
      notify()
      listeners.clear()
    }
  })
}
