import { shade,type Element } from '../catalog/parts.ts'
import { alternatives } from '../build/sourcing.ts'
import type { Line,Order } from '../build/shopping.ts'
import { $,escape,number,pager,picture } from './controls.ts'
import { icon } from './icons.ts'
import { isPrint } from '../build/brick-quote.ts'
import { legoSearch } from '../build/lego-check.ts'
import type { Issue } from '../build/lego-check.ts'
import { previewListing } from './lego-status.ts'
import { partCheck } from './quote-check.ts'

interface Entry {line:Line;context:string}
export interface Review {
  ids:string[]
  active:string
  recheck:boolean
}
export interface Inspection {
  market:string
  issues:ReadonlyMap<string,Issue>
  entries:Entry[]
  index:number
  replace:boolean
  quoted:boolean
  fixed:ReadonlySet<string>
  returnTo:(id:string)=>HTMLElement
}
interface Actions {
  show:(id:string)=>boolean
  preview:(from:string,to:string)=>Line|string|undefined
  cancel:()=>void
  apply:(from:string,to:string)=>Order|string
  close:(resume:boolean,id:string,review?:Review)=>void
}

// One browser for both entry points. Only the explicit Apply button edits the draft.
export function inspectParts(request:Inspection,actions:Actions){
  let entries=request.entries.slice(),index=request.index
  let changed=false,cutaway=false
  const bar=document.createElement('div')
  bar.className='surface inspect-bar'
  bar.innerHTML=`<div class="inspect-item" role="status" aria-atomic="true"></div>
    <div class="inspect-pager" role="group" aria-label="Browse parts">
      ${pager('part','inspect-prev','inspect-number','inspect-next')}
    </div>
    <button type="button" class="outline" id="model-replace" aria-controls="replacement-tray" aria-expanded="false">${icon('replace',17)}Replace</button>
    <button type="button" class="primary" id="back-sourcing">Back to sourcing</button>`
  const tray=document.createElement('section')
  tray.id='replacement-tray'
  tray.className='surface'
  tray.setAttribute('aria-label','Preview replacements')
  tray.hidden=true
  $('#stage').append(bar,tray)
  const prev=$<HTMLButtonElement>('#inspect-prev',bar),next=$<HTMLButtonElement>('#inspect-next',bar)
  const back=$('#back-sourcing',bar),replace=$('#model-replace',bar)
  prev.dataset.tip='Previous part (←)'
  next.dataset.tip='Next part (→)'
  prev.setAttribute('aria-keyshortcuts','ArrowLeft')
  next.setAttribute('aria-keyshortcuts','ArrowRight')
  const current=()=>entries[index].line
  const choices=()=>request.fixed.has(current().part.id)?[]:alternatives(current().part)
  let resize:ResizeObserver|undefined

  function heading(applied=false){
    const {part,count}=current()
    const label=count===1?'1 use':number(count)+' uses'
    const context=changed?'':entries[index].context
    $('.inspect-item',bar).innerHTML=`${picture(part.id)}
      <div><strong>${escape(part.name)} · #${part.id}</strong>
      <small>${applied?'Replaced · ':context?escape(context)+' · ':''}${applied?label:(count===1?'':'All ')+label+' highlighted'}${cutaway?' · Cutaway':''}</small></div>`
    $('#inspect-number',bar).textContent=number(index+1)+' / '+number(entries.length)
    prev.disabled=index===0
    next.disabled=index===entries.length-1
    replace.hidden=!choices().length
  }
  function hideTray(){
    resize?.disconnect()
    tray.hidden=true
    tray.replaceChildren()
    back.className='primary'
    replace.setAttribute('aria-expanded','false')
  }
  function cancel(){
    hideTray()
    actions.cancel()
    heading()
    replace.focus({preventScroll:true})
  }
  function step(delta:number){
    if(!entries[index+delta])return
    const browsing=!tray.hidden
    hideTray()
    index+=delta
    cutaway=actions.show(current().part.id)
    heading()
    if(browsing&&!replace.hidden)openTray()
  }
  function close(resume:boolean){
    const id=current().part.id
    bar.remove()
    hideTray()
    tray.remove()
    actions.close(resume,id,changed?{ids:entries.map(e=>e.line.part.id),active:id,recheck:request.quoted}:undefined)
  }
  function openTray(){
    const {part,count,owned}=current()
    const options=choices()
    if(!options.length)return
    const label=(p:Element)=>p.name+' · '+shade(p.color)+' · #'+p.id
    function tile(p:Element,original=false){
      const description=(original?'Original · ':'')+label(p)
      return `<button type="button" ${original?'id="swap-original"':'data-swap="'+p.id+'"'} aria-pressed="false"
        aria-label="${escape(description)}" data-tip="${escape(description)}">${picture(p.id)}${original?'<span>Original</span>':''}</button>`
    }
    const caption=options.every(isPrint)?'Catalog prints · Unavailable at Brick Service':'Compatible catalog parts · Stock unchecked'
    tray.innerHTML=`<div class="swap-heading"><strong id="swap-name" aria-live="polite">${caption}</strong>
      <button type="button" class="soft" id="cancel-swap">Cancel</button></div>
      <div class="swap-options">${tile(part,true)}
        <button class="icon" id="swap-prev" aria-label="Earlier replacements" hidden>${icon('left',16)}</button>
        <div class="swap-scroll">${options.map(p=>tile(p)).join('')}</div>
        <button class="icon" id="swap-next" aria-label="More replacements" hidden>${icon('right',16)}</button>
      </div>
      <div class="swap-footer"><div id="swap-message" role="status">Select a piece to preview it on the model.</div>
        <button type="button" id="apply-swap" class="primary" disabled>${count===1?'Replace piece':'Replace all '+number(count)}</button></div>`
    tray.hidden=false
    back.className='outline'
    replace.setAttribute('aria-expanded','true')
    const confirm=$<HTMLButtonElement>('#apply-swap',tray)
    const message=$('#swap-message',tray)
    const original=$('#swap-original',tray)
    const scroll=$('.swap-scroll',tray)
    const earlier=$<HTMLButtonElement>('#swap-prev',tray),more=$<HTMLButtonElement>('#swap-next',tray)
    function arrows(){
      earlier.disabled=scroll.scrollLeft<1
      more.disabled=scroll.scrollLeft+scroll.clientWidth>=scroll.scrollWidth-1
    }
    resize=new ResizeObserver(()=>{
      earlier.hidden=more.hidden=true
      earlier.hidden=more.hidden=scroll.scrollWidth<=scroll.clientWidth
      arrows()
    })
    resize.observe(tray)
    scroll.onscroll=arrows
    earlier.onclick=()=>scroll.scrollBy(-scroll.clientWidth,0)
    more.onclick=()=>scroll.scrollBy(scroll.clientWidth,0)
    const tiles=tray.querySelectorAll<HTMLButtonElement>('[data-swap]')
    let selected=part
    function choose(candidate:Element,button:HTMLElement){
      const line=actions.preview(part.id,candidate.id)
      if(typeof line==='string'){message.textContent=line;confirm.disabled=true;return}
      selected=candidate
      const uses=count===1?'1 use':number(count)+' uses'
      $('.inspect-item small',bar).textContent='Original · '+shade(part.color)+' · '+uses+(cutaway?' · Cutaway':'')
      original.setAttribute('aria-pressed',String(button===original))
      for(const tile of tiles)tile.setAttribute('aria-pressed',String(tile===button))
      button.scrollIntoView({block:'nearest',inline:'nearest'})
      $('#swap-name',tray).textContent=(candidate===part?'Original':'Catalog preview')+' · '+label(candidate)
      confirm.disabled=!line
      const link=legoSearch(request.market,[candidate.id])
      const notice=[isPrint(candidate)?'Illustrative print':'',owned&&line?'Includes '+number(owned)+' owned':'',
        request.issues.has(candidate.id)?'LEGO issue reported':''].filter(Boolean).join(' · ')
      message.innerHTML=`<span>${notice?notice+' · ':''}${link?`<a href="${link}" target="_blank" rel="noopener noreferrer">Look up on LEGO ${icon('open',11)}</a>`:''}</span>
        <span id="swap-stock"></span>`
      if(line&&link&&location.protocol!=='file:'&&!request.issues.has(candidate.id)){
        const result=document.createElement('span')
        result.id='swap-lego'
        message.insertBefore(result,$('#swap-stock',tray))
        void previewListing(result,request.market,candidate.id)
      }
      if(line)partCheck($('#swap-stock',tray),request.market,line)
      else $('#swap-stock',tray).textContent='Original piece'
    }
    original.onclick=()=>choose(part,original)
    tiles.forEach((button,i)=>button.onclick=()=>choose(options[i],button))
    $('#cancel-swap',tray).onclick=cancel
    confirm.onclick=()=>{
      if(selected===part)return
      const result=actions.apply(part.id,selected.id)
      if(typeof result==='string'){message.textContent=result;return}
      // A replacement may already be in the queue. Merge it once and use
      // the new total for any later edit, even before returning to sourcing.
      const updated=result.rows.find(r=>r.part.id===selected.id)!
      const entry={line:updated,context:''}
      entries[index]=entry
      entries=entries.filter(e=>e===entry||e.line.part.id!==selected.id)
      index=entries.indexOf(entry)
      changed=true
      hideTray()
      heading(true)
      const focus=replace.hidden?back:replace
      focus.focus({preventScroll:true})
    }
    original.focus({preventScroll:true})
  }
  prev.onclick=()=>step(-1)
  next.onclick=()=>step(1)
  back.onclick=()=>close(true)
  replace.onclick=openTray
  step(0)
  if(request.replace)openTray()
  else requestAnimationFrame(()=>back.focus({preventScroll:true}))
  return {step,close,escape:()=>tray.hidden?close(true):cancel()}
}
