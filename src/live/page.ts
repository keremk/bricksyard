import type { Stage } from '../render/stage.ts'
import type { Project } from '../project/format.ts'
import { Projects,pref } from '../project/store.ts'
import { recognize } from '../project/connected.ts'
import { parse,exportProject } from '../project/transfer.ts'
import { $,escape,number } from '../interface/controls.ts'
import { icon } from '../interface/icons.ts'
import { asset } from '../assets.ts'
import { follow } from './connection.ts'
import { build } from './box.ts'
import { report,inspect,framing } from './check.ts'
import type { Design,Report } from './design.ts'
import './page.css'

export const liveShell=`
  <header id="live-top">
    <a class="brand" href="./" aria-label="Bricks Yard home"><img src="${asset('mark.svg')}" alt="">Bricks Yard</a>
    <div class="rule"></div><h1 id="live-title">Private preview</h1>
    <div class="spacer"></div><span id="live-state" role="status">Connecting</span>
  </header>
  <section id="stage" class="live-stage" aria-label="Live preview">
    <canvas id="workbench" aria-label="Drag to orbit the model and scroll to zoom"></canvas>
    <div id="loading">Opening the workshop…</div>
    <div class="live-tools surface">
      <button class="icon" id="live-reset" aria-label="Fit view">${icon('home',18)}</button>
      <button class="icon" id="live-light" aria-label="Change lighting">${icon('sun',19)}</button>
      <button class="icon" id="live-plus" aria-label="Zoom in">${icon('add',18)}</button>
      <button class="icon" id="live-minus" aria-label="Zoom out">${icon('minus',18)}</button>
    </div>
    <div id="live-wait"><div>${icon('idea',32)}</div><h2>Opening your project</h2><p>Keep this page open while you chat.</p></div>
    <aside id="live-legend" hidden></aside>
  </section>
  <footer id="live-bottom">
    <div id="live-copy"><small id="live-chapter">Design with AI</small>
      <strong id="live-message" aria-live="polite">Connecting to the workshop…</strong><p id="live-note"></p></div>
    <div id="live-count"></div><div id="live-actions" hidden>
      <button class="outline" id="live-download">${icon('save',17)} Save file</button>
      <button class="primary" id="live-explore">Explore set ${icon('right',17)}</button>
    </div>
  </footer>`

