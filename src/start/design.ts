// Describe the set and open it in an AI app. The app gets a window of its own, and
// this one goes on to show the set. Connecting an app is asked for once.
import { blank,type Project,type Shot } from '../project/format.ts'
import { connectedApps,rememberApp,type App } from '../project/connected.ts'
import { $,closeDialog,escape,openDialog,dialogOpen,number,picker,type UiSelectElement } from '../interface/controls.ts'
import { icon } from '../interface/icons.ts'
import { draftLink } from '../live/connection.ts'
import { track } from '../analytics/analytics.ts'
import { apps,appOf,online,web } from './apps.ts'
import { keepLaunch,openBeside } from './launch.ts'
import './design.css'

const ideas=[
  ['My photo','Follow the reference image I’m attaching. '],
  ['Hill town','An Italian hill town with a stairway down to the sea, a small harbor café and boats.'],
  ['Space station','A modular lunar greenhouse with a research rover, glowing airlocks and two astronauts.'],
  ['Tree house','A forest hideaway with a canopy walkway, a creek and a tree house with a reading nook.']
]
type Step='wish'|'connect'
// Keep an unfinished request in this tab only.
let last:{id?:string;wish:string;count:string;rule:string;app:App}|undefined

export function designWithAI(source?:Project,initial=2500,shot?:Shot){
  if(location.protocol==='file:'){
    openDialog('Design with AI',`<p>Export a project file and open it in Sets on the website. Then choose Modify with AI.</p>
      <div class="actions"><a class="primary" href="https://bricksyard.app/?design" ${web}>Open Bricks Yard ${icon('right',16)}</a></div>`)
    return
  }
  const kind=source?'change':'new'
  track('design_opened',{kind})
  const title=source?'What would you like to change?':'What would you like to build?'
  const desktop=matchMedia('(hover: hover)').matches
  const previous=last?.id===source?.id?last:undefined
  let app=appOf(connectedApps()[0]??previous?.app??'claude')
  let choosing=!connectedApps().length,busy=false
  openDialog(title,`<div id="agent-form">
    <section data-step="wish">
      <textarea id="wish" rows="4" maxlength="1200" aria-label="${title}" placeholder="${source?'Give the houses green shutters and add a flower stall.':'Describe the scene, its style and the details you want'}"></textarea>
      <div class="wish-ideas">
        ${source?`<span class="source-name">${icon('brick',18)}<strong>${escape(source.name)}</strong></span>`:
          ideas.map(([name],i)=>`<button type="button" data-idea="${i}">${name}</button>`).join('')}
        <button type="button" id="target-toggle" aria-expanded="false" aria-controls="wish-target"><span></span>${icon('down',14)}</button>
      </div>
      <div class="wish-target" id="wish-target" hidden>
        ${picker('wish-rule','Piece target type',[['about','About'],['exact','Exactly'],['at-most','At most']])}
        <input id="wish-count" type="number" min="1" max="10000" required inputmode="numeric">
        <label for="wish-count">pieces</label>
        <button type="button" id="target-done" class="soft">Done</button>
      </div>
      <div class="agent-choice" role="group" aria-label="AI app">
        ${apps.map(a=>`<button type="button" data-app="${a.id}">${a.name}</button>`).join('')}
      </div>
      <button type="button" class="primary" id="go"></button>
      <button type="button" id="other-app">Use another app</button>
    </section>
    <section data-step="connect" hidden>
      ${apps.map(a=>`<div data-connect="${a.id}">${a.connect}</div>`).join('')}
      <div class="actions"><button type="button" class="soft" data-back>Back</button>
        <button type="button" id="connected"></button><a class="primary" id="add" ${web}>Add to Claude</a></div>
    </section>
    <p id="agent-status" role="status" hidden></p>
    <textarea id="prompt-text" hidden readonly aria-label="Text to copy"></textarea>
  </div>`,'design-dialog',desktop?'#wish':'content')

  const form=$('#agent-form'),wish=$<HTMLTextAreaElement>('#wish'),count=$<HTMLInputElement>('#wish-count')
  const rule=$<UiSelectElement>('#wish-rule'),toggle=$('#target-toggle'),budget=$('#wish-target')
  const go=$<HTMLButtonElement>('#go'),connected=$<HTMLButtonElement>('#connected'),add=$<HTMLAnchorElement>('#add')
  const every=<E extends HTMLElement>(selector:string)=>form.querySelectorAll<E>(selector)
  wish.value=previous?.wish??''
  count.value=previous?.count??String(source?.target??initial)
  rule.value=previous?.rule??(source?.limit?'at-most':'about')
  const known=()=>connectedApps().includes(app.id)
  const announce=announcer(form)
  function request(code:string){
    const goal=rule.value==='exact'?'exactly':rule.value==='at-most'?'at most':'about'
    const size=goal+' '+count.valueAsNumber+(count.valueAsNumber===1?' piece':' pieces')
    const idea=wish.value.trim()
    const intro=source?'change my set. Keep everything else as it is. '+(idea||'Ask me what I want to change.'):
      idea?'design this brick set: '+idea:'design a brick set with me.'
    // Let an explicit count in the brief take precedence over the suggested size.
    const sized=rule.value==='about'&&(source?count.valueAsNumber===source.target:
      count.valueAsNumber===initial&&/\d[\d,.]*[\s-]*(pieces?|bricks?|parts?)\b/i.test(idea))
    return 'Use the Bricks Yard connector to '+intro+(sized?'':'\nUse '+size+'.')+
      '\nStart with get_status. My one-time project value is '+code
  }
  function update(){
    const label=rule.value==='exact'?'Exactly ':rule.value==='at-most'?'At most ':''
    $('span',toggle).textContent=count.validity.valid?label+number(count.valueAsNumber)+(count.valueAsNumber===1?' piece':' pieces'):'Pieces'
    last={id:source?.id,wish:wish.value,count:count.value,rule:String(rule.value),app:app.id}
  }
  function targets(open:boolean){
    if(!open&&!count.reportValidity())return
    budget.hidden=!open
    toggle.setAttribute('aria-expanded',String(open))
    if(open&&desktop)count.select()
    if(!open)toggle.focus()
  }
  toggle.onclick=()=>targets(budget.hidden)
  $('#target-done').onclick=()=>targets(false)
  count.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();targets(false)}}

  // An app that worked before is one press away. The others wait behind a link.
  function choose(id:App){
    app=appOf(id)
    for(const b of every('[data-app]'))b.setAttribute('aria-pressed',String(b.dataset.app===id))
    for(const how of every('[data-connect]'))how.hidden=how.dataset.connect!==id
    $('.agent-choice',form).hidden=!choosing
    $('#other-app').hidden=choosing
    label()
    announce('')
    update()
  }
  function label(){
    go.innerHTML=busy?'Opening '+app.name+'…':known()?`Open in ${app.name} ${icon('open',17)}`:'Continue with '+app.name
    // Until Claude has been asked, adding the connector comes first.
    const adding=!!app.add&&!known()
    add.hidden=!adding
    if(app.add)add.href=app.add
    connected.className=adding?'soft':'primary'
    connected.textContent=busy?'Opening…':adding?'Already added':'Open in '+app.name
    go.disabled=connected.disabled=busy
  }
  function show(step:Step){
    announce('')
    for(const section of every('[data-step]'))section.hidden=section.dataset.step!==step
    $('ui-dialog-title').textContent=step==='wish'?title:'Connect '+app.name
    $('#modal-content').scrollTop=0
    if(step==='connect')track('connect_opened',{app:app.id})
  }
  wish.oninput=update
  count.oninput=rule.onchange=update
  for(const b of every('[data-idea]'))b.onclick=()=>{
    const idea=ideas[Number(b.dataset.idea)][1]
    const own=wish.value.trim()&&!ideas.some(([,example])=>example.trim()===wish.value.trim())
    const next=own?wish.value.trimEnd()+'\n'+idea:idea
    if(next.length<=wish.maxLength)wish.value=next
    else announce('There isn’t room for another example.',true)
    if(desktop)wish.focus()
    update()
  }
  for(const b of every('[data-app]'))b.onclick=()=>choose(b.dataset.app as App)
  $('#other-app').onclick=()=>{
    choosing=true
    choose(app.id)
    $('[aria-pressed=true]',form).focus()
  }
  // We can't look into someone's Claude account. Whoever went to add the connector
  // once has it, and the live page offers this again if nothing arrives.
  add.onclick=e=>{
    addBeside(e,add)
    rememberApp(app.id)
    label()
  }
  $('[data-back]',form).onclick=()=>{
    show('wish')
    choose(app.id)
    if(desktop)wish.focus()
  }
  copies(form,announce)

  // Opening the app is what shares this set. Neither the model nor a durable edit
  // credential goes into a browser launch URL.
  async function launch(){
    if(busy||!count.reportValidity())return
    const target=app
    const beside=online(target)?openBeside(target.name):undefined
    busy=true
    label()
    announce('')
    try{
      const body=JSON.stringify({source:source??blank('New set',count.valueAsNumber),target:count.valueAsNumber,policy:rule.value,handoff:true})
      const path=import.meta.env.DEV?'/connect/fork?cloud':'/connect/fork'
      const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body})
      if(!response.ok)throw Error()
      const result=await response.json() as {handoff:string;link:string}
      const address=new URL(result.link),draft=draftLink(address.hash)
      if(!result.handoff||!draft)throw Error()
      // Closing the dialog in the meantime calls it off.
      if(!dialogOpen()||!form.isConnected){beside?.close();return}
      const text=request(result.handoff)
      rememberApp(target.id)
      keepLaunch({draft:draft.id,app:target.id,request:text,opened:!!beside,covered:beside?.covered??0,
        photo:/\b(drawing|sketch|photo|picture|image)s?\b/i.test(wish.value),
        source:source?.id,shot,back:source?location.pathname+location.search:undefined})
      beside?.go(target.open+encodeURIComponent(text))
      track('design_sent',{app:target.id,kind})
      closeDialog()
      // The development site can show a draft of the public connector, too.
      const cloud=import.meta.env.DEV&&address.hostname==='bricksyard.app'
      location.assign('./'+(cloud?'?cloud':'')+address.hash)
    }catch{
      beside?.close()
      announce('Couldn’t open '+target.name+'. Try again in a moment.',true)
    }finally{
      busy=false
      label()
    }
  }
  go.onclick=()=>{
    if(!count.reportValidity())return
    if(known()){void launch();return}
    show('connect')
    $(app.add?'#add':`[data-connect="${app.id}"] :is(a,button)`,form).focus()
  }
  connected.onclick=()=>void launch()
  choose(app.id)
  show('wish')
  if(!count.validity.valid)targets(true)
  // The dialog may already be open when coming from How it works or Sets.
  if(desktop)wish.focus()
}

