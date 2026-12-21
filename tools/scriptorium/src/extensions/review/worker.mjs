import {serveJob} from '../../sdk/index.mjs'
import {createAgentGateway,offlineFixture} from '../../foundation/gateway.mjs'
const gateway=createAgentGateway({fixture:offlineFixture})
serveJob((request,onProgress)=>gateway.run('fixture',request,{onProgress}))
