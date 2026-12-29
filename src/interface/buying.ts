import { localShop,markets,pickABrick,pickFiles,type Line,type Order } from '../build/shopping.ts'
import { download } from '../project/transfer.ts'
import { $,escape,number,picker,dialogOpen,type UiSelectElement } from './controls.ts'
import { icon } from './icons.ts'
import { quoteCheck } from './quote-check.ts'
import { savedQuotes,forgetBaskets } from './quote-client.ts'
import { reviewWindow,requestLines } from '../build/brick-quote.ts'
import { pref } from '../project/store.ts'
import { sourcePlan,type Check,type Plan } from '../build/sourcing.ts'
import { compareCosts,type Selection } from './pricing.ts'
import { planNames } from '../build/price-plans.ts'
import { legoStatus } from './lego-status.ts'
import { readIssues,signature,type Issue,type Listings } from '../build/lego-check.ts'
import type { Review } from './inspect-parts.ts'
import { resolution,type Actions,type Position } from './resolution.ts'
import { checkout,type Attempt } from './checkout.ts'

const money=new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'})
const time=(date:number)=>new Date(date).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
const pieces=(n:number)=>number(n)+(n===1?' piece':' pieces')
const online=location.protocol!=='file:'

export function buying(host:HTMLElement,code:string,market:string,changeMarket:(value:string)=>void,
  showParts:()=>void,project:string,actions:Actions){
  let order:Order,standard:Check|undefined,attempt:Attempt|undefined
  let selected:Selection|undefined
  let review:Review|undefined
  let lego=false,whole=false
  let position:Position
  let release:(()=>void)|undefined
  let stopListings:(()=>void)|undefined
  let timer=0
  const splitKey=()=>'brick-split.'+market+'.'+project
  // A report only applies to the file it checked. Keep the two scopes separate
  // so a report about four helmets cannot flag a later request for just two.
  const key=(balance:boolean)=>'lego-report.'+(balance?'remaining.':'full.')+market+'.'+project
  function reportHistory(balance:boolean){
    try{
      const raw=JSON.parse(pref.get(key(balance))??'[]')
      return (Array.isArray(raw)?raw:[raw]).filter(entry=>typeof entry?.request==='string'&&
        Number.isSafeInteger(entry.imported)&&entry.imported<=Date.now()&&Date.now()-entry.imported<86400000)
    }catch{return []}
  }
  function loadReport(request:Line[],balance:boolean){
    const issues=new Map<string,Issue>()
    let imported=0
    try{
      const bill=signature(request)
      const data=reportHistory(balance).find(entry=>entry.request===bill)
      if(Array.isArray(data?.issues)){
        const counts=new Map(request.map(l=>[l.part.id,l.need]))
        imported=data.imported
        for(const issue of data.issues)
          if(typeof issue?.id==='string'&&typeof issue.error==='string'&&Number.isInteger(issue.quantity)&&
             issue.quantity>0&&issue.quantity<=(counts.get(issue.id)??0))issues.set(issue.id,issue)
      }
    }catch{/* A missing report is an unknown result. */}
    return {issues,imported}
  }
  function stop(){
    clearTimeout(timer)
    stopListings?.()
    stopListings=undefined
    release?.()
    release=undefined
  }
  function reset(){
    selected=undefined
    standard=online?savedQuotes.restore(project,market,order):undefined
    attempt=undefined
    whole=false
    lego=!online||localShop(market)&&pref.get('favorite-store')==='lego'
    position={active:review?.active??'',query:'',filter:!!review||lego||!!standard}
  }
  function draw(){
    stop()
    if(online&&!attempt){
      const saved=savedQuotes.restore(project,market,order)
      if(saved&&(!standard||saved.quote.checked>standard.quote.checked))standard=saved
    }
    host.scrollTop=0
    $('ui-dialog-title').textContent='Buy bricks'
    if(!order.needed){
      host.innerHTML='<div class="nothing"><h2>Nothing left to buy</h2><button class="outline" id="edit-list">Parts list</button></div>'
      $('#edit-list',host).onclick=showParts
      return
    }
    const check=selected?selected.check:standard
    const plan=sourcePlan(order,market,check)
    const split=!!plan.exact&&!!plan.rest&&!check?.quote.matches.some(m=>m.alternative)
    const balance=split&&(!lego||!whole)
    const remaining=lego&&balance
    const request=balance?plan.rows.filter(r=>r.rest).map(r=>({...r.line,need:r.rest})):order.rows.filter(r=>r.need)
    if(!selected&&online&&(check||review?.recheck))pref.set(splitKey(),(split||!check)?'yes':'no')
    const {issues,imported}=loadReport(request,balance)
    const quote=check?.quote
    const locationName=markets.find(m=>m[0]===market)![1]
    const direct=localShop(market)
    host.innerHTML=`<div class="shopping-top">
      <div id="shop-options" role="group" aria-label="Preferred store">
        ${online?`<button data-option="wlwyb" aria-pressed="${!lego}"><strong>Brick Service</strong><small>We Love What You Build</small></button>`:''}
        ${direct||!online?`<button data-option="lego" aria-pressed="${lego}"><strong>LEGO Pick a Brick</strong><small>${online?'Check listings':'Check on LEGO.com'}</small></button>`:''}
      </div>
      ${direct&&online?`<button id="compare-prices" type="button" class="outline">${selected?'Back to prices':'Compare prices'}</button>`:''}
      <label class="field">Ship to ${picker('market','Ship to',markets,market)}</label>
      <button id="edit-list" class="edit-parts">${icon('list',15)} Parts list</button>
    </div>
    <div id="order-steps"></div>
    <div id="shopping-body"></div>`
    const region=$<UiSelectElement>('#market',host)
    region.onchange=()=>{
      market=String(region.value)
      changeMarket(market)
      review=undefined
      reset()
      draw()
    }
    $('#edit-list',host).onclick=()=>{stop();showParts()}
    for(const button of host.querySelectorAll<HTMLButtonElement>('[data-option]'))button.onclick=()=>{
      if(lego===(button.dataset.option==='lego'))return
      lego=button.dataset.option==='lego'
      if(selected&&(!selected.check||!split)){selected=undefined;attempt=undefined}
      whole=false
      pref.set('favorite-store',button.dataset.option!)
      review=undefined
      position={active:position.active,query:'',filter:lego||!!check}
      draw()
    }
    const panel=$('#order-steps',host)
    const content=$('#shopping-body',host)
    const eligible=requestLines(order,new Set()).reduce((n,r)=>n+r.qty,0)
    const expired=selected&&Date.now()>=selected.expires
    const updateFiles=lego&&!expired?legoPanel(panel,direct,locationName,plan,split,remaining,request,issues,imported):undefined
    if(direct&&online)$('#compare-prices',host).onclick=()=>{
      stop()
      host.scrollTop=0
      release=compareCosts(host,market,locationName,order,project,standard,
        (lines,balance)=>new Set(loadReport(lines,balance).issues.keys()),
        next=>{standard=next;if(!selected)attempt=undefined},
        ()=>{
          // A comparison can create the first quote while viewing the full LEGO list.
          if(selected){selected=undefined;attempt=undefined;whole=lego}
          else if(updateFiles&&!remaining)whole=true
          draw()
        },(selection,brick,id)=>{
          if(selection.check?.quote!==selected?.check?.quote)attempt=undefined
          selected=selection
          lego=!brick
          whole=!selection.check
          review=undefined
          position={active:id??'',query:'',filter:false}
          draw()
        },selected?.key)
    }
    if(selected){
      $('ui-dialog-title').textContent=planNames[selected.key]+' · '+locationName
      if(expired){
        panel.innerHTML='<div class="quote-summary">This comparison expired. <button class="outline" id="recompare">Compare again</button></div>'
        $('#recompare',panel).onclick=()=>$('#compare-prices',host).click()
        return
      }
    }
    if(!lego){
      const headline=selected?pieces(plan.exact)+' at Brick Service':quote?number(plan.exact)+(plan.expired?' in saved quote':' quoted')+
        (plan.rest?' · '+number(plan.rest)+' outside quote':' of '+number(order.needed)):
        (review?.recheck?'Build changed · ':'')+pieces(order.needed)+' needed'
      const total=plan.canCheckout&&quote?.cost?money.format(quote.cost.total/100):''
      const substitutes=quote?.matches.some(m=>m.alternative)
      const description=quote?(plan.expired?'Expired · ':check?.restored?'Saved · ':'Checked ')+time(quote.checked)+
        (substitutes?' · Substitute offer excluded':quote.blocked?' · No usable quote':' · Stock unverified'):
        !eligible?'No verified part matches for Brick Service':
        (direct?'Brick Service prices eligible pieces. LEGO checks the rest.':'Send part IDs, colors, quantities and destination for pricing')+
        (eligible<order.needed?' · '+number(order.needed-eligible)+' excluded':'')
      panel.innerHTML=`<div class="quote-summary">
        <div><strong id="source-count">${headline}</strong><small>${description}</small></div>
        <div class="quote-buttons">
          ${selected?'':`<button type="button" class="${quote?'soft':'primary'}" id="check-price"></button>`}
          ${total?`<button class="primary" id="review-checkout">${quote?.checkoutMode==='live'?'Review checkout':'Checkout preview'} · ${total} ${icon('right',15)}</button>`:''}
        </div></div>
        <p id="check-error" role="alert" class="problem" hidden></p>`
      if(total&&check)$('#review-checkout',panel).onclick=()=>{
        if(!check||Date.now()-check.quote.checked>=reviewWindow||selected&&Date.now()>=selected.expires)return draw()
        stop()
        attempt??={key:crypto.randomUUID()}
        host.scrollTop=0
        checkout(host,market,check.quote,plan,attempt,code,draw,()=>{
          if(selected)lego=true
          position={active:'',query:'',filter:!selected}
          draw()
        },()=>{savedQuotes.forget(project,market);forgetBaskets()},selected?.price.listedLines)
      }
      if(!selected)release=quoteCheck(panel,project,order,market,check,next=>{
        standard=next
        review=undefined
        attempt=undefined
        position={active:position.active,query:'',filter:true}
        draw()
      })
    }
    const expiry=selected?.expires??(quote&&!plan.expired?quote.checked+reviewWindow:0)
    if(expiry)timer=window.setTimeout(()=>{
      if(host.isConnected&&dialogOpen()&&!host.hidden&&panel.isConnected)draw()
    },Math.max(1,expiry-Date.now()+1))
    const view=resolution(content,market,lego,remaining,!!check,actions,plan,issues,review,position,()=>{
      if(expiry&&Date.now()>=expiry)draw()
    },!!selected&&!lego)
    // Only look up the outstanding IDs after a quote. LEGO-first builds
    // use their selected request. Quantities stay in this browser.
    const ids=lego?request.map(l=>l.part.id):!selected&&(check||!eligible)?plan.rows.filter(r=>r.rest).map(r=>r.line.part.id):[]
    if(online&&direct&&ids.length&&(!lego||updateFiles)){
      stopListings=legoStatus(panel,market,locationName,ids,issues,(listings,prices)=>{
        view.mark(listings,prices)
        updateFiles?.(listings)
      },view.select)
    }
  }
  function legoPanel(panel:HTMLElement,direct:boolean,country:string,plan:Plan,split:boolean,remaining:boolean,request:Line[],issues:Map<string,Issue>,imported:number){
    const changed=online&&!standard&&(review?.recheck||pref.get(splitKey())==='yes')
    if(changed&&!whole){
      panel.innerHTML=`<div class="quote-summary">
        <div><strong id="source-count">${pieces(order.needed)} needed · Remainder unknown</strong>
          <small>Recheck Brick Service for a new list of remaining pieces.</small></div>
        <div class="quote-buttons">
          <button class="soft" id="use-full">Use all ${pieces(order.needed)}</button>
          <button class="outline" id="recheck">Go to Brick Service ${icon('right',14)}</button>
        </div></div>`
      $('#recheck',panel).onclick=()=>$('[data-option=wlwyb]',host).click()
      $('#use-full',panel).onclick=()=>{whole=true;review=undefined;position={active:'',query:'',filter:false};draw()}
      return
    }
    const listed=selected?.price.listedLines.filter(l=>!issues.has(l.part.id))
    const files=pickFiles({rows:listed??request})
    const count=listed?listed.reduce((n,l)=>n+l.need,0):remaining?plan.rest:order.needed
    const missing=(remaining?plan.rest:order.needed)-count
    const requestLabel=listed?pieces(count)+' at LEGO'+(missing?' · '+number(missing)+' still needed':''):
      remaining?number(count)+' outside '+(plan.expired?'saved ':'')+'Brick Service quote':
      (standard||changed?'Full build · ':'')+pieces(count)
    const flagged=request.filter(l=>issues.has(l.part.id)).length
    panel.innerHTML=`<div class="quote-summary">
      <div><strong id="source-count">${requestLabel}</strong>
        <small>${online&&direct?'Quantities unconfirmed':'Stock unverified'}${count?' · '+(direct?'Upload the CSV at Pick a Brick.':'Choose your region on LEGO.com.'):''}</small></div>
      <div class="quote-buttons">
        <span id="listed-files" hidden></span>
        ${files.map((_,n)=>`<button class="outline" data-file="${n}" ${online&&direct?'hidden':''}>${icon('export',15)} ${files.length>1?'Download CSV '+(n+1)+' / '+files.length:'CSV · '+pieces(count)}</button>`).join('')}
        ${direct?`<a class="action primary" id="source" href="${pickABrick(market)}" target="_blank" rel="noopener noreferrer">Open LEGO ${escape(country)} ${icon('open',14)}</a>`:''}
      </div></div>
      <div class="lego-report">
        ${split&&!selected?`<button class="edit-parts" id="switch-request">${remaining?'Use all '+pieces(order.needed):'Use only '+number(plan.rest)+' outside quote'}</button>`:''}
        <input id="report-file" type="file" accept=".csv,text/csv" multiple hidden>
        <button id="import-report" class="edit-parts">${icon('upload',14)} Import LEGO issues</button>
        ${issues.size?`<span>${flagged} flagged here · Imported ${time(imported)}</span><button class="edit-parts" id="clear-report">Clear</button>`:''}
      </div><div id="report-result" aria-live="polite"></div>`
    for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-file]')){
      const i=Number(button.dataset.file)
      button.onclick=()=>download(files[i],code+(selected?'-lego-'+selected.key+'-'+count:remaining?'-lego-outside-quote-'+count:'-pick-a-brick')+(files.length>1?'-'+(i+1):'')+'.csv','text/csv')
    }
    if(split&&!selected)$('#switch-request',panel).onclick=()=>{
      whole=!whole
      review=undefined
      position={active:'',query:'',filter:false}
      draw()
    }
    function updateReport(next:Issue[]){
      const bill=signature(request)
      const history=reportHistory(remaining).filter(entry=>entry.request!==bill)
      if(next.length)history.unshift({request:bill,imported:Date.now(),issues:next})
      pref.set(key(remaining),JSON.stringify(history.slice(0,6)))
      review=undefined
      position={active:'',query:'',filter:true}
      // Recompute coverage and all exports together before showing another basket.
      if(selected)$('#compare-prices',host).click()
      else draw()
    }
    if(issues.size)$('#clear-report',panel).onclick=()=>updateReport([])
    const input=$<HTMLInputElement>('#report-file',panel),result=$('#report-result',panel)
    $('#import-report',panel).onclick=()=>input.click()
    input.onchange=async()=>{
      const uploads=Array.from(input.files??[])
      input.value=''
      result.replaceChildren()
      if(!uploads.length)return
      try{
        const pending=new Map<string,Issue>()
        for(const file of uploads){
          if(file.size>5000000)throw Error('Use an error report under 5 MB.')
          for(const issue of readIssues(await file.text(),request)){
            if(pending.has(issue.id))throw Error('Duplicate element across reports. Check #'+issue.id+'.')
            pending.set(issue.id,issue)
          }
        }
        result.innerHTML=`<div class="lego-report">${issues.size?'Replace report · ':''}Flag ${pending.size} ${pending.size===1?'ID':'IDs'} for ${escape(country)}?
          <button class="outline" id="apply-report">Flag issues</button><button class="soft" id="cancel-report">Cancel</button></div>`
        $('#cancel-report',result).onclick=()=>result.replaceChildren()
        $('#apply-report',result).onclick=()=>updateReport([...pending.values()])
      }catch(error){result.textContent=error instanceof Error?error.message:'Cannot read this report.'}
    }
    // Keep the complete request available. The smaller CSV always requires
    // an explicit choice and never changes the quantity for a selected ID.
    return (listings:Listings)=>{
      if(selected){
        const valid=selected.price.listedLines.every(l=>listings.get(l.part.id)==='available')
        for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-file]'))button.hidden=!valid
        return
      }
      const extra=$('#listed-files',panel)
      const listed=request.filter(l=>listings.get(l.part.id)==='available'&&!issues.has(l.part.id))
      const limited=listed.length>0&&listed.length<request.length
      extra.hidden=!limited
      extra.replaceChildren()
      const full=panel.querySelectorAll<HTMLButtonElement>('[data-file]')
      full.forEach((b,n)=>{
        b.hidden=false
        b.className=limited||!listed.length?'edit-parts':'outline'
        const label=!listed.length?'Full CSV · includes flagged IDs':limited?'All '+pieces(count):'CSV · '+pieces(count)
        b.innerHTML=icon('export',15)+' '+label+(files.length>1?' ('+(n+1)+' / '+files.length+')':'')
      })
      if(!limited)return
      const subsets=pickFiles({rows:listed})
      const n=listed.reduce((sum,row)=>sum+row.need,0)
      subsets.forEach((file,i)=>{
        const b=document.createElement('button')
        b.type='button'
        b.className='outline'
        b.dataset.listed=String(i)
        b.innerHTML=icon('export',15)+' CSV · '+pieces(n)+' ('+number(count-n)+' excluded)'+(subsets.length>1?' ('+(i+1)+' / '+subsets.length+')':'')
        b.onclick=()=>download(file,code+'-lego-listed-'+n+(subsets.length>1?'-'+(i+1):'')+'.csv','text/csv')
        extra.append(b)
      })
    }
  }
  return (next:Order,edited?:Review)=>{
    order=next
    review=edited
    reset()
    draw()
  }
}
