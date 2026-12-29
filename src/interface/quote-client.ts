import { destination,quotePath,requestLines,reviewWindow } from '../build/brick-quote.ts'
import { quoteCache } from '../build/quote-cache.ts'
import { signature } from '../build/lego-check.ts'
import type { Order,Line } from '../build/shopping.ts'
import type { Check } from '../build/sourcing.ts'
import { pref } from '../project/store.ts'

export const savedQuotes=quoteCache(pref)
const cooldownKey='quote-wait'
let pauseUntil=0
export function waitSeconds(){
  const stored=Number(pref.get(cooldownKey))
  if(Number.isSafeInteger(stored))pauseUntil=Math.max(pauseUntil,stored)
  return Math.max(0,Math.ceil((pauseUntil-Date.now())/1000))
}

type Result={check:Check}|{error:string}
const pending=new Map<string,Promise<Result>>()
const key=(project:string,market:string,order:Order)=>JSON.stringify([project,market,order.rows.filter(r=>r.need).map(r=>[r.part.id,r.need])])
// A one-part lookup should never displace a saved full-build quote.
let recent:string|null=null
const previews=quoteCache({get:()=>recent,set:(_,value)=>{recent=value}})
// A two-part fallback and a full model must never share a pending request
// or displace one another's quote. Keep only the last few exact baskets.
const baskets=quoteCache({get:k=>pref.get('split.'+k),set:(k,v)=>pref.set('split.'+k,v)})
export function quoteBasket(project:string,market:string,revision:number,order:Order){
  const id=JSON.stringify(['basket',project,revision,signature(order.rows)])
  const hit=baskets.restore(id,market,order)
  if(hit&&Date.now()-hit.quote.checked<reviewWindow)return Promise.resolve({check:hit})
  return requestQuote(id,market,order,new Set(),'basket')??
    Promise.resolve({error:'Brick Service is temporarily rate limited.'})
}
export function forgetBaskets(){
  baskets.clear()
}
export function partLookup(market:string,row:Line){
  const project='part:'+row.part.id+':'+row.need
  const order={rows:[row],count:row.count,needed:row.need,distinct:1,balance:row.need*row.part.cents,total:row.count*row.part.cents}
  const check=previews.restore(project,market,order)
  return {
    cached:check&&Date.now()-check.quote.checked<reviewWindow?check:undefined,
    request:()=>requestQuote(project,market,order,new Set(),true)
  }
}

export function checking(project:string,market:string,order:Order){
  return pending.get(key(project,market,order))
}

// Closing the dialog detaches the view, not a quote the user already requested.
// A reopened view can observe the same request without sending another one.
export function requestQuote(project:string,market:string,order:Order,skip:Set<string>,preview:boolean|'basket'=false){
  const id=key(project,market,order)
  const current=pending.get(id)
  if(current)return current
  if(waitSeconds())return
  const lines=requestLines(order,skip)
  if(!lines.length)return
  const request=send().finally(()=>pending.delete(id))
  pending.set(id,request)
  return request

  async function send():Promise<Result>{
    const signal=AbortSignal.timeout(25000)
    try{
      const path=import.meta.env.DEV?'http://127.0.0.1:5193'+quotePath:quotePath
      const response=await fetch(path,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({country:destination(market),lines})})
      const data=await response.json().catch(()=>null)
      if(response.status===429){
        const seconds=Number.isSafeInteger(data?.seconds)&&data.seconds>0?data.seconds:60
        pauseUntil=Date.now()+seconds*1000
        pref.set(cooldownKey,String(pauseUntil))
        const who=data?.source==='supplier'?'Brick Service':data?.source==='app'?'The app':'The quote service'
        return {error:who+' received too many requests. Wait '+seconds+' seconds before trying again.'}
      }
      if(response.status===422)return {error:'Brick Service could not quote this list or destination. Check your country or try a smaller selection.'}
      if(response.status===400)return {error:'Check the parts and quantities. Refresh the app if your catalog is out of date.'}
      if(response.ok)return {check:(preview==='basket'?baskets:preview?previews:savedQuotes).remember(project,market,order,skip,data)}
    }catch{
      if(signal.aborted)return {error:'The price check timed out. Try again later.'}
    }
    return {error:'Could not verify the quote. Try again later.'}
  }
}
