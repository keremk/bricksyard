import { Stage } from './render/stage.ts'
import { Molds } from './render/molds.ts'
import { alderwick } from './sets/alderwick.ts'
import { Projects } from './project/store.ts'
import { embeddedProject } from './project/portable.ts'
import { Desk } from './interface/desk.ts'
import { workspace } from './interface/workspace.ts'
import { $,usePortraits } from './interface/controls.ts'
import { portraits } from './render/photographer.ts'
import './interface/app.css'
import './interface/panels.css'
import './interface/explore.css'
import { draftLink } from './live/connection.ts'
import { home,homeShell,samples } from './start/home.ts'

async function start(){
  const params=new URLSearchParams(location.search)
  const link=draftLink()
  const included=embeddedProject()
  const front=!link&&!included&&location.protocol!=='file:'&&!location.hash.startsWith('#design=')&&
    !['sample','set','edit','editor','new','sets','view','instructions','bag','step','parts','part','place','assist','workshop'].some(key=>params.has(key))
  // Pasting a preview link into a tab already showing this domain can change
  // only the fragment. Reopen the right view and leave the old room cleanly.
  window.addEventListener('hashchange',()=>{
    if(link||draftLink()||front&&location.hash.startsWith('#design='))location.reload()
  })
  const live=link?await import('./live/page.ts'):undefined
  $('#app').innerHTML=live?.liveShell??(front?homeShell:workspace)
  const canvas=$<HTMLCanvasElement>('#workbench')
  const store=new Projects()
  // The landing page needs the example, not every saved model. Read My sets
  // on demand so drafts finished in a different tab also appear immediately.
  const [molds,restored]=await Promise.all([new Molds().ready(),front?undefined:store.restore()])
  const stage=new Stage(canvas,molds)
  if(import.meta.env.DEV&&params.has('review'))Object.assign(window,{stage,store})
  if(link&&live)return live.livePage(link,stage,store)
  if(front)return home(stage,store,params)
  let model=store.find(params.get('set')??'')??restored
  if(included){
    model=store.find(included.id)??included
    if(!params.size&&!location.hash)params.set('instructions','')
  }
  const selected=samples.find(s=>s.id===params.get('sample'))
  if(selected){
    const sample=selected.make()
    // Reuse a pristine copy. Editing or renaming it never overwrites an
    // existing project when another link to the original sample is opened.
    const signature=JSON.stringify(sample.pieces.map(p=>[p.id,p.item,p.x,p.z,p.y,p.r,p.stage,p.lit]))
    model=store.list().find(({model:m})=>m.revision===0&&m.name===sample.name&&m.target===sample.target&&
      !m.limit&&JSON.stringify(m.shots)===JSON.stringify(sample.shots)&&JSON.stringify(m.stages)===JSON.stringify(sample.stages)&&
      JSON.stringify(m.pieces.map(p=>[p.id,p.item,p.x,p.z,p.y,p.r,p.stage,p.lit]))===signature)?.model??sample
  }
  model??=alderwick()
  usePortraits(portraits(molds))
  const desk=new Desk(model,stage,store)
  desk.startAt(params)
  // Reload should reopen the last edit, even after following a sample link.
  const actions=['light','new','sets','view','instructions','bag','step','parts','part','place','assist']
  if(actions.some(key=>params.has(key))){
    const clean=new URL(location.href)
    for(const key of actions)clean.searchParams.delete(key)
    if(!clean.searchParams.has('sample')&&!included){
      clean.searchParams.set('set',model.id)
      if(!params.has('set'))clean.searchParams.set('edit','')
    }
    try{history.replaceState(null,'',clean)}catch{/* Some file URL viewers disallow this. */}
  }
  if(import.meta.env.DEV&&new URLSearchParams(location.search).has('review'))Object.assign(window,{stage,desk})
  requestAnimationFrame(()=>{$('#loading').hidden=true})
}
start().catch(e=>{
  console.error(e)
  if(!document.getElementById('loading'))$('#app').innerHTML='<div id="loading"></div>'
  $('#loading').innerHTML='<b>Couldn’t load the workbench</b><span>Check WebGL 2 and reload the page.</span><button type="button" class="outline" id="retry">Try again</button>'
  $('#retry').onclick=()=>location.reload()
})