export function livePage(link:{id:string;key:string},stage:Stage,store:Projects) {
  let current:Design|undefined,model:Project|undefined,finding:Report|undefined,level=0,hasScene=false
  const wait=$('#live-wait'),actions=$('#live-actions'),legend=$('#live-legend'),chapter=$('#live-chapter')
  const note=$('#live-note'),message=$('#live-message'),count=$('#live-count'),state=$('#live-state')
  stage.grid(0)
  stage.show([])
  $('#loading').hidden=true
  $('#live-reset').onclick=()=>stage.fit()
  $('#live-plus').onclick=()=>stage.nav.magnify(1.25)
  $('#live-minus').onclick=()=>stage.nav.magnify(.8)
  $('#live-light').onclick=()=>{
    level=(level+1)%3
    stage.lightAt((['day','dusk','studio'] as const)[level])
    $('#live-light').innerHTML=icon((['sun','moon','lamp'] as const)[level],19)
  }
  $('#live-download').onclick=()=>{if(model)exportProject(model)}
  $('#live-explore').onclick=()=>{
    if(!model)return
    if(!store.canSave){exportProject(model);return}
    location.assign('./?set='+model.id)
  }
  const waiting=(title:string,subtitle:string)=>{
    wait.hidden=false
    $('h2',wait).textContent=title
    $('p',wait).textContent=subtitle
  }
  async function render(draft:Design,signal:AbortSignal){
    const previous=current
    if(draft.by&&draft.by!==previous?.by)recognize(draft.by)
    current=draft
    const {phase,target,title,about,layout}=draft
    document.title=title+' · Bricks Yard'
    $('#live-title').textContent=title
    chapter.textContent=({brief:'Your brief',layout:'Layout preview',building:'Building',finished:'Built'})[phase]+' · Revision '+draft.revision
    chapter.classList.remove('issue')
    message.textContent=about
    count.textContent=number(target)+' piece target'
    actions.hidden=legend.hidden=true
    note.textContent='Keep this page open and continue in your chat.'
    finding=undefined
    model=undefined
    if(phase==='brief'&&!draft.seed){
      waiting('Waiting for your first layout','Your design will appear here as you chat with your agent.')
      return
    }
    if(layout&&(phase==='layout'||phase==='building'&&!Object.keys(draft.files).length&&!draft.seed)){
      stage.propose(layout)
      wait.hidden=true
      hasScene=true
      note.textContent=phase==='layout'?'This is a scale sketch. Approve it or describe changes in chat.':'Your agent will add the first pieces here.'
      legend.innerHTML=`<h3>${layout.width} × ${layout.depth} studs</h3><span>${(layout.width*.8).toFixed(1)} × ${(layout.depth*.8).toFixed(1)} cm</span>`+
        layout.blocks.map(b=>`<p><i style="background:${b.color}"></i>${escape(b.name)}</p>`).join('')+
        (layout.features?.length?'<h3>Details to match</h3>'+layout.features.map(f=>`<p class="detail"><b>${escape(f.name)}</b>${escape(f.build)}</p>`).join(''):'')
      legend.hidden=false
      return
    }
    try{
      const checked=draft.seed?parse(draft.seed):undefined
      const next=await build({...draft,seed:checked},signal)
      if(signal.aborted)return
      const result=report(next,draft.policy)
      if(phase==='finished'&&!result.ok)throw Error('The saved build did not pass this browser’s checks. '+result.notes[0])
      finding=result
      model=next
      if(!next.pieces.length){
        if(layout)stage.propose(layout)
        else stage.show([])
        hasScene=!!layout
        note.textContent='Preparing the construction files.'
        if(!hasScene)waiting('Waiting for the first section','Your agent can add pieces from the chat.')
        return
      }
      wait.hidden=true
      hasScene=true
      stage.show(next.pieces)
      if(!stage.nav.touched||previous?.phase==='layout'||previous?.phase==='brief')stage.fit()
      count.innerHTML=`<b>${number(result.count)}</b> / ${number(target)} pieces`
      if(phase==='brief'){
        message.textContent='Your existing set is ready.'
        note.textContent='Describe the changes in your chat. Your original stays in My sets.'
      }else if(phase==='finished'){
        const storageKey='live.'+draft.id+'.'+draft.revision
        const local=store.find(pref.get(storageKey)??'')
        if(local?.revision===0)next.id=local.id
        else{
          await store.keep(next)
          pref.set(storageKey,next.id)
        }
        if(signal.aborted)return
        note.textContent=store.canSave?'Saved in My sets. Open the set to explore, edit or start building.':'Browser storage is unavailable. Save a project file to keep this set.'
        actions.hidden=false
        $('#live-explore').hidden=!store.canSave
      }else{
        note.textContent=result.groups>1?result.groups+' groups so far. The build is in progress.':
          (result.sectionCount??result.sections.length)+' sections · '+number(result.lots)+' unique parts and colors · Continue in chat.'
      }
      if(import.meta.env.DEV&&location.search.includes('review'))Object.assign(window,{preview:next,lastReport:result})
    }catch(error){
      if(signal.aborted)return
      chapter.textContent='Needs a correction · Revision '+draft.revision
      chapter.classList.add('issue')
      message.textContent='Your agent can repair this section.'
      note.textContent=(error as Error).message.split('\n')[0]
      if(!hasScene)waiting('The first section needs a fix','Continue in chat. Your agent can request the construction report.')
      throw error
    }
  }
  follow(link,{
    state(value){
      state.dataset.state=value
      state.textContent=({connecting:'Connecting',online:'Live',offline:'Reconnecting',expired:'Expired',refused:'Invalid link'})[value]
      if(value==='expired'||value==='refused'){
        message.textContent=value==='expired'?'This online draft has expired.':'This link is incomplete or invalid.'
        note.textContent='Open My sets for saved builds or ask your agent for the complete private link.'
        if(!hasScene)waiting(message.textContent,note.textContent)
      }
    },
    change:render,
    ask(request){
      if(!current)return {error:'Waiting for the first layout.'}
      if(request.kind==='look'){
        if(!hasScene)return {error:'There is no model yet. Propose a layout or write the foundation.'}
        const {camera,part,name}=framing(model,request)
        return {picture:stage.inspectModel(camera,part),text:[current.title,current.phase,'revision '+current.revision,name].join(' · ')}
      }
      if(!model||!finding)return {error:'Composition only. Start the build and write an assembly first.'}
      if(request.kind==='check')return {report:finding}
      return inspect(model,request)
    }
  })
}
