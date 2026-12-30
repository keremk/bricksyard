import type { Stage } from '../render/stage.ts'
import type { Piece,Project } from '../project/format.ts'
import { Projects,pref } from '../project/store.ts'
import { recognize } from '../project/connected.ts'
import { parse,exportProject } from '../project/transfer.ts'
import { sampleOf } from '../sets/samples.ts'
import { apps,appOf,online } from '../start/apps.ts'
import { connectApp } from '../start/design.ts'
import { keepLaunch,launchOf,openBeside } from '../start/launch.ts'
import { $,escape,modal,number } from '../interface/controls.ts'
import { icon } from '../interface/icons.ts'
import { themeButton,themes } from '../interface/theme.ts'
import { asset } from '../assets.ts'
import { track,trackPage,type Events } from '../analytics/analytics.ts'
import { follow } from './connection.ts'
import { build } from './box.ts'
import { changes,summary } from './changes.ts'
import { report,inspect,framing } from './check.ts'
import type { Design,Report } from './design.ts'
import './page.css'

export const liveShell=`
  <header id="live-top">
    <a class="brand" href="./" aria-label="Bricks Yard home"><img src="${asset('mark.svg')}" alt=""><span>Bricks Yard</span></a>
    <div class="rule"></div><a id="live-sets" href="./?sets">Sets</a><span class="slash" aria-hidden="true">/</span>
    <h1 id="live-title">New set</h1><span id="live-state" role="status">Connecting</span>
    <div class="spacer"></div>
    <a id="live-back" class="outline" aria-label="Back to editing" hidden>${icon('close',18)}<span>Back to editing</span></a>
    ${themeButton}
  </header>
  <section id="stage" class="live-stage" aria-label="Your set">
    <canvas id="workbench" aria-label="Drag to orbit the model and scroll to zoom"></canvas>
    <div id="live-frame"><div id="live-wait"><div>${icon('brick',32)}</div><h2></h2></div></div>
    <div id="loading">Opening the workshop…</div>
    <div class="live-tools surface">
      <button class="icon" id="live-reset" aria-label="Fit view">${icon('home',18)}</button>
      <button class="icon" id="live-plus" aria-label="Zoom in">${icon('add',18)}</button>
      <button class="icon" id="live-minus" aria-label="Zoom out">${icon('minus',18)}</button>
    </div>
    <aside id="live-legend" hidden></aside>
  </section>
  <footer id="live-bottom">
    <div id="live-copy"><small id="live-chapter" hidden></small>
      <strong id="live-message" aria-live="polite">Connecting…</strong><p id="live-note"></p></div>
    <div id="live-count"></div>
    <button id="live-launch" hidden></button>
    <div id="live-actions" hidden>
      <button class="outline" id="live-download">${icon('save',17)} Save file</button>
      <button class="primary" id="live-open">Open set ${icon('right',17)}</button>
    </div>
  </footer>${modal}`

// How long a request may stay unsent before the page offers help
const patience=45_000

