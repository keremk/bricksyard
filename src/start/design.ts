// Same three steps as Trainset: describe the set, connect once, send in the chosen app.
import type { Project } from '../project/format.ts'
import { quantity } from '../project/draft.ts'
import { connectedApps,rememberApp,type App } from '../project/connected.ts'
import { $,escape,openDialog,dialogOpen,number,picker,type UiSelectElement } from '../interface/controls.ts'
import { icon } from '../interface/icons.ts'
import './design.css'

// Cloud sessions can't reach the owner's localhost, even when the editor runs locally.
const address='https://bricksyard.app/mcp'
const web='target="_blank" rel="noopener noreferrer"'
const copy=(text:string)=>`<span class="copy-field"><code>${text}</code><button type="button" class="icon" data-copy="${text}" aria-label="Copy ${text}" title="Copy">${icon('copy',17)}</button></span>`
const apps:{id:App;name:string;open:string;first?:string;connect:string}[]=[
  {
    id:'claude',name:'Claude Code',open:'https://claude.ai/code/new?q=',
    first:'Choose <b>No repository</b>.',
    connect:`<p><a class="primary" data-add ${web} href="https://claude.ai/customize/connectors?modal=add-custom-connector&amp;connectorName=Bricks%20Yard&amp;connectorUrl=${encodeURIComponent(address)}">Add to Claude</a></p>
      <p>Choose <b>Add</b> there, then come back.</p>`
  },
  {
    id:'chatgpt',name:'ChatGPT',open:'https://chatgpt.com/?prompt=',
    connect:`<ol><li>In <a href="https://chatgpt.com/plugins" ${web}>ChatGPT Plugins</a>, press plus and choose <b>Add custom MCP server</b>.</li>
      <li>Enter ${copy(address)}</li>
      <li>Choose <b>Create as a plugin</b>, then install it.</li></ol>`
  },
  {
    id:'claude-code',name:'Claude Code CLI',open:'claude-cli://open?q=',
    connect:`<p>Run this in a terminal.</p>${copy('claude mcp add --transport http --scope user bricks-yard '+address)}`
  },
  {
    id:'codex',name:'Codex',open:'codex://new?prompt=',
    connect:`<p>Run this in a terminal.</p>${copy('codex mcp add bricks-yard --url '+address)}
      <p>Or in <b>Settings</b>, <b>MCP servers</b>, add a <b>Streamable HTTP</b> server.</p>${copy(address)}`
  }
]
const ideas=[
  ['My photo','Follow the reference image I’m attaching. '],
  ['Hill town','An Italian hill town with a stairway down to the sea, a small harbor café and boats.'],
  ['Space station','A modular lunar greenhouse with a research rover, glowing airlocks and two astronauts.'],
  ['Tree house','A forest hideaway with a canopy walkway, a creek and a tree house with a reading nook.']
]
type Step='wish'|'connect'|'sent'
interface PrivateCopy {handoff:string;link:string}
// Like Trainset’s reusable dialog, keep an unfinished request in this tab only.
let last:{id?:string;wish:string;sent:string;count:string;rule:string;app:App}|undefined

