import { comparison,legoCharges,spainThresholds,type LegoPrices,type PriceOption } from './comparison.ts'
import { exclusion,reviewWindow,servicePlan } from './brick-quote.ts'
import { signature,listingLife } from './lego-check.ts'
import { sourcePlan,type Check } from './sourcing.ts'
import type { Order,Line } from './shopping.ts'
import { deliveryCurrency } from './suppliers.ts'

// LEGO alone, LEGO first, Brick Service first, and the lowest delivered price.
export type PlanKey='full'|'lego'|'split'|'best'
export type Choice={price:PriceOption;check?:Check;note?:string}
export type Offer=Choice|{error:string}
export type Offers=Record<PlanKey,Offer>
type Reports=(lines:Line[],balance:boolean)=>ReadonlySet<string>
type Quote=(basket:Order)=>Promise<{check:Check}|{error:string}>
const count=(lines:Line[])=>lines.reduce((n,r)=>n+r.need,0)
const gaps=(choice:Choice)=>signature(choice.price.gaps.map(g=>g.line))
const delivered=(choice:Choice)=>{
  const p=choice.price.now
  return p.count&&p.legoFees!==undefined?p.subtotal:undefined
}

// Rank by exact coverage first. Two equal counts can still leave different
// elements out. No price claim if a competing delivery charge is unknown.
export function lowestDelivered(options:Choice[]):Offer{
  const most=Math.max(...options.map(o=>o.price.now.count))
  const candidates=options.filter(o=>o.price.now.count===most)
  if(!most||!candidates.length)return {error:'No priced pieces to compare.'}
  if(candidates.some(o=>gaps(o)!==gaps(candidates[0])))return {error:'The options leave out different pieces.'}
  if(candidates.some(o=>delivered(o)===undefined))return {error:'Delivery or currency comparison unavailable.'}
  return candidates.reduce((a,b)=>delivered(b)!<delivered(a)!?b:a)
}

function asOrder(rows:Line[]):Order{
  const needed=count(rows),balance=rows.reduce((n,r)=>n+r.need*r.part.cents,0)
  return {rows,needed,count:needed,balance,total:balance,distinct:rows.length}
}

// Find a low-cost set of whole lines to move across a LEGO fee threshold.
// The table is bounded by the delivery threshold in cents, not model size.
interface Move {line:Line;value:number;penalty:number}
function moveAcross(moves:Move[],target:number){
  interface Pick {cost:number;id?:string;previous?:Pick}
  const best:(Pick|undefined)[]=Array(target+1)
  best[0]={cost:0}
  for(const {line,value,penalty} of moves){
    for(let i=target-1;i>=0;i--){
      const base=best[i]
      if(!base)continue
      const next=Math.min(target,i+value),cost=base.cost+penalty
      if(cost<(best[next]?.cost??Infinity))best[next]={cost,id:line.part.id,previous:base}
    }
  }
  const ids=new Set<string>()
  for(let pick=best[target];pick?.id;pick=pick.previous)ids.add(pick.id)
  return ids
}

function priceBaskets(market:string,order:Order,base:Check,only:PriceOption,lego:LegoPrices,required:Line[]){
  const matches=new Map(base.quote.matches.map(m=>[m.id,m]))
  const optional:Move[]=[]
  let subtotal=only.now.legoParts
  for(const line of only.listedLines){
    const id=line.part.id,m=matches.get(id)
    if(!m?.priced||m.alternative)continue
    // cents is a whole line charge for the priced units, not a unit price.
    const value=lego.prices.get(id)!*m.priced
    if(m.cents===undefined||m.cents>=value)continue
    subtotal-=value
    optional.push({line:{...line,need:m.priced},value,penalty:value-m.cents})
  }
  const selected=new Map([...required,...optional.map(m=>m.line)].map(l=>[l.part.id,l]))
  const preferred=order.rows.flatMap(l=>selected.get(l.part.id)??[])
  const candidates=[preferred]
  if(market==='es-es'&&subtotal>0){
    for(const threshold of Object.values(spainThresholds)){
      if(subtotal>=threshold)continue
      const drop=moveAcross(optional,threshold-subtotal)
      if(drop.size)candidates.push(preferred.filter(l=>!drop.has(l.part.id)))
    }
  }
  return candidates
}

