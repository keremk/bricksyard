import type { Order,Line } from './shopping.ts'
import { deliveryCurrency } from './suppliers.ts'
import { listingLife,type Listings } from './lego-check.ts'
import { sourcePlan,type Check } from './sourcing.ts'
import type { Cost } from './brick-quote.ts'

export interface LegoPrices {
  market:string
  listings:Listings
  prices:Map<string,number>
  checked:number
}

export const spainDelivery='https://www.lego.com/es-es/page/shipping-handling'
export const spainThresholds={handling:1200,delivery:5500}
// Published standard shipping and Pick a Brick handling in Spain, checked
// 2026-12-29. A single order, no discounts. Never infer another market's fees.
export function legoCharges(market:string,subtotal:number,single:boolean){
  if(!subtotal)return {shipping:0,fee:0}
  if(market!=='es-es'||!single)return
  return {shipping:subtotal>=spainThresholds.delivery?0:595,fee:subtotal>=spainThresholds.handling?0:600}
}

export type Gap={line:Line;reason:'soldOut'|'reported'|'unmatched'|'unknown'|'unpriced'}
export interface StorePrice {
  legoCount:number
  legoParts:number
  legoFees?:number
  serviceCount:number
  service?:Cost
  count:number
  // Only like currencies can be added. If LEGO fees are unknown this
  // represents the known costs, never a delivered price.
  subtotal?:number
}

function priceOption(lines:Line[],market:string,lego:LegoPrices,reported:ReadonlySet<string>,serviceCount=0,service?:Cost){
  const gaps:Gap[]=[]
  const listedLines:Line[]=[]
  let listed=0,listedCost=0,allCost=0,all=0
  let single=true,singleListed=true,listedIds=0
  const fresh=lego.market===market&&Date.now()-lego.checked<listingLife&&lego.checked<=Date.now()+60000
  for(const line of lines){
    const {part:{id},need}=line
    const status=fresh?lego.listings.get(id):undefined
    const cents=lego.prices.get(id)
    const valid=cents&&cents>0&&Number.isSafeInteger(cents)&&Number.isSafeInteger(cents*need)
    const reason=reported.has(id)?'reported':!status||status==='unknown'?'unknown':
      status==='unmatched'?'unmatched':status==='soldOut'?'soldOut':!valid?'unpriced':undefined
    if(reason)gaps.push({line,reason})
    if(!valid||reason&&reason!=='soldOut')continue
    all+=need
    allCost+=cents*need
    if(need>999)single=false
    if(reason==='soldOut')continue
    listedLines.push(line)
    listedIds++
    if(need>999)singleListed=false
    listed+=need
    listedCost+=cents*need
  }
  function total(legoCount:number,legoParts:number,oneFile:boolean):StorePrice{
    const charges=legoCharges(market,legoParts,oneFile)
    const legoFees=charges?charges.shipping+charges.fee:undefined
    const subtotal=service&&legoCount&&deliveryCurrency(market)!=='EUR'?undefined:
      legoParts+(legoFees??0)+(service?.total??0)
    return {legoCount,legoParts,legoFees,serviceCount,service,count:serviceCount+legoCount,subtotal}
  }
  const requested=lines.reduce((n,r)=>n+r.need,0)
  return {
    gaps,listedLines,
    now:total(listed,listedCost,singleListed&&listedIds<=200),
    full:all===requested?total(all,allCost,single&&lines.length<=200):undefined
  }
}
export type PriceOption=ReturnType<typeof priceOption>

export function comparison(order:Order,market:string,check:Check|undefined,lego:LegoPrices,
  reports:(rows:Line[],balance:boolean)=>ReadonlySet<string>){
  const plan=sourcePlan(order,market,check)
  const fullLines=plan.rows.map(r=>r.line)
  const rest=plan.rows.filter(r=>r.rest).map(r=>({...r.line,need:r.rest}))
  const only=priceOption(fullLines,market,lego,reports(fullLines,false))
  const split=plan.canCheckout&&check?.quote.cost?
    priceOption(rest,market,lego,reports(rest,true),plan.exact,check.quote.cost):undefined
  // A full estimate requires an exact unit price on every requested line.
  // Never subtract two partial baskets, even when they have equal counts.
  const a=only.full,b=split?.full
  const difference=a&&b&&a.count===order.needed&&b.count===order.needed&&
    a.legoFees!==undefined&&b.legoFees!==undefined&&deliveryCurrency(market)==='EUR'&&
    a.subtotal!==undefined&&b.subtotal!==undefined?b.subtotal-a.subtotal:undefined
  return {only,split,difference}
}
