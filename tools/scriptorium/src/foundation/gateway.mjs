import {SDKError,immutableJSON,checkedJSON} from '../sdk/index.mjs'

/** Only reviewed providers selected by explicit host intent can receive a scoped document. */
export function createAgentGateway(providers={}) {
  const reviewed=new Map(Object.entries(providers))
  return {
    async run(id,request,{signal,onProgress}={}) {
      const provider=reviewed.get(id)
      if(!provider)throw new SDKError('UNAVAILABLE','No approved analysis provider is available.')
      signal?.throwIfAborted()
      const scope=immutableJSON(request)
      if(scope.intent!=='reviewLine'||typeof scope.location?.node!=='string'||typeof scope.line?.text!=='string')throw new SDKError('BAD_PAYLOAD','Invalid analysis scope.')
      const result=await provider(scope,{signal,onProgress})
      signal?.throwIfAborted()
      return checkedJSON(result)
    }
  }
}

export async function offlineFixture(request,{signal,onProgress}) {
  signal?.throwIfAborted()
  onProgress?.(.5)
  const text=request.line.text
  const candidate=text.split('\n').map(line=>line.replace(/[ \t]+$/u,'')).join('\n')
  return {source:'offline-fixture',edits:candidate&&candidate!==text?[{kind:'setLine',node:request.location.node,field:'text',value:candidate}]:[]}
}
