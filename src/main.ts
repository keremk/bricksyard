import { Stage } from './render/stage.ts'
import { Molds } from './render/molds.ts'
import { sampleOf,starter } from './sets/samples.ts'
import { Projects } from './project/store.ts'
import { embeddedProject } from './project/portable.ts'
import { Desk } from './interface/desk.ts'
import { workspace } from './interface/workspace.ts'
import { $,usePortraits } from './interface/controls.ts'
import { portraits } from './render/photographer.ts'
import './interface/app.css'
import './interface/panels.css'
import './interface/buying.css'
import { draftLink } from './live/connection.ts'
import { home,homeShell } from './start/home.ts'

async function start(){
  const params=new URLSearchParams(location.search)
  if(params.has('privacy')){
    const {privacy}=await import('./analytics/privacy.ts')
    return privacy()
  }
  const link=draftLink()
  const included=embeddedProject()
  const front=!link&&!included&&location.protocol!=='file:'&&!location.hash.startsWith('#design=')&&
    !['sample','set','edit','editor','new','sets','view','instructions','bag','step','buy','parts','part','place','assist','workshop'].some(key=>params.has(key))
  // Pasting a preview link into a tab already showing this domain can change
  // only the fragment. Reopen the right view and leave the old room cleanly.
  window.addEventListener('hashchange',()=>{
    if(link||draftLink()||front&&location.hash.startsWith('#design='))location.reload()
  })
  const live=link?await import('./live/page.ts'):undefined
  $('#app').innerHTML=live?.liveShell??(front?homeShell:workspace)
  const canvas=$<HTMLCanvasElement>('#workbench')
  const store=new Projects()
  // The landing page needs the example, not every saved model. Read them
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
  const sample=sampleOf(params.get('sample'))
  if(sample)model=sample.make()
  model??=starter.make()
  usePortraits(portraits(molds))
  const desk=new Desk(model,stage,store)
  desk.startAt(params)
  if(import.meta.env.DEV&&new URLSearchParams(location.search).has('review'))Object.assign(window,{stage,desk})
  requestAnimationFrame(()=>{$('#loading').hidden=true})
}
start().catch(e=>{
  console.error(e)
  if(!document.getElementById('loading'))$('#app').innerHTML='<div id="loading"></div>'
  $('#loading').innerHTML='<b>Couldn’t load the workbench</b><span>Check WebGL 2 and reload the page.</span><button type="button" class="outline" id="retry">Try again</button>'
  $('#retry').onclick=()=>location.reload()
})
