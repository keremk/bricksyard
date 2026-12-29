import { deliveryCurrency } from '../build/suppliers.ts'
import { spainDelivery,type StorePrice,type Gap } from '../build/comparison.ts'
import { pricePlans,planNames,type PlanKey,type Offers,type Choice } from '../build/price-plans.ts'
import { listingLife } from '../build/lego-check.ts'
import { requestLines,reviewWindow } from '../build/brick-quote.ts'
import type { Order,Line } from '../build/shopping.ts'
import type { Check } from '../build/sourcing.ts'
import { checkLego } from './lego-client.ts'
import { checking,quoteBasket,requestQuote,waitSeconds } from './quote-client.ts'
import { $,escape,number,dialogOpen,picture } from './controls.ts'
import { icon } from './icons.ts'

export function priceFormatter(market:string){
  const currency=deliveryCurrency(market)
  const formatter=new Intl.NumberFormat('en-IE',{style:'currency',currency,minimumFractionDigits:2})
  return (cents:number)=>formatter.format(cents/100)
}
const eur=priceFormatter('es-es')
const pieces=(n:number)=>number(n)+(n===1?' piece':' pieces')
const time=(t:number)=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
const keys=Object.keys(planNames) as PlanKey[]
const reason:Record<Gap['reason'],string>={
  soldOut:'LEGO sold out',unknown:'Unverified',reported:'Reported issue',unmatched:'No LEGO listing',unpriced:'No price'
}
export type Selection=Choice&{key:PlanKey;expires:number}

