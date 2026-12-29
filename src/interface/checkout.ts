import { checkoutLink,checkoutPath,reviewWindow,sameCost,type ServiceQuote } from '../build/brick-quote.ts'
import type { Plan } from '../build/sourcing.ts'
import { download } from '../project/transfer.ts'
import { markets,pickFiles,type Line } from '../build/shopping.ts'
import { shade } from '../catalog/parts.ts'
import { $,check,escape,number,picture,type UiCheckboxElement } from './controls.ts'
import { icon } from './icons.ts'

export interface Attempt {
  key:string
  pending?:boolean
  warning?:string
  receipt?:{expires:string;url?:string}
}

const eur=new Intl.NumberFormat('en-US',{style:'currency',currency:'EUR'})
const money=(cents:number)=>eur.format(cents/100)
const count=(n:number)=>number(n)+(n===1?' piece':' pieces')

export function checkout(body:HTMLElement,market:string,quote:ServiceQuote,plan:Plan,attempt:Attempt,code:string,
  back:()=>void,resolve:()=>void,onLiveSubmit:()=>void,lego?:Line[]){
  const parcel=plan.groups.find(g=>g.shop==='wlwyb')
  const cost=quote.cost
  if(!parcel||!plan.canCheckout||!cost)return back()
  const mode=quote.checkoutMode??'simulation'
  const preview=mode==='simulation'
  const country=markets.find(m=>m[0]===market)![1]
  const rows=parcel.rows
  const files=pickFiles({rows:lego??plan.rows.filter(r=>r.rest).map(r=>({...r.line,need:r.rest}))})
  const atLego=lego?.reduce((n,l)=>n+l.need,0)??0
  $('ui-dialog-title').textContent='Review checkout'
  body.innerHTML=`<div class="review-nav">
    <button class="edit-parts" id="back-stores">${icon('left',16)} Back to parts</button>
    <strong class="mode">${preview?'Simulation · No order will be created':'Live checkout · Payment at the store'}</strong>
    </div>
    <div class="payment-review"><div>
      <h2>Brick Service</h2>
      <p>Ship to ${country} · ${number(rows.length)} different elements</p>
      <div class="included">${icon('done',18)} ${number(plan.exact)} of ${count(plan.exact+plan.rest)} included</div>
      <details class="quote-review"><summary>See included parts and quantities</summary>
        <div class="quote-lines">${rows.map(r=>`<div>${picture(r.part.id)}<span>${escape(r.part.name)}<small>${escape(shade(r.part.color))} · #${r.part.id}</small></span><span>× ${number(r.need)}</span></div>`).join('')}</div>
      </details>
      ${plan.rest?`<section class="separate">
        <h3>${lego?number(atLego)+' at LEGO · '+number(plan.rest-atLego)+' still needed':count(plan.rest)+' outside this checkout'}</h3>
        <div class="lego-report">
          <button class="edit-parts" id="review-missing">Review these pieces ${icon('right',14)}</button>
          ${files.map((_,n)=>`<button class="edit-parts" data-remainder="${n}">${icon('export',14)} Save ${lego?'LEGO':'remaining'} CSV${files.length>1?' '+(n+1)+' / '+files.length:''}</button>`).join('')}
        </div>
      </section>`:'<p>All needed pieces are included. Owned pieces are excluded.</p>'}
    </div>
    <section class="bill">
      <h3>Quoted total for ${count(plan.exact)}</h3>
      ${[['Parts',cost.parts],['Shipping',cost.shipping],['Small-order fee',cost.fee],['Duties',cost.duties]].map(([label,n],i)=>
        i<2||n?`<div class="bill-line"><span>${label}</span>${money(Number(n))}</div>`:'').join('')}
      <div class="bill-line grand"><strong>Total · EUR</strong><strong>${money(cost.total)}</strong></div>
      <p>${escape(quote.vat??'')}${quote.dispatch?' · Ships by '+escape(quote.dispatch)+' if paid today':''}</p>
      <div id="handoff" aria-live="polite"></div>
    </section></div>`
  const panel=$('#handoff',body)
  const previous=$<HTMLButtonElement>('#back-stores',body)
  previous.onclick=back
  if(plan.rest)$('#review-missing',body).onclick=resolve
  for(const button of body.querySelectorAll<HTMLButtonElement>('[data-remainder]')){
    const i=Number(button.dataset.remainder)
    button.onclick=()=>download(files[i],code+(lego?'-lego-'+atLego:'-lego-outside-quote-'+plan.rest)+(files.length>1?'-'+(i+1):'')+'.csv','text/csv')
  }

  function draw(){
    const {receipt,warning,pending}=attempt
    previous.disabled=!!pending
    if(plan.rest)$<HTMLButtonElement>('#review-missing',body).disabled=!!pending
    if(receipt){
      const expired=Date.parse(receipt.expires)<=Date.now()
      panel.innerHTML=preview?`<div class="review" id="simulation-result"><strong>Preview complete</strong>
        <p>${count(plan.exact)} · ${money(cost!.total)}. No checkout request reached the store. No order or payment was created.</p></div>`:
        expired?'<p>This checkout expired. Return to stores for a new quote.</p>':
        `<p>Your unpaid checkout expires ${escape(new Date(receipt.expires).toLocaleString())}. Open the link before closing this window. Verify the total and pay only at the store.</p>
          <a class="action primary" target="_blank" rel="noopener noreferrer" href="${escape(receipt.url!)}">Continue to checkout ${icon('open',15)}</a>`
      return
    }
    if(warning||Date.now()-quote.checked>reviewWindow){
      panel.innerHTML='<p class="problem" role="alert">'+escape(warning??'This quote is older than 15 minutes. Return to stores and refresh it.')+'</p>'
      return
    }
    if(pending){panel.textContent=preview?'Preparing preview…':'Checking the price again. Keep this window open…';return}
    panel.innerHTML=`<p>${preview?'See what would go to the store. This simulation sends nothing to the supplier.':'We’ll recheck the price, then create an unpaid order valid for 24 hours. Enter your details and pay on the supplier’s site.'}</p>
      ${check('checkout-consent',`<span>I’ve reviewed the ${count(plan.exact)} for ${money(cost!.total)}. ${plan.rest?count(plan.rest)+' will be left out.':''} ${preview?'':'Create this unpaid order.'}</span>`)}
      <button class="primary" id="send-checkout" disabled>${preview?'Simulate checkout':'Create unpaid checkout'} ${icon('right',16)}</button>`
    const box=$<UiCheckboxElement>('#checkout-consent',panel)
    const send=$<HTMLButtonElement>('#send-checkout',panel)
    box.onchange=()=>send.disabled=box.checked!==true
    send.onclick=async()=>{
      if(attempt.pending||attempt.receipt||box.checked!==true||!cost)return
      if(Date.now()-quote.checked>reviewWindow)return draw()
      if(!preview)onLiveSubmit()
      attempt.pending=true
      draw()
      const path=import.meta.env.DEV?'http://127.0.0.1:5193'+checkoutPath:checkoutPath
      try{
        const response=await fetch(path,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
          signal:AbortSignal.timeout(45000),headers:{'Content-Type':'application/json'},
          body:JSON.stringify({mode,country:quote.country,lines:rows.map(r=>({id:r.part.id,qty:r.need})),
            key:attempt.key,cost,checked:quote.checked,consent:true})})
        const data=await response.json()
        if(response.status===409||response.status===429||response.status===400){
          attempt.warning=response.status===429?'Too many requests. Wait a minute and refresh the quote.':
            'The quote, selection or checkout mode needs a new check. Return to stores and refresh the quote.'
          return
        }
        const url=checkoutLink(data.url)
        if(!response.ok||data.mode!==mode||data.pieces!==plan.exact||!sameCost(data.cost,cost)||
          !(Date.parse(data.expires)>Date.now())||(preview?data.url!==null:!url))throw Error()
        attempt.receipt={expires:data.expires,url}
      }catch{
        attempt.warning=preview?'Preview unavailable. No order was created. Return to stores and refresh the quote.':
          'We could not verify the checkout. An unpaid order may already exist. Check with the store before trying again.'
      }finally{
        attempt.pending=false
        if(panel.isConnected)draw()
      }
    }
  }
  draw()
  previous.focus({preventScroll:true})
}