// Ask the supplier for each actual basket. The initial quote is a source of
// line prices, never a shipping estimate for another set of parts.
export async function pricePlans(order:Order,market:string,base:Check|undefined,lego:LegoPrices,
  reports:Reports,quote:Quote,baseError?:string,active:()=>boolean=()=>true){
  const {only,split}=comparison(order,market,base,lego,reports)
  const full:Choice={price:only}
  const noQuote=(check:Check)=>check.quote.matches.length>0&&check.quote.matches.every(m=>!m.priced&&m.reason==='no_quote'&&!m.alternative)
  const noService=order.rows.every(r=>!r.need||exclusion(r.part))||base&&noQuote(base)
  const onlyLego={price:only,note:'No extra pieces quoted'}
  const service:Offer=split?{price:split,check:base}:noService?onlyLego:
    {error:baseError??base?.quote.blocked??'No exact Brick Service quote.'}
  const memo=new Map<string,Offer>()
  const fallback=only.gaps.map(g=>g.line).filter(l=>!exclusion(l.part))
  const stopped={error:'Price check interrupted.'}
  async function exact(lines:Line[]):Promise<Offer>{
    if(!lines.length)return full
    const key=signature(lines)
    const previous=memo.get(key)
    if(previous)return previous
    if(!active())return stopped
    const basket=asOrder(lines)
    const result=await quote(basket)
    if('error' in result){memo.set(key,result);return result}
    const {quote:q}=result.check
    // Validate the actual requested amounts, then place them in the context
    // of the original build so partial lines leave exactly the right balance.
    servicePlan(basket,market,q,new Set())
    const limits=new Map(lines.map(l=>[l.part.id,l.need]))
    const skip=new Set(order.rows.filter(l=>!limits.has(l.part.id)).map(l=>l.part.id))
    const check:Check={quote:q,skip,limits}
    const price=comparison(order,market,check,lego,reports).split
    const offer=price?{price,check}:noQuote(check)?onlyLego:{error:q.blocked??'Could not verify an exact split.'}
    memo.set(key,offer)
    return offer
  }

  const unverified=only.gaps.some(g=>g.reason==='unknown'||g.reason==='unpriced')
  const first=unverified?{error:'LEGO prices are incomplete.'}:fallback.length?await exact(fallback):
    {...full,note:only.gaps.length?'No eligible extras':'All priced at LEGO'}
  const result=(best:Offer):Offers=>({full,lego:first,split:service,best})
  if(!active())return result(stopped)
  if(deliveryCurrency(market)!=='EUR')return result({error:'LEGO and Brick Service use different currencies.'})
  if(!legoCharges(market,1,true))return result({error:'LEGO delivery and handling rates are unknown for this country.'})
  if('error' in first)return result(first)
  if(noService&&only.now.count&&only.now.legoFees!==undefined&&!first.check)
    return result({...full,note:'Only LEGO priced these pieces'})
  if(!split||!base)return result({error:baseError??'A current Brick Service quote is required.'})
  const priced=base.quote.matches.filter(m=>m.priced)
  if(priced.some(m=>!m.cents)||priced.reduce((n,m)=>n+m.cents!,0)!==base.quote.cost?.parts)
    return result({error:'Brick Service line prices could not be verified.'})

  let choices:Choice[]=[full,{price:split,check:base}]
  choices.push(first)
  const required=fallback.flatMap(row=>{
    const id=row.part.id
    const n=Math.max(...[base,first.check].map(c=>c?.quote.matches.find(m=>m.id===id)?.priced??0))
    return n?[{...row,need:n}]:[]
  })
  const baskets=priceBaskets(market,order,base,only,lego,required)
  for(const lines of baskets){
    if(!active())return result(stopped)
    const offer=await exact(lines)
    if('error' in offer)return result(offer)
    choices.push(offer)
  }

  // A small-order fee can make it cheaper to move more of the LEGO list
  // to Brick Service. Reprice the changed basket before comparing totals.
  const preferred=memo.get(signature(baskets[0]))
  if(preferred&&'price' in preferred&&preferred.price.now.service?.fee){
    const ids=new Set(baskets[0].map(l=>l.part.id))
    const moves:Move[]=[]
    for(const line of only.listedLines){
      const id=line.part.id
      if(ids.has(id))continue
      const m=priced.find(m=>m.id===id)
      if(!m?.cents)continue
      const saving=lego.prices.get(id)!*m.priced
      moves.push({line:{...line,need:m.priced},value:m.cents,penalty:Math.max(0,m.cents-saving)})
    }
    // quote_list documents a €30 parts threshold. This only proposes a
    // basket. The fresh response alone determines whether any fee applies.
    const shortfall=3000-preferred.price.now.service.parts
    if(shortfall>0){
      const add=moveAcross(moves,shortfall)
      if(add.size){
        const offer=await exact([...baskets[0],...moves.filter(m=>add.has(m.line.part.id)).map(m=>m.line)])
        if('error' in offer)return result(offer)
        choices.push(offer)
      }
    }
  }
  if(Date.now()-lego.checked>=listingLife||Date.now()-base.quote.checked>=reviewWindow)
    return result({error:'Prices expired. Refresh to compare.'})
  // If a broader quote wins, verify the precise included subset, including
  // any partial quantities, instead of carrying over the original charges.
  let winner=lowestDelivered(choices)
  while('price' in winner&&winner.check){
    const plan=sourcePlan(order,market,winner.check)
    if(winner.check!==base&&!winner.check.quote.matches.some(m=>m.priced!==m.qty))break
    const verified=await exact(plan.groups[0].rows)
    if('error' in verified)return result(verified)
    if(!verified.check||verified.check.quote.matches.some(m=>m.priced!==m.qty))return result({error:'The quoted quantities changed. Refresh prices.'})
    const original=winner.check
    choices=[...choices.filter(o=>o.check!==original),verified]
    winner=lowestDelivered(choices)
  }
  if('price' in winner){
    const same=winner===full?'LEGO only':winner===first?'LEGO + Brick Service':
      winner.check&&signature(sourcePlan(order,market,winner.check).groups[0].rows)===signature(sourcePlan(order,market,base).groups[0].rows)?'Brick Service + LEGO':''
    return result({...winner,note:same?'Same basket as '+same:'Lowest checked for this coverage'})
  }
  return result(winner)
}

