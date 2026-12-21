import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fromTemplate,templates} from '../src/renaissance/hub.mjs'
import {validate} from '../src/domain/validate.mjs'
import {runtimeText} from '../src/domain/project.mjs'

test('all project templates are playable and keep fixture metadata outside engine export',()=>{
  assert.equal(templates.length,4)
  for (const template of templates) {
    const project=fromTemplate(template.id,'Ví dụ')
    assert.equal(project.title,'Ví dụ')
    assert.equal(validate(project.graph).issues.filter(issue=>issue.severity==='error').length,0)
    const raw=JSON.parse(runtimeText(project))
    assert.deepEqual(raw,project.graph)
    assert.deepEqual(Object.keys(raw),['schema','seed','assets','entry','nodes'])
    if(template.id==='psychological')assert.equal(project.editorial[0].type,'Character')
  }
  assert.throws(()=>fromTemplate('constructor','Bad'))
})


test('every theme meets 4.5:1 for representative text surfaces',async()=>{
  const css=await readFile(new URL('../src/renaissance.css',import.meta.url),'utf8')
  const map=body=>Object.fromEntries([...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})(?![0-9a-f])/gi)].map(([,key,value])=>[key,value]))
  const base=map(css.match(/:root\s*\{([^}]+)/)[1])
  function luminance(hex){
    const channels=hex.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255)
    return channels.map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4)
      .reduce((total,value,index)=>total+value*[.2126,.7152,.0722][index],0)
  }
  for(const theme of ['vesper','parchment','obsidian','summer','relief','dusk']){
    const variant=theme==='vesper'?{}:map(css.match(new RegExp('data-theme='+theme+'\\]\\s*\\{([^}]+)'))[1])
    const token={...base,...variant}
    for(const [fg,bg] of [['ink','base'],['muted','panel'],['accent-ink','rose'],['ink','node-background'],['gold','panel'],
      ['ink','node-choice'],['ink','node-end'],['ink','rose-bg'],['muted','base'],['error','panel'],['ink','layer'],['muted','layer'],['gold','node-choice'],['error','layer']]){
      const pair=[luminance(token[fg]),luminance(token[bg])].sort((a,b)=>b-a)
      assert.ok((pair[0]+.05)/(pair[1]+.05)>=4.5,theme+': '+fg+'/'+bg+' '+((pair[0]+.05)/(pair[1]+.05)).toFixed(2))
    }
  }
})
