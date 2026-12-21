export const reviewManifest = {
  id:'scriptorium.reviewFixture',name:'Try offline proposal',version:'0.1.0',apiVersion:1,
  activationEvents:['onCommand:scriptorium.reviewFixture.run'],capabilities:['narrative.read','jobs.run','proposals.create'],
  jobs:['reviewLine'],contributes:{commands:[{id:'scriptorium.reviewFixture.run',title:'Try offline proposal'}],views:[]}
}