// Claude's own page to add the connector goes beside this window as well, and the
// dialog moves out of its way. If the browser blocks it, the link opens a tab.
function addBeside(e:MouseEvent,add:HTMLAnchorElement){
  if(e.metaKey||e.ctrlKey||e.shiftKey)return
  const beside=openBeside('Claude')
  if(!beside)return
  e.preventDefault()
  beside.go(add.href)
  const dialog=add.closest<HTMLElement>('.design-dialog')!
  const {left,right}=dialog.getBoundingClientRect()
  const hidden=right+14-(innerWidth-beside.covered)
  if(beside.covered&&hidden>0)dialog.style.translate=-Math.min(hidden,left-14)+'px'
}
// Also for the setup steps that the live page shows
export function connectApp(id:App){
  const {name,connect,add}=appOf(id)
  track('connect_opened',{app:id})
  openDialog('Connect '+name,`<div id="agent-form">${connect}
    ${add?`<div class="actions"><span></span><a class="primary" id="add" href="${escape(add)}" ${web}>Add to Claude</a></div>`:''}
    <p id="agent-status" role="status" hidden></p><textarea id="prompt-text" hidden readonly aria-label="Text to copy"></textarea></div>`,'design-dialog')
  const form=$('#agent-form')
  if(add)$<HTMLAnchorElement>('#add').onclick=e=>addBeside(e,e.currentTarget as HTMLAnchorElement)
  copies(form,announcer(form))
}
type Announce=(message:string,warning?:boolean,copy?:string)=>void
function announcer(form:HTMLElement):Announce{
  const status=$('#agent-status',form),text=$<HTMLTextAreaElement>('#prompt-text',form)
  return (message,warning=false,copy='')=>{
    status.hidden=!message
    status.textContent=message
    status.classList.toggle('warning',warning)
    text.hidden=!copy
    text.value=copy
    if(copy){text.focus();text.select()}
  }
}
function copies(form:HTMLElement,announce:Announce){
  for(const b of form.querySelectorAll<HTMLElement>('[data-copy]'))b.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(b.dataset.copy!)
      announce('Copied')
    }catch{announce('Copy the selected text.',false,b.dataset.copy)}
  }
}
