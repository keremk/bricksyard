import type { Stage } from '../render/stage.ts'
import { Projects } from '../project/store.ts'
import { exportProject,parse } from '../project/transfer.ts'
import { blank,designFormat,type Project } from '../project/format.ts'
import { quantity } from '../project/draft.ts'
import { isSample,samples,setLink } from '../sets/samples.ts'
import { asset } from '../assets.ts'
import { $,closeDialog,dialogOpen,escape,modal,number,openDialog } from '../interface/controls.ts'
import { projects } from '../interface/collection.ts'
import { settings } from '../interface/projects.ts'
import { icon } from '../interface/icons.ts'
import { themeButton,themes } from '../interface/theme.ts'
import { designWithAI } from './design.ts'
import './home.css'

export const homeShell=`<section class="start" id="start">
  <div id="stage"><canvas id="workbench" aria-label="Interactive example. Drag to orbit and scroll to zoom." tabindex="0"></canvas></div>
  <div class="start-copy">
    <h1>Build your own<br><span>brick set.</span></h1>
    <p>Describe a scene or share a photo in your AI app. Get a 3D model, step-by-step instructions and a list of real bricks.</p>
    <div class="start-actions">
      <button id="design" class="primary">${icon('idea',22)} Design with AI</button>
      <button id="blank">Start from scratch ${icon('right',17)}</button>
    </div>
  </div>
  <header class="start-top">
    <a class="brand" href="./"><img src="${asset('mark.svg')}" alt="">Bricks Yard</a>
    <div class="spacer"></div>
    <button id="how">How it works</button>
    <button id="my-sets">${icon('folder',19)} My sets</button>
    ${themeButton}
  </header>
  <div id="start-frame"></div>
  <div class="start-bottom">
    <div class="showcase-switch">
      <button id="previous-sample" class="icon" aria-label="Previous example">${icon('left',19)}</button>
      <div aria-live="polite">
        <h2 id="sample-name"></h2>
        <p id="sample-label"></p>
      </div>
      <button id="next-sample" class="icon" aria-label="Next example">${icon('right',19)}</button>
    </div>
    <button id="open-set" class="dark">Open set ${icon('right',18)}</button>
  </div>
  <div class="start-view">
    <button id="reset-camera" title="Reset view" aria-label="Reset view">${icon('orbit',21)}</button>
  </div>
  <div class="start-hint">${icon('orbit',19)} Drag to rotate <i></i> Scroll to zoom</div>
  <div id="loading"><img src="${asset('mark.svg')}" alt=""><span>Preparing the set…</span></div>
  <input type="file" id="home-file" accept="application/json,.json" hidden>
</section>${modal}`