export function designWithAI(source?:Project,initial=2500){
  if(location.protocol==='file:'){
    openDialog('Design with AI',`<p>Export a project file and open it in My sets on the website. Then choose Modify with AI.</p>
      <div class="actions"><a class="primary" href="https://bricksyard.app/?design" ${web}>Open Bricks Yard ${icon('right',16)}</a></div>`)
    return
  }
  const title=source?'What would you like to change?':'What would you like to build?'
  const desktop=matchMedia('(hover: hover)').matches
  const previous=last?.id===source?.id?last:undefined
  let app=apps[0],linked:PrivateCopy|undefined
  let sent=previous?.sent??''
  openDialog(title,`<div id="agent-form">
    <section data-step="wish">
      <textarea id="wish" rows="4" maxlength="1200" aria-label="${title}" placeholder="${source?'Give the houses green shutters and add a flower stall.':'Describe the scene, its style and the details you want'}"></textarea>
      <div class="wish-ideas">
        ${source?`<span class="source-name">${icon('brick',18)}<strong>${escape(source.name)}</strong> · ${number(quantity(source))} pieces</span>`:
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
      ${source?'<button type="button" class="primary" id="prepare-copy">Create private copy</button>':''}
      <a class="primary" data-go></a><button type="button" class="primary" id="connect-app"></button>
    </section>
    <section data-step="connect" hidden>
      ${apps.map(a=>`<div data-connect="${a.id}">${a.connect}</div>`).join('')}
      <div class="actions"><button type="button" class="soft" data-back>Back</button><a class="soft" data-go></a></div>
    </section>
    <section data-step="sent" hidden>
      <p id="next"></p>
      <p>Request missing? <button type="button" class="link" id="copy-wish">Copy your request</button></p>
      <p>Bricks Yard missing? <button type="button" class="link" id="connect-again">Connect again</button></p>
    </section>
    <a id="follow-link" hidden ${web}>Open private preview ${icon('right',15)}</a>
    <p id="agent-status" role="status" hidden></p>
    <textarea id="prompt-text" hidden readonly aria-label="Text to copy"></textarea>
  </div>`,'design-dialog',desktop?'#wish':'content')

  const form=$('#agent-form'),wish=$<HTMLTextAreaElement>('#wish'),count=$<HTMLInputElement>('#wish-count')
  const rule=$<UiSelectElement>('#wish-rule'),setup=$('#connect-app'),toggle=$('#target-toggle'),budget=$('#wish-target')
  const prepare=form.querySelector<HTMLButtonElement>('#prepare-copy')
  const status=$('#agent-status'),text=$<HTMLTextAreaElement>('#prompt-text'),follow=$<HTMLAnchorElement>('#follow-link')
  const every=<E extends HTMLElement>(selector:string)=>form.querySelectorAll<E>(selector)
  wish.value=previous?.wish??''
  count.value=previous?.count??String(source?.target??initial)
  rule.value=previous?.rule??(source?.limit?'at-most':'about')
  function remember(){
    last={id:source?.id,wish:wish.value,sent,count:count.value,rule:String(rule.value),app:app.id}
  }
  function request(){
    const goal=rule.value==='exact'?'exactly':rule.value==='at-most'?'at most':'about'
    const size=goal+' '+count.valueAsNumber+(count.valueAsNumber===1?' piece':' pieces')
    const idea=wish.value.trim()
    const intro=linked?'modify my private copy. Keep other details intact. '+(idea||'Ask me what I want to change.'):
      idea?'design this brick set: '+idea:'design a brick set with me.'
    // Let an explicit count in the brief take precedence over the suggested size.
    const sized=rule.value==='about'&&count.valueAsNumber===initial&&/\d[\d,.]*[\s-]*(pieces?|bricks?|parts?)\b/i.test(idea)
    return 'Use the Bricks Yard connector to '+intro+(sized?'':'\nUse '+size+'.')+
      '\nSend me the preview link first, so I can follow along.'+
      (linked?'\nMy one-time project value is '+linked.handoff:'')
  }
  function clear(){
    status.hidden=true
    text.hidden=true
    text.value=''
  }
  function announce(message:string,warning=false){
    status.hidden=false
    status.textContent=message
    status.classList.toggle('warning',warning)
  }
  function link(){
    const valid=count.validity.valid&&(!source||linked)
    const label=rule.value==='exact'?'Exactly ':rule.value==='at-most'?'At most ':''
    $('span',toggle).textContent=count.validity.valid?label+number(count.valueAsNumber)+(count.valueAsNumber===1?' piece':' pieces'):'Pieces'
    for(const a of every<HTMLAnchorElement>('[data-go]')){
      if(valid)a.href=app.open+encodeURIComponent(request())
      else a.removeAttribute('href')
      a.setAttribute('aria-disabled',String(!valid))
    }
    remember()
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

  function choose(id:App){
    app=apps.find(a=>a.id===id)!
    const connected=connectedApps().includes(id)
    for(const b of every('[data-app]'))b.setAttribute('aria-pressed',String(b.dataset.app===id))
    for(const how of every('[data-connect]'))how.hidden=how.dataset.connect!==id
    for(const a of every<HTMLAnchorElement>('[data-go]')){
      a.textContent='Open in '+app.name
      // Only a website needs another tab. A desktop app handles its own link.
      a.target=app.open.startsWith('https:')?'_blank':''
      a.rel='noopener noreferrer'
    }
    setup.textContent='Connect '+app.name
    const needsCopy=!!source&&!linked
    if(prepare)prepare.hidden=!needsCopy
    $('[data-step=wish] [data-go]',form).hidden=needsCopy||!connected
    setup.hidden=needsCopy||connected
    clear()
    link()
  }
  // Give exactly one action the accent color. Once Add has been followed, the
  // next action in this tab is Open, even if the owner already had a connector.
  function emphasize(tried:boolean){
    const add=$('[data-add]',form),go=$('.actions [data-go]',form)
    const first=app.id==='claude'&&!tried
    add.className=first?'primary':'soft'
    go.className=first?'soft':'primary'
  }
  function show(step:Step){
    clear()
    for(const section of every('[data-step]'))section.hidden=section.dataset.step!==step
    $('ui-dialog-title').textContent={wish:title,connect:'Connect '+app.name,sent:'Send it in '+app.name}[step]
    $('#modal-content').scrollTop=0
    emphasize(false)
  }
  function connect(){
    if(!count.reportValidity())return
    show('connect')
    $(`[data-connect="${app.id}"] :is(a,button)`,form).focus()
  }
  wish.oninput=link
  count.oninput=rule.onchange=()=>{
    // A prepared copy is tied to a specific budget.
    if(linked){linked=undefined;follow.hidden=true;choose(app.id)}
    else link()
  }
  for(const b of every('[data-idea]'))b.onclick=()=>{
    const idea=ideas[Number(b.dataset.idea)][1]
    const own=wish.value.trim()&&wish.value!==sent&&!ideas.some(([,example])=>example.trim()===wish.value.trim())
    const next=own?wish.value.trimEnd()+'\n'+idea:idea
    if(next.length<=wish.maxLength)wish.value=next
    else announce('There isn’t room for another example.',true)
    if(desktop)wish.focus()
    link()
  }
  for(const b of every('[data-app]'))b.onclick=()=>choose(b.dataset.app as App)
  setup.onclick=$('#connect-again').onclick=connect
  $('[data-add]',form).onclick=()=>emphasize(true)
  $('[data-back]',form).onclick=()=>{
    choose(app.id)
    show('wish')
    if(desktop)wish.focus()
    else $('[aria-pressed=true]',form).focus()
  }
  for(const a of every<HTMLAnchorElement>('[data-go]'))a.onclick=e=>{
    if(!count.reportValidity()||!a.href){e.preventDefault();return}
    rememberApp(app.id)
    sent=wish.value
    remember()
    $('#next').innerHTML=[
      app.first,
      /\b(drawing|sketch|photo|picture|image)s?\b/i.test(wish.value)&&'Attach your image.',
      app.name+' then gives you a link to watch your set take shape here.'
    ].filter(Boolean).join(' ')
    show('sent')
    $('#copy-wish').focus()
  }
  async function copyText(value:string){
    try{
      await navigator.clipboard.writeText(value)
      announce('Copied')
    }catch{
      text.hidden=false
      text.value=value
      text.focus()
      text.select()
      announce('Copy the selected text.')
    }
  }
  for(const b of every('[data-copy]'))b.onclick=()=>copyText(b.dataset.copy!)
  $('#copy-wish').onclick=()=>copyText(request())

  // Only an explicit copy shares this set. Neither the model nor a durable edit
  // credential goes into a browser launch URL.
  if(prepare&&source)prepare.onclick=async()=>{
    if(!count.reportValidity())return
    prepare.disabled=count.disabled=rule.disabled=true
    prepare.textContent='Creating private copy…'
    try{
      const body=JSON.stringify({source,target:count.valueAsNumber,policy:rule.value,handoff:true})
      const path=import.meta.env.DEV?'/connect/fork?cloud':'/connect/fork'
      const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body})
      if(!response.ok)throw Error()
      const result=await response.json() as PrivateCopy
      if(!result.handoff||!result.link)throw Error()
      if(!dialogOpen()||!form.isConnected)return
      linked=result
      follow.href=result.link
      follow.hidden=false
      choose(app.id)
      if(!setup.hidden)connect()
      else $('[data-step=wish] [data-go]',form).focus()
    }catch{
      announce('Couldn’t create a private copy. Try again in a moment.',true)
    }finally{
      prepare.disabled=count.disabled=rule.disabled=false
      prepare.textContent='Create private copy'
    }
  }
  choose(connectedApps()[0]??previous?.app??'claude')
  show('wish')
  if(!count.validity.valid)targets(true)
  // The dialog may already be open when coming from How it works or My sets.
  if(desktop)wish.focus()
}
