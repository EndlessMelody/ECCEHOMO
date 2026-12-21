export const routeManifest = {
  id:'scriptorium.routeProbe',name:'Analyze routes',version:'0.1.0',apiVersion:1,
  activationEvents:['onCommand:scriptorium.routeProbe.run','onView:scriptorium.routeProbe.results'],
  capabilities:['narrative.read','navigation.focus','diagnostics.publish','jobs.run'],
  jobs:['analyze'],
  contributes:{
    commands:[{id:'scriptorium.routeProbe.run',title:'Analyze routes'},{id:'scriptorium.routeProbe.cancel',title:'Cancel route analysis'}],
    views:[{id:'scriptorium.routeProbe.results',title:'Route analysis results',dock:'bottom'}]
  }
}