export function home(stage:Stage,store:Projects,params:URLSearchParams){
  document.title='Bricks Yard · Design your own brick set'
  let index=Math.max(0,samples.findIndex(s=>s.id===params.get('show')))
  const show=()=>{
    const sample=samples[index],model=sample.make()
    $('#sample-name').textContent=sample.name
    $('#sample-label').textContent=sample.label+' · '+number(quantity(model))+' pieces'
    stage.show(model.pieces)
    stage.fit()
  }
  const manual=()=>{
    settings(undefined,(name,target,limit,pieces)=>{
      if(!name)return 'Give this set a name.'
      if(limit&&pieces.length>target)return 'Raise the piece limit or choose a smaller base.'
      const p=blank(name,target)
      p.limit=limit
      p.pieces=pieces
      if(pieces.length)p.stages.unshift('Base')
      void openSaved(p)
      return ''
    },false,stage.molds)
  }
  async function openSaved(p:Project){
    await store.keep(p)
    if(!store.canSave){
      // A file download still works if browser storage is disabled.
      exportProject(p)
      openDialog('Local storage unavailable','<p>We downloaded your set. Open the project file from the editor to continue in this tab.</p><div class="actions"><a href="?edit">Open editor</a></div>')
    }else location.assign(setLink(p.id))
  }
  const create=()=>designWithAI()
  let reading=false
  const collection=async()=>{
    if(reading)return
    reading=true
    try{
      if(store.canSave){
        const latest=new Projects()
        await latest.restore()
        if(latest.canSave)store=latest
      }
      projects(store,undefined,stage.molds)
    }finally{reading=false}
  }
  stage.grid(0)
  stage.nav.showcase=$('#start-frame')
  stage.nav.controls.zoomToCursor=false
  show()
  const toggleTheme=themes(theme=>stage.lightAt(theme==='dark'?'dusk':'day'))
  // The final font may wrap a line on narrow screens. Reframe the model
  // below the actual controls once the font is ready.
  void document.fonts.ready.then(()=>{if(!stage.nav.touched)stage.fit()})
  $('#loading').hidden=true
  $('#reset-camera').onclick=()=>stage.fit()
  $('#design').onclick=create
  $('#blank').onclick=manual
  $('#my-sets').onclick=collection
  $('#open-set').onclick=()=>location.assign(setLink(samples[index].key))
  function change(delta:number){index=(index+samples.length+delta)%samples.length;show()}
  $('#previous-sample').onclick=()=>change(-1)
  $('#next-sample').onclick=()=>change(1)
  $('#how').onclick=()=>{
    openDialog('How it works',`<div class="intro-steps">
      <section>${icon('idea',23)}<div><h3>Describe your idea</h3><p>Pick your AI app and connect Bricks Yard once. Send your request in the conversation and attach a sketch or photo if you like.</p></div></section>
      <section>${icon('cube',23)}<div><h3>Approve the layout</h3><p>Your agent shares a private 3D preview. Leave the tab open. Ask for changes in chat, then approve the arrangement when it feels right.</p></div></section>
      <section>${icon('brick',23)}<div><h3>Watch it come together</h3><p>Your agent builds section by section and checks the pieces, connections and building order. Open the finished set to edit it, or describe the next change.</p></div></section>
      <section>${icon('book',23)}<div><h3>Build it for real</h3><p>Open Buy bricks to compare stores, check every part on the model and replace what you can’t get. Then follow the interactive instructions.</p></div></section>
      <small>Saved sets stay in this browser. Live drafts expire after 30 days without changes. This independent project is unaffiliated with the LEGO Group.</small>
      <div class="actions"><button id="begin-design" class="primary">Design with AI ${icon('right',16)}</button></div>
    </div>`,'intro')
    $('#begin-design').onclick=create
  }
  const upload=$<HTMLInputElement>('#home-file')
  upload.onchange=async()=>{
    const file=upload.files?.[0]
    upload.value=''
    if(!file)return
    try{
      if(file.size>5_000_000)throw Error('Choose a project file smaller than 5 MB.')
      const data=JSON.parse(await file.text())
      if(data?.format===designFormat){
        const {assist}=await import('../interface/assist.ts')
        await assist({materials:stage.molds,target:2500,data,blocked:()=>'',open:p=>void openSaved(p)})
      }else await openSaved(parse(data))
    }catch{openDialog('Couldn’t open this file','<p>Choose a project file from Bricks Yard or a design file from your AI assistant.</p><div class="actions"><button data-action="import" class="outline">Choose a file</button></div>')}
  }
  $('#dialog').addEventListener('click',e=>{
    const d=(e.target as HTMLElement).closest<HTMLElement>('button')?.dataset
    if(!d)return
    if(d.action==='close')closeDialog()
    if(d.action==='assist'||d.action==='design')create()
    if(d.action==='new')manual()
    if(d.action==='open')collection()
    if(d.action==='import')upload.click()
    if(d.load&&(isSample({id:d.load})||store.find(d.load)))location.assign(setLink(d.load))
    if(d.recovery!==undefined)exportProject(store.recovery[Number(d.recovery)])
    if(d.erase){
      const p=store.find(d.erase)
      if(!p)return
      openDialog('Delete this set?',`<p>Remove <strong>${escape(p.name)}</strong> from this browser? This cannot be undone.</p>
        <div class="actions"><button class="soft" data-action="open">Cancel</button><button class="primary" id="erase-set">Delete set</button></div>`)
      $('#erase-set').onclick=async()=>{await store.erase(p.id);collection()}
    }
  })
  document.addEventListener('keydown',e=>{
    if(dialogOpen()||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.key==='ArrowRight')change(1)
    if(e.key==='ArrowLeft')change(-1)
    if(e.key.toLowerCase()==='l')toggleTheme()
    if(e.key.toLowerCase()==='f')stage.fit()
  })
  if(params.has('design'))create()
  if(params.has('library'))collection()
}
