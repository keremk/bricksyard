import type { Line,Order } from '../build/shopping.ts'
import { exclusion,requestLines } from '../build/brick-quote.ts'
import { reason,type Check } from '../build/sourcing.ts'
import { partLookup,checking,requestQuote,waitSeconds } from './quote-client.ts'
import { $,dialogOpen,number } from './controls.ts'

// A component lookup uses the exact post-edit demand. Its price never becomes
// the price for a complete build and cannot be submitted for checkout.
export function partCheck(host:HTMLElement,market:string,line:Line){
  const unavailable=exclusion(line.part)
  host.replaceChildren()
  if(!line.need||unavailable||!market||location.protocol==='file:'){
    host.textContent=!line.need?'No additional pieces needed':unavailable||'Brick Service check unavailable'
    return
  }
  const lookup=partLookup(market,line)
  function display(check:Check){
    const match=check.quote.matches[0]
    const n=check.quote.blocked?0:match.priced
    const time=new Date(check.quote.checked).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
    host.textContent='Brick Service · '+(n?number(n)+' of '+number(line.need)+' quoted':reason(line.part,match,check))+' · '+time
  }
  if(lookup.cached)return display(lookup.cached)
  const action=document.createElement('button')
  action.type='button'
  action.className='edit-parts'
  action.textContent='Check '+number(line.need)+' total at Brick Service'
  host.append(action)
  action.onclick=async()=>{
    const result=lookup.request()
    if(!result){action.textContent='Try again in '+waitSeconds()+'s';return}
    action.disabled=true
    action.textContent='Checking Brick Service…'
    const response=await result
    if(!action.isConnected)return
    if('error' in response){
      action.disabled=false
      action.textContent='Check failed · Retry'
      action.title=String(response.error)
      return
    }
    display(response.check)
  }
}

export function quoteCheck(host:HTMLElement,project:string,order:Order,market:string,check:Check|undefined,
  apply:(check:Check)=>void){
  const button=$<HTMLButtonElement>('#check-price',host)
  const warning=$('#check-error',host)
  const alternatives=new Set(check?.quote.matches.filter(m=>m.alternative).map(m=>m.id))
  const skip=alternatives.size?new Set([...check!.skip,...alternatives]):new Set<string>()
  const lines=requestLines(order,skip)
  let timer=0,active=true
  function label(){
    const wait=waitSeconds()
    button.disabled=!!wait||!lines.length||!market
    button.textContent=wait?'Retry in '+wait+'s':!market?'Choose country':!lines.length?'No eligible parts':
      alternatives.size?'Quote without substitutes':check?'Refresh quote':'Check price for '+number(lines.reduce((n,r)=>n+r.qty,0))+' pcs'
    if(wait)timer=window.setTimeout(()=>{if(active&&button.isConnected&&dialogOpen())label()},1000)
  }
  async function observe(request:ReturnType<typeof requestQuote>){
    if(!request){label();return}
    clearTimeout(timer)
    warning.hidden=true
    button.disabled=true
    const review=host.querySelector<HTMLButtonElement>('#review-checkout')
    if(review)review.disabled=true
    const body=$('#shopping-body')
    body.inert=true
    button.textContent='Checking…'
    const result=await request
    if(!active||!button.isConnected||host.closest('[hidden]')||!dialogOpen())return
    if('check' in result){apply(result.check);return}
    body.inert=false
    if(review)review.disabled=false
    label()
    warning.textContent=result.error+(check?' Previous quote retained.':'')
    warning.hidden=false
  }
  label()
  button.onclick=()=>void observe(requestQuote(project,market,order,skip))
  const pending=checking(project,market,order)
  if(pending)void observe(pending)
  return ()=>{active=false;clearTimeout(timer)}
}
