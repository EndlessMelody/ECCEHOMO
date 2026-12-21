/** SCRIPTORIUM Extension SDK v1. Dependency-free public boundary. */
export const apiVersion = 1
export const capabilities = Object.freeze([
  'narrative.read','navigation.focus','diagnostics.publish','jobs.run',
  'proposals.create','settings.read','settings.write','theme.read'
])
export const docks = Object.freeze(['left','center','right','bottom'])
export class SDKError extends Error {
  constructor(code,message) {
    super(message)
    this.name='SDKError'
    this.code=code
  }
}
const fail = (message,code='BAD_PAYLOAD') => {throw new SDKError(code,message)}
const idPattern = /^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)+$/
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[\da-zA-Z.-]+)?(?:\+[\da-zA-Z.-]+)?$/
const exact = (object,allowed) => object && typeof object==='object' && !Array.isArray(object) && Object.keys(object).every(key=>allowed.includes(key))
const short = (value,max) => typeof value==='string' && value.trim().length>0 && value.length<=max
const properId = value => short(value,128) && idPattern.test(value)
const unique = values => new Set(values).size===values.length

export function checkedJSON(value) {
  const active=new Set()
  let count=0
  let size=0
  function copy(item,depth) {
    if (++count>450000 || depth>100) fail('JSON payload exceeds depth or item limits.')
    if (item===null || typeof item==='boolean') return item
    if (typeof item==='number' && Number.isFinite(item)) return item===0?0:item
    if (typeof item==='string') {
      size+=item.length
      if(size>16000000)fail('JSON string budget exceeded.')
      return item
    }
    if (!item || typeof item!=='object' || active.has(item)) fail('Expected acyclic JSON data.')
    const proto=Object.getPrototypeOf(item)
    if (!Array.isArray(item) && proto!==Object.prototype && proto!==null) fail('Expected a plain JSON record.')
    if (Object.getOwnPropertySymbols(item).length) fail('Symbol fields are unsupported.')
    active.add(item)
    let output
    if(Array.isArray(item)) {
      if(item.length>450000 || Object.keys(item).length!==item.length)fail('Invalid JSON array.')
      output=Array.from({length:item.length},(_,index)=>{
        const descriptor=Object.getOwnPropertyDescriptor(item,String(index))
        if (!descriptor || !Object.hasOwn(descriptor,'value')) fail('Expected dense data array.')
        return copy(descriptor.value,depth+1)
      })
    } else {
      const entries=Object.keys(item).map(key=>{
        const descriptor=Object.getOwnPropertyDescriptor(item,key)
        if (!Object.hasOwn(descriptor,'value')) fail('Accessor fields are unsupported.')
        size+=key.length
        if(size>16000000)fail('JSON key budget exceeded.')
        return [key,copy(descriptor.value,depth+1)]
      })
      output=Object.fromEntries(entries)
    }
    active.delete(item)
    return output
  }
  return copy(value,0)
}

export function immutableJSON(value) {
  const json=checkedJSON(value)
  function freeze(item) {
    if(item && typeof item==='object') {
      for(const child of Object.values(item))freeze(child)
      Object.freeze(item)
    }
    return item
  }
  return freeze(json)
}

export function canonicalJSON(value) {
  function render(item) {
    if(Array.isArray(item)) return '['+item.map(render).join(',')+']'
    if(item && typeof item==='object') return '{'+Object.keys(item).sort().map(key=>JSON.stringify(key)+':'+render(item[key])).join(',')+'}'
    return JSON.stringify(item)
  }
  return render(checkedJSON(value))
}

export function fingerprint(value) {
  const canonical=canonicalJSON(value)
  let a=0x811c9dc5,b=0x85ebca6b
  for(let i=0;i<canonical.length;i++) {
    const unit=canonical.charCodeAt(i)
    a=Math.imul(a^unit,0x01000193)
    b=Math.imul(b^unit,0xc2b2ae35)
  }
  return 'v1-'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')+'-'+canonical.length
}

export function validateManifest(input) {
  const data=checkedJSON(input)
  if (!exact(data,['id','name','version','apiVersion','activationEvents','capabilities','contributes','dependencies','optionalDependencies','jobs'])) fail('Invalid manifest shape.','BAD_MANIFEST')
  if(data.apiVersion!==apiVersion)fail('Extension API major is unsupported.','API_VERSION')
  if(!properId(data.id)||!short(data.name,120)||!short(data.version,80)||!versionPattern.test(data.version)) fail('Invalid extension ID, name or semantic version.','BAD_MANIFEST')
  if(!Array.isArray(data.capabilities)||!unique(data.capabilities)||data.capabilities.some(item=>!capabilities.includes(item))) fail('Unknown or duplicate capability.','CAPABILITY')
  const validList=(list,predicate,max=64)=>Array.isArray(list)&&list.length<=max&&unique(list)&&list.every(predicate)
  const {contributes}=data
  if(!exact(contributes,['commands','views']))fail('Invalid contribution block.','BAD_MANIFEST')
  const registered=[['commands','onCommand:'],['views','onView:']]
  const events=new Set()
  for(const [group,prefix] of registered) {
    const items=contributes[group]
    const view=group==='views'
    if(!Array.isArray(items)||items.length>40)fail('Invalid '+group+' list.','BAD_MANIFEST')
    const names=new Set()
    for(const item of items) {
      if(!exact(item,view?['id','title','dock']:['id','title'])||!properId(item.id)||!item.id.startsWith(data.id+'.')||!short(item.title,120)||(view&&!docks.includes(item.dock))) fail('Invalid '+group+' contribution.','BAD_MANIFEST')
      if(names.has(item.id))fail('Duplicate '+group+' ID: '+item.id,'DUPLICATE_ID')
      names.add(item.id)
      events.add(prefix+item.id)
    }
  }
  if(!validList(data.activationEvents,event=>events.has(event),80))fail('Activation event must match a contribution.','BAD_MANIFEST')
  for(const field of ['dependencies','optionalDependencies']) if(data[field]!==undefined&&!validList(data[field],properId))fail('Invalid dependency list.','BAD_MANIFEST')
  if(data.jobs!==undefined&&!validList(data.jobs,id=>short(id,64)&&/^[a-z][a-zA-Z0-9]*$/.test(id)))fail('Invalid worker job names.','BAD_MANIFEST')
  if(data.jobs?.length&&!data.capabilities.includes('jobs.run'))fail('Worker jobs require jobs.run.','CAPABILITY')
  return data
}

export function defineExtension(activate) {
  if(typeof activate!=='function')fail('Extension activate must be a function.')
  return activate
}

export function serveJob(handler,endpoint=globalThis) {
  if(typeof handler!=='function'||typeof endpoint.postMessage!=='function'||typeof endpoint.addEventListener!=='function')fail('Worker endpoint unavailable.')
  let used=false
  const receive=async ({data})=>{
    if(used||data?.v!==1||typeof data.id!=='string')return
    used=true
    const id=data.id
    const reply=(type,value)=>endpoint.postMessage({v:1,id,type,value})
    try {
      const result=await handler(checkedJSON(data.payload),value=>{
        if(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1)reply('progress',value)
      })
      reply('result',checkedJSON(result))
    } catch(error) {
      reply('error',String(error?.message??error).slice(0,500))
    }
  }
  endpoint.addEventListener('message',receive)
  return {dispose:()=>endpoint.removeEventListener('message',receive)}
}
