import { choices,items,type Element } from '../catalog/parts.ts'
import type { Order } from './shopping.ts'
import { exclusion,reviewWindow,servicePlan,type ServiceQuote,type Match } from './brick-quote.ts'

export interface Check {quote:ServiceQuote;skip:Set<string>;restored?:boolean;limits?:ReadonlyMap<string,number>}

export function alternatives(part:Element){
  const slot=choices.find(group=>group.includes(part))
  const variants=items.get(part.id)?.variants.filter(v=>v.components.length===1).map(v=>v.components[0])
  return (slot??variants??[]).filter(v=>v.id!==part.id)
}

export function reason(part:Element,match?:Match,check?:Check){
  const unsupported=exclusion(part)
  if(unsupported)return unsupported
  if(!check)return 'Not checked'
  if(check.skip.has(part.id))return 'Left out of this check'
  if(match?.alternative)return 'Different part offered · Excluded'
  if(check.quote.blocked)return check.quote.blocked
  if(!match)return 'Not checked'
  if(match.priced===match.qty)return 'Quoted'
  if(match.priced)return 'Partial quote'
  switch(match.reason){
    case 'no_price':return 'No price for this part and color'
    case 'unknown_part':return 'Part not recognized'
    case 'colour_does_not_exist':return 'Color not recognized'
    case 'more_than_we_can_supply':return 'Quantity unavailable'
    default:return 'No quote returned'
  }
}

// Only exact lines the provider priced can reach its checkout.
// A different store needs separate evidence. Never assign the remainder.
export function sourcePlan(order:Order,market:string,check?:Check){
  const plan=check&&servicePlan(order,market,check.quote,check.skip,check.limits)
  const matches=new Map(check?.quote.matches.map(m=>[m.id,m]))
  const rows=order.rows.filter(l=>l.need).map(line=>{
    const match=matches.get(line.part.id)
    const exact=check?.quote.blocked?0:match?.priced??0
    return {line,match,exact,rest:line.need-exact,reason:reason(line.part,match,check)}
  })
  const groups=plan?.groups??[]
  const exact=groups[0]?.pieces??0
  const rest=order.needed-exact
  const expired=!!check&&Date.now()-check.quote.checked>=reviewWindow
  const unconfirmed=expired||!plan||plan.unconfirmed
  return {rows,groups,exact,rest,expired,unconfirmed,canCheckout:!unconfirmed&&exact>0}
}
export type Plan=ReturnType<typeof sourcePlan>