export function livePage(link:{id:string;key:string},stage:Stage,store:Projects) {
  let current:Design|undefined,model:Project|undefined,finding:Report|undefined,hasScene=false
  let shown:Piece[]|undefined,launch=launchOf(link.id),helping=0
  const wait=$('#live-wait'),actions=$('#live-actions'),legend=$('#live-legend'),chapter=$('#live-chapter')
  const note=$('#live-note'),message=$('#live-message'),count=$('#live-count'),state=$('#live-state')
  const reopen=$<HTMLButtonElement>('#live-launch'),back=$<HTMLAnchorElement>('#live-back')
  const app=launch&&appOf(launch.app)
  // The app that was opened, and the one who answers there
  const place=()=>app?.name??(current?.by?apps.find(a=>a.agent===current!.by)!.name:'your chat')
  const agent=()=>current?.by??app?.agent??'Your agent'
  trackPage('live','own')
  const progress=(step:Events['design_progress']['step'])=>track('design_progress',{step,
    app:app?.id??apps.find(a=>a.agent===current?.by)?.id??'other',kind:current?.seed?.pieces.length?'change':'new'})
  stage.grid(0)
  stage.nav.steady=true
  $('#loading').hidden=true
  $('#live-reset').onclick=()=>stage.fit()
  $('#live-plus').onclick=()=>stage.nav.magnify(1.25)
  $('#live-minus').onclick=()=>stage.nav.magnify(.8)
  themes(theme=>stage.lightAt(theme==='dark'?'dusk':'day'))
  $('#live-download').onclick=()=>{
    if(!model)return
    exportProject(model)
    track('set_exported',{file:'project'})
  }
  $('#live-open').onclick=()=>{
    if(!model)return
    if(!store.canSave){exportProject(model);return}
    location.assign('./?set='+model.id)
  }
  if(launch?.back){
    back.hidden=false
    back.href=launch.back
  }
  // The new window lies on the right of this one. Keep the set beside it.
  const frame=$('#live-frame'),room=stage.renderer.domElement.clientWidth-(launch?.covered??0)
  if(launch?.covered&&room>420){
    frame.style.right=launch.covered+'px'
    stage.nav.showcase=frame
  }
  // Show the set as the owner left it. The draft that is on its way has the same bricks.
  const own=launch?.source?store.find(launch.source)??sampleOf(launch.source)?.make():undefined
  stage.show(own?.pieces??[])
  if(own){
    shown=own.pieces
    hasScene=true
    wait.hidden=true
    $('#live-title').textContent=own.name
    if(launch?.shot)stage.nav.go(launch.shot)
    stage.fit(launch?.shot?'current':'home')
  }
  const waiting=(title:string)=>{
    wait.hidden=false
    $('h2',wait).textContent=title
  }
  const say=(title:string,text:string,extra='')=>{
    chapter.hidden=!title
    chapter.textContent=title
    chapter.classList.remove('issue')
    message.textContent=text
    note.textContent=extra
  }
  // Without news about it, a draft with changes has clearly been picked up.
  const unsent=(draft=current)=>!!launch?.request&&!(draft?.joined??!!draft?.revision)
  function ask(){
    if(!app||!launch)return
    say('',launch.opened?(launch.photo?'Add your picture in ':'Press send in ')+app.name+(launch.photo?' and press send':''):
      'Open '+app.name+' to start',app.id==='claude'?'You don’t need a repository.':'')
    reopen.hidden=false
    reopen.className=launch.opened?'outline':'primary'
    reopen.innerHTML='Open '+app.name+' '+icon('open',16)
    clearTimeout(helping)
    if(launch.opened)helping=window.setTimeout(()=>{
      if(!unsent())return
      note.innerHTML=`Nothing happening? <button type="button" id="copy-request">Copy your request</button> or <button type="button" id="connect-again">connect Bricks Yard again</button>.`
      $('#copy-request').onclick=async()=>{
        try{
          await navigator.clipboard.writeText(launch!.request!)
          $('#copy-request').textContent='Copied'
        }catch{reopen.focus()}
      }
      $('#connect-again').onclick=()=>connectApp(app.id)
    },patience)
  }
  function open(){
    if(!app||!launch?.request)return
    const url=app.open+encodeURIComponent(launch.request)
    if(online(app)){
      const beside=openBeside(app.name)
      if(!beside)return
      beside.go(url)
    }else location.assign(url)
    launch={...launch,opened:true}
    keepLaunch(launch)
    if(unsent())ask()
  }
  reopen.onclick=open
  function greet(){
    clearTimeout(helping)
    reopen.hidden=true
    // The one-time code in the request has been used.
    if(launch?.request){
      launch={...launch,request:undefined}
      keepLaunch(launch)
      progress('connected')
    }
    say('Connected',current?.seed?.pieces.length?agent()+' is looking at your set':agent()+' is planning your set','Keep this window open.')
  }
  async function render(draft:Design,signal:AbortSignal){
    const previous=current
    if(draft.by)recognize(draft.by)
    current=draft
    const {phase,target,title,about,layout}=draft
    // A reload shows an earlier step again. Count only the news that arrives here.
    if(previous&&previous.phase!==phase&&phase!=='brief')progress(phase)
    // An empty set is a new one.
    const seed=draft.seed?.pieces.length?draft.seed:undefined
    document.title=title+' · Bricks Yard'
    $('#live-title').textContent=title
    actions.hidden=legend.hidden=true
    count.textContent=number(target)+' piece target'
    finding=undefined
    model=undefined
    if(unsent(draft))ask()
    else greet()
    if(phase==='brief'&&!seed){
      waiting('Your set takes shape here')
      return
    }
    const sketch=layout&&(phase==='layout'||phase==='building'&&!Object.keys(draft.files).length&&!seed)?layout:undefined
    const sketched=()=>{
      if(!sketch)return
      say('Layout',about,phase==='layout'?'Approve it in '+place()+', or say what to change.':agent()+' is about to add the first pieces.')
      legend.innerHTML=`<h3>${sketch.width} × ${sketch.depth} studs</h3><span>${(sketch.width*.8).toFixed(1)} × ${(sketch.depth*.8).toFixed(1)} cm</span>`+
        sketch.blocks.map(b=>`<p><i style="background:${b.color}"></i>${escape(b.name)}</p>`).join('')+
        (sketch.features?.length?'<h3>Details to match</h3>'+sketch.features.map(f=>`<p class="detail"><b>${escape(f.name)}</b>${escape(f.build)}</p>`).join(''):'')
      legend.hidden=false
      hasScene=true
      wait.hidden=true
    }
    if(sketch&&!seed){
      stage.propose(sketch)
      shown=undefined
      sketched()
      return
    }
    try{
      const checked=seed&&parse(seed)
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
        say('Building',about,'Keep this window open.')
        if(!hasScene)waiting('Your set takes shape here')
        return
      }
      wait.hidden=true
      hasScene=true
      if(sketch)stage.propose(sketch,next.pieces)
      else stage.show(next.pieces)
      if(!stage.nav.touched||!seed&&(previous?.phase==='layout'||previous?.phase==='brief'))stage.fit()
      if(shown)stage.welcome(changes(shown,next.pieces).fresh)
      shown=next.pieces
      count.innerHTML=`<b>${number(result.count)}</b> / ${number(target)} pieces`
      const news=checked?summary(changes(checked.pieces,next.pieces)):''
      if(sketch)sketched()
      else if(phase==='finished'){
        const storageKey='live.'+draft.id+'.'+draft.revision
        const local=store.find(pref.get(storageKey)??'')
        if(local?.revision===0)next.id=local.id
        else{
          await store.keep(next)
          pref.set(storageKey,next.id)
        }
        if(signal.aborted)return
        say('Finished',about,[news,store.canSave?'Saved in Sets':'Save a file to keep it'].filter(Boolean).join(' · '))
        actions.hidden=false
        back.hidden=true
        $('#live-open').hidden=!store.canSave
        // Nothing covers the set for much longer.
        if(stage.nav.showcase){
          frame.style.right=''
          stage.nav.showcase=undefined
          stage.fit(stage.nav.touched?'current':'home')
        }
      }else if(phase==='building')say(seed?'Changing your set':'Building',about,
        [news||(result.sectionCount??result.sections.length)+' sections',result.groups>1&&!seed?result.groups+' groups so far':'','Keep this window open.'].filter(Boolean).join(' · '))
      if(import.meta.env.DEV&&location.search.includes('review'))Object.assign(window,{preview:next,lastReport:result})
    }catch(error){
      if(signal.aborted)return
      say('Fixing a mistake',agent()+' can repair this section',(error as Error).message.split('\n')[0])
      chapter.classList.add('issue')
      if(!hasScene)waiting('The first section needs a fix')
      throw error
    }
  }
  if(launch?.request)ask()
  follow(link,{
    state(value){
      state.dataset.state=value
      state.textContent=({connecting:'Connecting',online:'Live',offline:'Reconnecting',expired:'Expired',refused:'Invalid link'})[value]
      if(value==='expired'||value==='refused'){
        clearTimeout(helping)
        reopen.hidden=true
        say('',value==='expired'?'This online draft has expired':'This link is incomplete or invalid','Your saved builds are in Sets.')
        if(!hasScene)waiting(message.textContent!)
      }
    },
    joined(by){
      if(by)recognize(by)
      if(current?.phase==='brief')greet()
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
      if(request.kind==='check')return {report:request.advisoryStart?report(model,current.policy,request.advisoryStart):finding}
      return inspect(model,request)
    }
  })
  // A desktop app opens from its link, once this page is here to stay.
  if(app&&launch?.request&&!launch.opened&&!online(app))open()
}