// Three choices a buyer can tell apart: both stores, or either one alone.
// The other splits only exist to find the lowest one.
export type StoreChoice='both'|'lego'|'service'
export interface Basket {key:StoreChoice;choice:Choice;best:boolean}

export function serviceOnly(order:Order,market:string,check?:Check):Choice|undefined{
  const plan=sourcePlan(order,market,check),cost=check?.quote.cost
  if(!plan.isPriced||!cost)return
  return {check,price:{
    gaps:plan.rows.filter(r=>r.rest).map(r=>({line:{...r.line,need:r.rest},reason:'unpriced' as const})),
    listedLines:[],full:undefined,
    now:{legoCount:0,legoParts:0,legoFees:0,serviceCount:plan.exact,service:cost,count:plan.exact,subtotal:cost.total}
  }}
}

const mixed=(offer:Offer):offer is Choice=>'price' in offer&&!!offer.price.now.legoCount&&!!offer.price.now.serviceCount
export function baskets(offers:Offers,service?:Choice):Basket[]{
  const {best}=offers,winner='price' in best?best:undefined
  const list:Basket[]=[]
  // Without a verified winner, offer the split with the fewest gaps. It makes
  // no claim about the price.
  const both=winner?mixed(winner)?winner:undefined:
    [offers.lego,offers.split].filter(mixed).sort((a,b)=>b.price.now.count-a.price.now.count)[0]
  if(both)list.push({key:'both',choice:both,best:both===winner})
  if('price' in offers.full&&offers.full.price.now.count)
    list.push({key:'lego',choice:offers.full,best:!!winner&&!winner.price.now.serviceCount})
  const all=winner&&!winner.price.now.legoCount?winner:service
  if(all)list.push({key:'service',choice:all,best:all===winner})
  return list.sort((a,b)=>Number(b.best)-Number(a.best)||b.choice.price.now.count-a.choice.price.now.count)
}
