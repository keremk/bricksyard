import { readIssues,type Issue } from '../build/lego-check.ts'
import { localShop,pickABrick,pickFiles,type Line } from '../build/shopping.ts'
import { brickService,shoppingFiles } from '../build/suppliers.ts'
import { download,filename } from '../project/transfer.ts'
import type { Buying,Store,View } from './buying.ts'
import { storeNames } from './buying.ts'
import { $,check,escape,type UiCheckboxElement } from './controls.ts'
import { gapList,legoBill,serviceBill } from './buy-stores.ts'
import { icon } from './icons.ts'
import { euro,partCount,pieces,priceFormatter } from './pricing.ts'

const sum=(lines:Line[])=>lines.reduce((n,l)=>n+l.need,0)

// Two stores means two separate orders. The app prepares the list for each.
// Ordering, address and payment always happen on the store's own site.
export function orderView(body:HTMLElement,shop:Buying):View{
  body.innerHTML='<div class="buy-scroll"></div>'
  const host=$('.buy-scroll',body),{purchase}=shop
  if(purchase.lego.length||!purchase.choice)host.append(legoCard(shop))
  if(purchase.service.length)host.append(serviceCard(shop))
  gapList(host,shop,purchase.gaps,purchase.lego.length&&purchase.service.length?'In neither order':'Not in this order')
  return {}
}

interface Card {
  store:Store
  title:string
  price:string
  bill:string
  lines:Line[]
  files:string[]
  // What the file name adds to the name of the set.
  code:string
  site:string
  notes:string
}
// The same three steps for every store: review, download, upload.
function storeCard(shop:Buying,{store,title,price,bill,lines,files,code,site,notes}:Card){
  const saved=shop.files.saved[store],name=storeNames[store]
  const card=document.createElement('section')
  card.className='basket'
  card.dataset.store=store
  card.innerHTML=`<h2>${title} ${price?`<b>${price}</b>`:''}</h2>
    ${bill}
    <button type="button" class="outline" data-review>Review ${partCount(lines.length)} ${icon('right',15)}</button>
    <ol class="go">${files.map((_,n)=>`<li><button type="button" class="${saved.has(n)?'outline':'primary'}" data-file="${n}">
        ${icon(saved.has(n)?'done':'export',16)} Download ${files.length>1?'list '+(n+1)+' of '+files.length:'list'}</button></li>`).join('')}
      <li><a class="action ${files.every((_,n)=>saved.has(n))?'primary':'outline'}" data-upload href="${site}" target="_blank" rel="noopener noreferrer">Upload at ${name} ${icon('open',14)}</a></li></ol>
    <p>${notes}</p>`
  $('[data-review]',card).onclick=()=>shop.inspect(store)
  for(const button of card.querySelectorAll<HTMLButtonElement>('[data-file]'))button.onclick=()=>{
    const n=Number(button.dataset.file)
    download(files[n],filename(shop.bench.project())+code+(files.length>1?'-'+(n+1):'')+'.csv','text/csv')
    shop.downloaded(store,n,lines)
    const next=n+1<files.length?`[data-file="${n+1}"]`:'[data-upload]'
    document.querySelector<HTMLElement>(`[data-store="${store}"] ${next}`)?.focus({preventScroll:true})
  }
  return card
}

function serviceCard(shop:Buying){
  const {choice,service}=shop.purchase,quote=choice!.check!.quote
  const {files}=shoppingFiles({shop:'wlwyb',rows:service,pieces:sum(service)})
  return storeCard(shop,{store:'service',title:'Brick Service',price:euro(quote.cost!.total),lines:service,files,
    code:'-brick-service-'+sum(service),site:brickService,bill:`<div class="lines">${serviceBill(choice!.price.now)}</div>`,
    notes:escape((quote.vat?quote.vat+'. ':'')+'Choose your country there. You order and pay on their site.')})
}

function legoCard(shop:Buying){
  const {market,files:{all},purchase:{choice,lego,asked,gaps}}=shop
  const extra=asked.length?asked:gaps
  const files=pickFiles({rows:lego}),count=sum(lego)
  const money=priceFormatter(market),now=choice?.price.now
  const card=storeCard(shop,{store:'lego',title:'LEGO Pick a Brick',price:now?money(now.legoParts+(now.legoFees??0)):'',lines:lego,files,
    code:count===shop.order.needed?'-pick-a-brick':'-lego-'+count,site:pickABrick(market),
    bill:now?`<div class="lines">${legoBill(shop,now)}${asked.length?`<span>${pieces(sum(asked))} not offered</span><b>No price</b>`:''}</div>`:
      `<p>${pieces(count)}. LEGO shows the price after you upload the list.</p>`,
    notes:(files.length>1?'Each list is a separate order. ':'')+(localShop(market)?'':'Choose your country at LEGO.com. ')+'LEGO confirms the quantities. You order and pay on their site.'})
  card.insertAdjacentHTML('beforeend',`${extra.length?check('include-missing','Ask LEGO for the '+(sum(extra)===1?'missing piece':pieces(sum(extra))+' that are missing')+' too',all):''}
    <div class="rejected"><input type="file" id="report-file" accept=".csv,text/csv" multiple hidden>
      <button type="button" class="link" id="import-report">LEGO rejected some parts?</button>
      ${shop.issues.size?`<span>${partCount(shop.issues.size)} marked <button type="button" class="link" id="clear-report">Clear</button></span>`:''}</div>
    <p class="no" id="report-result" role="alert" hidden></p>`)
  if(extra.length)$<UiCheckboxElement>('#include-missing',card).onchange=e=>{
    shop.ask((e.currentTarget as UiCheckboxElement).checked===true)
    $('#include-missing').focus({preventScroll:true})
  }
  const input=$<HTMLInputElement>('#report-file',card),result=$('#report-result',card)
  $('#import-report',card).onclick=()=>input.click()
  if(shop.issues.size)$('#clear-report',card).onclick=()=>shop.forgive()
  input.onchange=async()=>{
    const uploads=Array.from(input.files??[])
    input.value=''
    result.hidden=true
    if(!uploads.length)return
    try{
      if(uploads.some(f=>f.size>5000000))throw Error('Use an error report under 5 MB.')
      const reports=await Promise.all(uploads.map(f=>f.text()))
      if(!card.isConnected)return
      // The report is about the list LEGO got, even if the order changed since.
      const {uploaded}=shop
      try{shop.reject(read(reports,lego),lego)}catch(error){
        if(!uploaded.length)throw error
        shop.reject(read(reports,uploaded),uploaded)
      }
    }catch(error){
      result.hidden=false
      result.textContent=error instanceof Error?error.message:'Couldn’t read this report.'
    }
  }
  return card
}

function read(reports:string[],lines:Line[]){
  const found=new Map<string,Issue>()
  for(const report of reports)for(const issue of readIssues(report,lines)){
    if(found.has(issue.id))throw Error('Both reports mention #'+issue.id+'. Add one at a time.')
    found.set(issue.id,issue)
  }
  return [...found.values()]
}
