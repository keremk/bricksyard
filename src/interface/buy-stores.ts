import type { Choice,StoreChoice } from '../build/price-plans.ts'
import type { StorePrice } from '../build/comparison.ts'
import { spainDelivery } from '../build/comparison.ts'
import type { Line } from '../build/shopping.ts'
import { shade } from '../catalog/parts.ts'
import type { Buying,View } from './buying.ts'
import { $,escape,number,picture } from './controls.ts'
import { icon } from './icons.ts'
import { euro,pieces,priceFormatter } from './pricing.ts'

const names:Record<StoreChoice,string>={both:'Both stores',lego:'LEGO only',service:'Brick Service only'}

// Two currencies stay two amounts. LEGO's delivery is only added where it is known.
export function amount(shop:Buying,{price:{now}}:Choice){
  const money=priceFormatter(shop.market)
  if(now.subtotal===undefined)return euro(now.service!.total)+' + '+money(now.legoParts)
  return now.service&&!now.legoCount?euro(now.subtotal):money(now.subtotal)
}
const line=(label:string,price:string)=>`<span>${label}</span><b>${price}</b>`
export function legoBill(shop:Buying,now:StorePrice,name=''){
  const money=priceFormatter(shop.market)
  const rates=shop.market==='es-es'?`<a href="${spainDelivery}" target="_blank" rel="noopener noreferrer">Delivery ${icon('open',11)}</a>`:'Delivery'
  return line(name+pieces(now.legoCount),money(now.legoParts))+
    line(rates,now.legoFees===undefined?'Shown at LEGO':now.legoFees?money(now.legoFees):'Free')
}
export function serviceBill({service:cost,serviceCount}:StorePrice,name=''){
  if(!cost)return ''
  return line(name+pieces(serviceCount),euro(cost.parts))+line('Delivery',euro(cost.shipping))+
    (cost.fee?line('Small-order fee',euro(cost.fee)):'')+(cost.duties?line('Duties',euro(cost.duties)):'')
}

// Parts nobody in this order can supply. The picture shows them in the model.
export function gapList(host:HTMLElement,shop:Buying,gaps:Line[],title:string){
  if(!gaps.length)return
  const count=gaps.reduce((n,l)=>n+l.need,0),first=gaps.slice(0,3)
  const section=document.createElement('section')
  section.className='buy-gaps'
  section.innerHTML=`<h2>${title} <span>${pieces(count)}</span></h2>${first.map(({part,need})=>`<div class="buy-gap">
      <button type="button" data-find-part="${part.id}" aria-pressed="false" aria-label="Show ${escape(part.name)} in the model">${picture(part.id)}
        <span><strong>${escape(part.name)}</strong> × ${number(need)}<small>${escape(shade(part.color))} · ${escape(shop.why(part.id))}</small></span></button>
      ${shop.canSwap(part)?`<button type="button" class="outline" data-swap-part="${part.id}">Replace</button>`:''}</div>`).join('')}
    ${gaps.length>first.length?`<button type="button" class="link" id="all-gaps">Show all ${number(gaps.length)} parts</button>`:''}`
  host.append(section)
  for(const button of section.querySelectorAll<HTMLElement>('[data-find-part]'))button.onclick=()=>{
    const on=button.getAttribute('aria-pressed')!=='true'
    for(const b of section.querySelectorAll('[data-find-part]'))b.setAttribute('aria-pressed',String(b===button&&on))
    shop.select(on?button.dataset.findPart!:'')
  }
  for(const button of section.querySelectorAll<HTMLElement>('[data-swap-part]'))button.onclick=()=>shop.swap(button.dataset.swapPart!)
  const all=section.querySelector<HTMLElement>('#all-gaps')
  if(all)all.onclick=()=>shop.list(shop.basket?.key==='service'?'service':'lego')
}

export function storesView(body:HTMLElement,shop:Buying):View{
  const {plans,basket}=shop
  const card=({key,choice,best}:NonNullable<typeof plans>['baskets'][number])=>{
    const {now}=choice.price
    const missing=shop.order.needed-now.count,on=key===basket?.key
    const orders=key==='both'?'2 orders':'1 order'
    // The LEGO half is the same order, so the rest is what the extra pieces cost.
    const alone=key==='both'&&!plans!.baskets.some(b=>b.best)?plans!.baskets.find(b=>b.key==='lego')?.choice.price.now:undefined
    const more=alone&&alone.legoCount===now.legoCount&&alone.legoParts===now.legoParts&&now.service?
      `<small>${euro(now.service.total)} more than LEGO only, for ${pieces(now.serviceCount)}</small>`:''
    return `<div class="plan" ${on?'data-on':''}><label><input type="radio" name="store-choice" value="${key}" ${on?'checked':''}>
        <strong>${names[key]}${best?' <span class="tag">Best price</span>':''}</strong><strong class="sum">${amount(shop,choice)}</strong>
        <small>${orders} · ${missing?`<span class="no">${pieces(missing)} missing</span>`:'All '+pieces(shop.order.needed)}${now.legoFees===undefined?' · LEGO delivery not included':''}</small>${more}</label>
      ${on?`<div class="lines">${now.legoCount?legoBill(shop,now,'<strong>LEGO</strong> · '):''}${serviceBill(now,'<strong>Brick Service</strong> · ')}</div>`:''}</div>`
  }
  const failed=(['lego','service'] as const).filter(s=>shop.sells[s]&&shop.errors[s])
  body.innerHTML=`<div class="buy-scroll"><div class="plans" role="radiogroup" aria-label="Where to buy">
      ${plans?.busy?'<div class="plan waiting" role="status"><strong>Both stores</strong><span>Finding the cheapest split…</span></div>':''}
      ${plans?.baskets.map(card).join('')??''}</div>
    ${plans&&!plans.busy&&!plans.baskets.length?'<p class="buy-tip">Neither store can price these parts right now.</p>':''}
    ${failed.map(s=>`<p class="buy-tip">${escape(shop.errors[s]!)} <button type="button" class="link" data-again>Try again</button></p>`).join('')}
    ${plans?.note?`<p class="buy-tip">${escape(plans.note)} ${plans.retry?'<button type="button" class="link" id="replan">Try again</button>':''}</p>`:''}
  </div>`
  for(const input of body.querySelectorAll<HTMLInputElement>('input[name=store-choice]'))
    input.onchange=()=>shop.choose(input.value as StoreChoice)
  for(const again of body.querySelectorAll<HTMLElement>('[data-again]'))again.onclick=()=>void shop.look()
  const retry=body.querySelector<HTMLElement>('#replan')
  if(retry)retry.onclick=()=>shop.replan()
  if(basket)gapList($('.buy-scroll',body),shop,basket.choice.price.gaps.map(g=>g.line),'Missing from this option')
  return {}
}