export function compareCosts(host:HTMLElement,market:string,country:string,order:Order,project:string,saved:Check|undefined,
  reports:(rows:Line[],balance:boolean)=>ReadonlySet<string>,remember:(check:Check)=>void,back:()=>void,
  choose:(selection:Selection,brick:boolean,id?:string)=>void,initial?:PlanKey){
  const money=priceFormatter(market)
  const ids=order.rows.filter(r=>r.need).map(r=>r.part.id)
  let active=true,timer=0,retryTimer=0
  $('ui-dialog-title').textContent='Compare prices · '+country
  host.innerHTML=`<div class="review-nav">
      <button class="edit-parts" id="back-shopping">${icon('left',16)} Back to parts</button>
      <strong>${pieces(order.needed)} needed</strong>
    </div><section id="price-result" aria-live="polite"></section>`
  const body=$('#price-result',host)
  const current=()=>active&&body.isConnected&&dialogOpen()
  const previous=$('#back-shopping',host)
  previous.onclick=back
  previous.focus({preventScroll:true})

  function amount(p:StorePrice){
    if(!p.count)return 'No price'
    if(p.subtotal===undefined)return eur(p.service!.total)+' + '+money(p.legoParts)
    return p.service&&!p.legoCount?eur(p.subtotal):money(p.subtotal)
  }
  function row(offers:Offers,key:PlanKey){
    const option=offers[key]
    const label=planNames[key]
    if('error' in option)return `<div class="cost-row unavailable" data-plan="${key}">
      <strong>${label}</strong><span>${escape(option.error)}</span></div>`
    const {now,gaps}=option.price
    const missing=order.needed-now.count
    const unresolved=gaps.some(g=>g.reason==='unknown'||g.reason==='unpriced')
    const status=missing?number(missing)+(unresolved?' unresolved':' missing'):'All priced'
    return `<button type="button" class="cost-row" data-plan="${key}" aria-controls="cost-detail" aria-pressed="false">
      <strong>${label}</strong>
      <span class="cost-qty">${number(now.legoCount)}<small> LEGO</small></span>
      <span class="cost-qty">${number(now.serviceCount)}<small> Brick Service</small></span>
      <span class="${missing?'problem':'positive'}">${status}</span>
      <strong class="cost-total">${amount(now)}${now.legoFees===undefined?'<small>+ LEGO fees</small>':''}</strong>
      ${icon('right',15)}
    </button>`
  }
  function detail(selection:Selection,checked:number){
    const {key,price:{now,full,gaps},check}=selection
    const note=selection.note??(key==='lego'?'LEGO first':key==='split'?'Brick Service first':'')
    const cost=now.service
    const missing=order.needed-now.count
    const line=(text:string,price:string)=>`<div class="bill-line"><span>${text}</span><strong>${price}</strong></div>`
    const bill=`${now.legoCount?line('LEGO · '+pieces(now.legoCount),money(now.legoParts))+
      line('LEGO delivery & fees',now.legoFees===undefined?'At LEGO':now.legoFees?money(now.legoFees):'Free'):''}
      ${cost?line('Brick Service · '+pieces(now.serviceCount),eur(cost.parts))+
      line('Brick Service delivery',eur(cost.shipping))+(cost.fee?line('Small-order fee',eur(cost.fee)):'')+
      (cost.duties?line('Duties',eur(cost.duties)):''):''}`
    const restock=missing&&full&&full.legoFees!==undefined&&full.subtotal!==undefined?
      `<small>If restocked at these prices · ${amount(full)} for all ${number(order.needed)}</small>`:''
    const panel=$('#cost-detail',body)
    panel.innerHTML=`<div class="cost-breakdown">
        <h2>${planNames[key]}<strong>${amount(now)}</strong></h2>
        <small>${note?escape(note)+' · ':''}${number(now.count)} of ${pieces(order.needed)}${now.legoFees===undefined?' · Before LEGO delivery & fees':''}</small>
        ${bill}
        <div class="cost-actions">
          ${now.legoCount?`<button class="outline" data-target="lego">View LEGO list ${icon('right',14)}</button>`:''}
          ${cost?`<button class="outline" data-target="brick">View quote ${icon('right',14)}</button>`:''}
        </div>
      </div>
      <div class="cost-availability">
        <h2>${missing?pieces(missing)+' still needed':'Every piece priced'}</h2>
        ${restock}
        ${gaps.length?`<div class="cost-gaps">${gaps.map(({line:{part,need},reason:why})=>`
          <button data-target="lego" data-element="${part.id}">
            ${picture(part.id)}
            <span>${escape(part.name)} × ${number(need)}<small>#${part.id}</small></span>
            <span class="problem">${reason[why]} ${icon('right',13)}</span>
          </button>`).join('')}</div>`:'<small>No missing elements in this check.</small>'}
      </div>`
    $('#cost-time',body).textContent='LEGO '+time(checked)+(check?' · Brick Service '+time(check.quote.checked):'')
    for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-target]'))
      button.onclick=()=>{
        if(Date.now()>=selection.expires)return expire()
        choose(selection,button.dataset.target==='brick',button.dataset.element)
      }
  }
  function expire(){
    body.innerHTML='<div class="cost-progress">Prices have expired. <button class="outline">Check again</button></div>'
    $('button',body).onclick=()=>void run()
  }
  async function run(refresh=false){
    clearTimeout(timer)
    clearTimeout(retryTimer)
    body.innerHTML='<div class="cost-progress" role="status">Checking LEGO listings and the Brick Service quote…</div>'
    const substitutions=saved?.quote.matches.filter(m=>m.alternative).map(m=>m.id)??[]
    const skip=substitutions.length?new Set([...saved!.skip,...substitutions]):new Set<string>()
    const reuse=!refresh&&saved&&Date.now()-saved.quote.checked<reviewWindow&&!substitutions.length&&saved.quote.cost
    const eligible=requestLines(order,skip).length>0
    const pending=checking(project,market,order)
    const request=pending??(!reuse&&eligible?requestQuote(project,market,order,skip):undefined)
    const [lego,response]=await Promise.all([checkLego(market,ids,current,true,refresh),request])
    if(!current())return
    if(response&&'check' in response){
      saved=response.check
      remember(saved)
    }
    const check=response&&'error' in response?undefined:saved
    const unavailable=response&&'error' in response?response.error:
      !eligible?'No eligible pieces for Brick Service.':
      check?.quote.matches.some(m=>m.alternative)?'Substitutes excluded. Refresh to check exact parts.':
      waitSeconds()?'Brick Service is temporarily rate limited.':undefined
    const revision=check?.quote.checked??lego.checked
    const offers=await pricePlans(order,market,check,lego,reports,basket=>{
      $('.cost-progress',body).textContent='Checking delivery and fees for '+pieces(basket.needed)+' at Brick Service…'
      return quoteBasket(project,market,revision,basket)
    },unavailable,current)
    if(!current())return
    let expiry=lego.checked+listingLife
    for(const offer of Object.values(offers)){
      if('check' in offer&&offer.check)expiry=Math.min(expiry,offer.check.quote.checked+reviewWindow)
    }
    if(expiry<=Date.now())return expire()
    body.innerHTML=`<div class="cost-table" role="group" aria-label="Choose a price breakdown">
        <div class="cost-head"><span>Option</span><span>LEGO</span><span>Brick Service</span><span>Coverage</span><span>Cost now</span></div>
        ${keys.map(key=>row(offers,key)).join('')}
      </div>
      <section id="cost-detail"></section>
      <div class="cost-notes"><span>${market==='es-es'?`<a href="${spainDelivery}" target="_blank" rel="noopener noreferrer">Standard delivery ${icon('open',12)}</a> · `:''}Quantities unconfirmed</span>
      <span id="cost-time"></span><button id="refresh-costs" class="edit-parts">Refresh prices</button></div>`
    const buttons=body.querySelectorAll<HTMLButtonElement>('button[data-plan]')
    function select(key:PlanKey){
      const option=offers[key]
      if('error' in option)return
      initial=key
      for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.plan===key))
      detail({...option,key,expires:expiry},lego.checked)
    }
    for(const button of buttons)button.onclick=()=>select(button.dataset.plan as PlanKey)
    select(initial&&'price' in offers[initial]?initial:'price' in offers.best?'best':'full')
    const retry=$<HTMLButtonElement>('#refresh-costs',body)
    const seconds=Math.max(waitSeconds(),Math.ceil((lego.retryAt-Date.now())/1000))
    if(seconds>0){
      retry.disabled=true
      retry.textContent='Try again after '+time(Date.now()+seconds*1000)
      retryTimer=window.setTimeout(()=>{if(retry.isConnected){retry.disabled=false;retry.textContent='Refresh prices'}},seconds*1000)
    }
    retry.onclick=()=>void run(true)
    timer=window.setTimeout(()=>{if(current())expire()},expiry-Date.now()+1)
  }
  void run()
  return ()=>{active=false;clearTimeout(timer);clearTimeout(retryTimer)}
}
