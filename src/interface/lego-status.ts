import { listingLabels,listingLife,type Listing,type Listings } from '../build/lego-check.ts'
import { priceFormatter } from './pricing.ts'
import { checkLego } from './lego-client.ts'
import { escape,number } from './controls.ts'

export function legoStatus(panel:HTMLElement,market:string,country:string,ids:string[],issues:ReadonlyMap<string,unknown>,
  apply:(listings:Listings,prices:Map<string,number>)=>void,select:(ids:string[]|undefined)=>void){
  const summary=document.createElement('div')
  summary.id='lego-summary'
  summary.setAttribute('aria-live','polite')
  panel.append(summary)
  let timer=0,active=true
  const filtered=()=>!!summary.querySelector('button[aria-pressed=true]')
  const heading='LEGO '+escape(country)
  async function check(){
    clearTimeout(timer)
    clearTimeout(expiry)
    summary.innerHTML=`<strong>${heading}</strong> Checking ${number(ids.length)} ${ids.length===1?'ID':'IDs'}…`
    const {listings,prices,checked,retryAt}=await checkLego(market,ids,()=>active&&summary.isConnected)
    if(!active||!summary.isConnected)return
    apply(listings,prices)
    const group=(status:Listing)=>ids.filter(id=>!issues.has(id)&&listings.get(id)===status)
    const available=group('available').length
    const ready=ids.length===1?'ID':'IDs'
    const time=new Date(checked).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
    summary.innerHTML=`<strong>${heading}</strong>${available?number(available)+' of '+number(ids.length)+' '+ready+' listed as available':''}`
    function filter(label:string,matching:string[]){
      if(!matching.length)return
      const button=document.createElement('button')
      button.type='button'
      button.className='edit-parts'
      button.textContent=number(matching.length)+' '+label
      button.setAttribute('aria-pressed','false')
      button.onclick=()=>{
        const pressed=button.getAttribute('aria-pressed')!=='true'
        for(const b of summary.querySelectorAll('button[aria-pressed]'))b.setAttribute('aria-pressed',String(b===button&&pressed))
        select(pressed?matching:undefined)
      }
      summary.append(button)
    }
    filter('out of stock',group('soldOut'))
    filter('without an exact result',group('unmatched'))
    const unknown=group('unknown')
    filter('unverified',unknown)
    filter('listed without a price',group('available').filter(id=>!prices.has(id)))
    const flagged=ids.filter(id=>issues.has(id))
    filter(flagged.length===1?'reported issue':'reported issues',flagged)
    const aside=document.createElement('span')
    aside.textContent=unknown.length===ids.length?'Lookup unavailable':'Checked '+time
    summary.append(aside)
    function retry(){
      const button=document.createElement('button')
      button.className='edit-parts'
      button.type='button'
      button.textContent='Retry'
      button.onclick=()=>{
        if(filtered())select(undefined)
        void check()
      }
      if(retryAt>Date.now()){
        button.disabled=true
        button.textContent='Try again after '+new Date(retryAt).toLocaleTimeString()
        timer=window.setTimeout(()=>{if(active){button.disabled=false;button.textContent='Retry'}},retryAt-Date.now())
      }
      summary.append(button)
    }
    if(unknown.length)retry()
    // Never poll a store. Expired evidence needs a deliberate new check.
    if(unknown.length!==ids.length){
      expiry=window.setTimeout(()=>{
        if(!active||!summary.isConnected)return
        if(filtered())select(undefined)
        apply(new Map(ids.map(id=>[id,'unknown'])),new Map())
        summary.innerHTML=`<strong>${heading}</strong> Listing check expired`
        retry()
      },Math.max(1,checked+listingLife-Date.now()))
    }
  }
  let expiry=0
  void check()
  return ()=>{active=false;clearTimeout(timer);clearTimeout(expiry)}
}

// Rapidly browsing replacement tiles should not send every intermediate choice.
export async function previewListing(host:HTMLElement,market:string,id:string){
  host.textContent='Checking LEGO…'
  await new Promise(resolve=>window.setTimeout(resolve,240))
  if(!host.isConnected)return
  const {listings,prices,checked}=await checkLego(market,[id],()=>host.isConnected)
  if(!host.isConnected)return
  const state=listings.get(id)??'unknown'
  const price=prices.get(id)
  host.textContent='LEGO · '+(price?priceFormatter(market)(price)+' each · ':'')+listingLabels[state]+(state==='available'?' · Quantity unverified':'')
  host.className=state==='available'?'':'listing-warning'
  if(state!=='unknown')window.setTimeout(()=>{
    if(host.isConnected)host.textContent='LEGO · Check expired'
  },Math.max(1,checked+listingLife-Date.now()))
}
