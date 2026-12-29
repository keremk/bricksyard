import type { LegoPrices } from '../build/comparison.ts'
import { legoSearch } from '../build/lego-check.ts'
import { localShop,type Line } from '../build/shopping.ts'
import { alternatives } from '../build/sourcing.ts'
import { legoSupply,serviceSupply,type Rejection } from '../build/supply.ts'
import { shade,type Element } from '../catalog/parts.ts'
import { $,escape,number,picture } from './controls.ts'
import { icon } from './icons.ts'
import { checkLego } from './lego-client.ts'
import { euro,priceFormatter } from './pricing.ts'
import { partLookup,waitSeconds } from './quote-client.ts'

interface Request {line:Line;market:string;priced:boolean;issues:ReadonlyMap<string,Rejection>}
interface Actions {
  preview:(to:string)=>Line|string|undefined
  cancel:()=>void
  apply:(to:string)=>string
  learn:(found:LegoPrices)=>void
}
const compact=matchMedia('(max-width: 760px)')

// Try a piece on the model first. Only the Replace button changes the set.
export function replacements(panel:HTMLElement,{line,market,priced,issues}:Request,actions:Actions){
  const {part,count}=line,options=alternatives(part)
  const stage=$('#stage'),tray=document.createElement('section')
  tray.id='replacement-tray'
  tray.className='surface'
  tray.setAttribute('aria-label','Replace '+part.name)
  const label=(p:Element)=>p.name+' · '+shade(p.color)
  // One tile takes the Tab key. The arrows move between them.
  const tile=(p:Element)=>`<button type="button" data-swap="${p.id}" tabindex="${p===part?0:-1}" aria-pressed="false" aria-label="${escape((p===part?'Original, ':'')+label(p))}"
    data-tip="${escape(label(p))}">${picture(p.id)}<span>${p===part?'Original':''}</span></button>`
  const online=location.protocol!=='file:',lego=online&&localShop(market)
  tray.innerHTML=`<div class="swap-heading"><strong id="swap-name" aria-live="polite">Replace ${escape(part.name)}</strong>
      <button type="button" class="soft" id="cancel-swap">Cancel</button></div>
    <div class="swap-options">${tile(part)}
      <button type="button" class="icon" id="swap-prev" tabindex="-1" aria-label="Earlier replacements" hidden>${icon('left',16)}</button>
      <div class="swap-scroll">${options.map(tile).join('')}</div>
      <button type="button" class="icon" id="swap-next" tabindex="-1" aria-label="More replacements" hidden>${icon('right',16)}</button></div>
    <div class="swap-footer"><div id="swap-message" role="status">Pick one to see it on the model.</div>
      <button type="button" id="apply-swap" class="primary" disabled>${count===1?'Replace piece':'Replace all '+number(count)}</button></div>`
  // On a phone the tray takes the panel's place, so the model stays in view.
  const place=()=>(compact.matches?panel:stage).append(tray)
  place()
  compact.addEventListener('change',place)
  const confirm=$<HTMLButtonElement>('#apply-swap',tray),message=$('#swap-message',tray),scroll=$('.swap-scroll',tray)
  const earlier=$<HTMLButtonElement>('#swap-prev',tray),more=$<HTMLButtonElement>('#swap-next',tray)
  function arrows(){
    earlier.disabled=scroll.scrollLeft<1
    more.disabled=scroll.scrollLeft+scroll.clientWidth>=scroll.scrollWidth-1
  }
  const resize=new ResizeObserver(()=>{
    stage.style.setProperty('--tray',compact.matches?'0px':tray.offsetHeight+'px')
    earlier.hidden=more.hidden=true
    earlier.hidden=more.hidden=scroll.scrollWidth<=scroll.clientWidth
    arrows()
  })
  resize.observe(tray)
  scroll.onscroll=arrows
  earlier.onclick=()=>scroll.scrollBy(-scroll.clientWidth,0)
  more.onclick=()=>scroll.scrollBy(scroll.clientWidth,0)

  let found:LegoPrices|undefined,chosen=part,row:Line|undefined
  let tiles=[...tray.querySelectorAll<HTMLButtonElement>('[data-swap]')]
  const money=priceFormatter(market)
  function price(p:Element,need=1){
    return found?legoSupply({...line,part:p,need},found.listings,found.prices,issues.get(p.id)):undefined
  }
  // LEGO is the store that prices every tile at once.
  function mark(){
    for(const button of tiles){
      const p=button.dataset.swap===part.id?part:options.find(o=>o.id===button.dataset.swap)!
      const s=price(p,line.need),caption=$('span:last-child',button)
      if(!s||p===part)continue
      const unit=found!.prices.get(p.id)
      caption.textContent=s.state==='ok'?unit?money(unit):'':s.state==='none'?'Out':''
      caption.title=s.detail
      button.classList.toggle('out',s.state==='none')
    }
    if(chosen!==part)return
    // Those LEGO doesn't have go last, unless the builder is already choosing.
    const out=tiles.filter(t=>t.classList.contains('out'))
    scroll.append(...out)
    tiles=[...tiles.filter(t=>!out.includes(t)),...out]
    message.textContent='Pick one to see it on the model. Prices are LEGO’s, per piece.'
  }
  function describe(){
    if(!row||chosen===part)return
    const s=price(chosen,row.need),unit=found?.prices.get(chosen.id)
    const link=legoSearch(market,[chosen.id])
    const known=serviceSupply({...row,part:chosen})
    message.innerHTML=`${lego?`<span>LEGO: ${s?.state==='ok'&&unit?'<b>'+money(unit)+' each</b>':s&&s.state!=='unchecked'?escape(s.detail||'Available'):'Not checked'}
        ${link?`<a href="${link}" target="_blank" rel="noopener noreferrer">Open LEGO ${icon('open',11)}</a>`:''}</span>`:''}
      ${online&&market?`<span>Brick Service: <span id="swap-stock">${known.state==='none'?escape(known.detail):''}</span></span>`:''}
      ${!online?'<span>Compatible with this set</span>':''}`
    const nowhere=s?.state==='none'&&known.state==='none'
    confirm.disabled=nowhere
    confirm.title=nowhere?'Neither store has this part':''
    if(online&&market&&known.state!=='none')ask($('#swap-stock',message),{...row,part:chosen})
  }
  // The store limits how often it can be asked, so one part needs a click.
  function ask(host:HTMLElement,line:Line){
    const lookup=partLookup(market,line)
    const show=(quote:NonNullable<typeof lookup.cached>['quote'])=>{
      const s=serviceSupply(line,{matches:new Map(quote.matches.map(m=>[m.id,m])),skip:new Set(),blocked:quote.blocked})
      host.innerHTML=s.state==='ok'&&s.cents?'<b>'+euro(s.cents/s.count)+' each</b>':escape(s.detail||s.label)
    }
    if(lookup.cached)return show(lookup.cached.quote)
    host.innerHTML='<button type="button" class="link">Check price</button>'
    const button=$<HTMLButtonElement>('button',host)
    button.onclick=async()=>{
      const request=lookup.request()
      if(!request){button.textContent='Busy. Try again in '+waitSeconds()+' s';return}
      button.disabled=true
      button.textContent='Checking…'
      const result=await request
      if(!button.isConnected)return
      if('check' in result)return show(result.check.quote)
      button.disabled=false
      button.textContent='Failed · Retry'
      button.title=result.error
    }
  }
  function choose(next:Element,button:HTMLElement){
    const result=actions.preview(next.id)
    if(typeof result==='string'){
      message.textContent=result
      confirm.disabled=true
      return
    }
    chosen=next
    row=result
    for(const t of tiles){
      t.setAttribute('aria-pressed',String(t===button))
      t.tabIndex=t===button?0:-1
    }
    button.scrollIntoView({block:'nearest',inline:'nearest'})
    $('#swap-name',tray).textContent=(next===part?'Original · ':'')+label(next)+' · #'+next.id
    confirm.disabled=!row
    if(row)describe()
    else message.textContent='The piece in your set now.'
  }
  const order=[part,...options]
  tiles.forEach((button,i)=>{button.onclick=()=>choose(order[i],button)})
  $('#cancel-swap',tray).onclick=actions.cancel
  confirm.onclick=()=>{
    if(chosen===part||confirm.disabled)return
    const error=actions.apply(chosen.id)
    if(error)message.textContent=error
  }
  tray.onkeydown=e=>{
    const at=tiles.indexOf(e.target as HTMLButtonElement)
    if(at<0||!['ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault()
    const next=tiles[at+(e.key==='ArrowLeft'?-1:1)]
    next?.focus()
    next?.click()
  }
  if(priced&&lego)void checkLego(market,options.map(p=>p.id),()=>tray.isConnected,true).then(result=>{
    if(!tray.isConnected)return
    found=result
    actions.learn(result)
    mark()
    describe()
  })
  tiles[0].focus({preventScroll:true})
  return {
    cancel:actions.cancel,
    close:()=>{
      resize.disconnect()
      compact.removeEventListener('change',place)
      stage.style.removeProperty('--tray')
      tray.remove()
    }
  }
}
