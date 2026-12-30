import { item } from '../catalog/parts.ts'
import { beacon,design,designKit,facts } from '../build/design.ts'
import { priceDate } from '../build/shopping.ts'
import { maximum,type Project } from '../project/format.ts'
import { download } from '../project/transfer.ts'
import { readFragment } from '../project/proposal.ts'
import type { Molds } from '../render/molds.ts'
import { turntable } from '../render/turntable.ts'
import { studio } from '../render/photographer.ts'
import { $,closeDialog,dialogOpen,escape,money,number,openDialog } from './controls.ts'
import { icon } from './icons.ts'

export interface Proposal {
  target:number
  materials:Molds
  open:(model:Project)=>void
  // Without a build on the table, a design can only become a new set.
  insert?:(model:Project)=>void
  blocked:(model:Project)=>string
  data?:unknown
  hash?:string
}

// A proposal never takes ownership of a user's current work. Preview the
// validated project in the part viewer and let the builder decide what to do.
export async function assist(options:Proposal) {
  let payload='',idea='',target=options.target
  let view:ReturnType<typeof turntable>|undefined
  let thumbnail=''
  function dispose(){
    view?.dispose()
    view=undefined
  }
  function preview(input:unknown) {
    const model=design(input)
    const info=facts(model)
    const reason=options.blocked(model)
    const warnings=[
      info.groups>1?number(info.groups)+' separate groups.':'',
      info.singleStudBranches?number(info.singleStudBranches)+(info.singleStudBranches===1?' section rests':' sections rest')+' on a single stud.':'',
      info.advisoryCount?number(info.advisoryCount)+' structural '+(info.advisoryCount===1?'advisory':'advisories')+'. Open Build checks to inspect.':'',
      info.overTarget?number(info.overTarget)+' pieces above target.':''
    ].filter(Boolean)
    const n=info.elementIds
    dispose()
    openDialog('Review design',`<div class="turntable"><div id="preview-part"></div>
        <div class="spin-help">${icon('orbit',15)} Drag to rotate</div>
        <button type="button" class="icon" aria-label="Reset preview" id="reset-part">${icon('home',17)}</button>
      </div>
      <div class="proposal-title"><h2>${escape(model.name)}</h2><strong>${money(info.estimatedUSCents)} est.</strong></div>
      <div class="proposal-stats">
        <b>${number(info.pieces)} ${info.pieces===1?'piece':'pieces'}</b>
        <span>${n} element ${n===1?'ID':'IDs'}</span>
        <span>${info.widthStuds} × ${info.depthStuds} studs</span>
      </div>
      <p class="proposal-check">${icon('done',16)}Catalog, stud support and overlap checks passed.</p>
      ${warnings.length?`<div class="notice">${warnings.join(' ')}</div>`:''}
      <p>US prices from ${priceDate}. Check stock and physical stability before ordering.</p>
      ${reason?`<p class="notice">Can’t insert into this set. ${escape(reason)}</p>`:''}
      <div class="actions">
        <button class="soft" type="button" id="proposal-back">Back</button><div class="spacer"></div>
        ${options.insert?`<button class="outline" type="button" id="insert-proposal" ${reason?'disabled':''}>Insert</button>`:''}
        <button class="primary" type="button" id="accept-proposal">Open as new set</button>
      </div>`,'examine proposal')
    const host=$('#preview-part')
    view=turntable(options.materials,item(model.pieces[0].item),host)
    view.array(model.pieces)
    $('#reset-part').onclick=view.reset
    const observer=new MutationObserver(()=>{
      if(!dialogOpen()||!host.isConnected){dispose();observer.disconnect()}
    })
    observer.observe($('#dialog'),{childList:true,attributes:true,subtree:true})
    $('#proposal-back').onclick=()=>form()
    const {insert}=options
    if(insert)$('#insert-proposal').onclick=()=>{
      if(reason)return
      dispose()
      closeDialog()
      insert(model)
    }
    $('#accept-proposal').onclick=()=>{
      dispose()
      closeDialog()
      options.open(model)
    }
  }
  function inspect(raw:string) {
    const source=raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')
    if(source.length>5_000_000)throw Error('Use a design smaller than 5 MB.')
    const input=JSON.parse(source)
    preview(input)
  }
  function message(error:unknown){
    if(error instanceof SyntaxError)return 'Paste just the JSON object or choose a Bricks Yard design file.'
    return error instanceof Error?error.message:'Check the design and try again.'
  }
  function form(problem=''){
    dispose()
    if(!thumbnail)thumbnail=studio(options.materials).group(design(beacon()).pieces)
    openDialog('Design with AI',`<div id="design-intro">
      <h3>Give your assistant the parts catalog</h3>
      <p>Take this design kit to an AI assistant with your idea or sketch. Ask for the finished design as JSON. Bricks Yard sends nothing to an AI service.</p>
      <form id="design-kit">
        <label class="field">Your idea<input type="text" placeholder="A hillside observatory with a telescope" maxlength="800" id="idea"></label>
        <div class="kit-actions"><label class="field">Piece target<input type="number" id="kit-target" min="1" max="${maximum}" step="1" value="${target}" required></label>
          <button type="submit" class="outline">${icon('export',16)} Download kit</button></div>
      </form>
      <div class="design-divider"></div>
      <div class="heading"><h3>Preview a design</h3>
        <button type="button" id="read-design" class="element">${icon('upload',16)} Open JSON</button></div>
      <input type="file" id="design-file" accept=".json,application/json" hidden>
      <textarea rows="4" id="design-text" spellcheck="false" aria-label="Design JSON" placeholder="Paste your design JSON here"></textarea>
      <div id="design-error" role="alert" class="error"></div>
      <button type="button" id="try-beacon"><img src="${thumbnail}" alt=""><span><strong>Try the harbor beacon</strong><small>24 pieces · 3 stages</small></span>${icon('right',16)}</button>
      <div class="actions"><button type="button" class="soft" data-action="close">Cancel</button>
        <button type="button" class="primary" id="check-design">Check & preview</button>
      </div>
    </div>`,'proposal')
    const input=$<HTMLTextAreaElement>('#design-text')
    const file=$<HTMLInputElement>('#design-file')
    const request=$<HTMLInputElement>('#idea')
    const count=$<HTMLInputElement>('#kit-target')
    const error=$('#design-error')
    const check=$<HTMLButtonElement>('#check-design')
    request.value=idea
    input.value=payload
    error.textContent=problem
    check.disabled=!payload.trim()
    input.oninput=()=>{
      check.disabled=!input.value.trim()
      error.textContent=''
    }
    $('#design-kit').onsubmit=e=>{
      e.preventDefault()
      const kit=designKit(request.value,count.valueAsNumber)
      download(JSON.stringify(kit),'brickyard-design-kit.json','application/json')
    }
    const accept=(value:string)=>{
      payload=input.value=value
      idea=request.value
      if(count.validity.valid)target=count.valueAsNumber
      check.disabled=!payload.trim()
      try{inspect(value)}
      catch(e){error.textContent=message(e)}
    }
    $('#read-design').onclick=()=>file.click()
    file.onchange=async()=>{
      const f=file.files?.[0]
      if(!f)return
      file.value=''
      try{
        if(f.size>5_000_000)throw Error('Use a design smaller than 5 MB.')
        const raw=await f.text()
        if(file.isConnected&&dialogOpen())accept(raw)
      }catch(e){error.textContent=message(e)}
    }
    check.onclick=()=>accept(input.value)
    $('#try-beacon').onclick=()=>accept(JSON.stringify(beacon(),null,2))
  }
  if(options.hash){
    openDialog('Review design','<p id="reading-proposal">Checking catalog and stud positions…</p>','proposal')
    const waiting=$('#reading-proposal')
    try{
      const data=await readFragment(options.hash)
      if(!waiting.isConnected||!dialogOpen())return
      payload=JSON.stringify(data,null,2)
      preview(data)
    }catch(error){
      if(waiting.isConnected&&dialogOpen())form(error instanceof SyntaxError?'The preview link is incomplete.':message(error))
    }
  }else if(options.data!==undefined){
    payload=JSON.stringify(options.data,null,2)
    try{preview(options.data)}
    catch(error){form(message(error))}
  }else form()
}
