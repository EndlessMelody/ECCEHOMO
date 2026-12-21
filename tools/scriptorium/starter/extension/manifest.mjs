import {validateManifest} from '../sdk/index.mjs'
export const manifest=validateManifest({
  id:'starter.outline',name:'Sample outline',version:'0.1.0',apiVersion:1,
  activationEvents:['onCommand:starter.outline.show','onView:starter.outline.panel'],
  capabilities:['narrative.read','navigation.focus'],
  contributes:{commands:[{id:'starter.outline.show',title:'Sample outline'}],
    views:[{id:'starter.outline.panel',title:'Sample outline',dock:'right'}]}
})
