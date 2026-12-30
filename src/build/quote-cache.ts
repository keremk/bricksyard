import { z } from './zod.ts'
import { exclusion,servicePlan } from './brick-quote.ts'
import { parts } from '../catalog/parts.ts'
import type { Order } from './shopping.ts'
import type { Check } from './sourcing.ts'

// Keep only validated pricing fields. Never serialize a request or the
// supplier's original response.
const amount=z.int().nonnegative()
const line=z.object({id:z.string(),qty:z.int().positive()})
const result=z.object({
  country:z.string(),checked:z.int().positive(),
  matches:z.array(line.extend({
    priced:amount,cents:amount.optional(),reason:z.string().optional(),
    alternative:z.object({part:z.string(),name:z.string(),qty:amount,why:z.string()}).optional()
  })).min(1).max(2000),
  cost:z.object({parts:amount,shipping:amount,fee:amount,duties:amount,total:z.int().positive()}).optional(),
  blocked:z.string().optional(),vat:z.string().optional(),dispatch:z.string().optional(),arrival:z.string().optional()
}).refine(({cost,blocked})=>cost?!blocked&&cost.total===cost.parts+cost.shipping+cost.fee+cost.duties:!!blocked)
const entry=z.object({project:z.string(),market:z.string(),skipped:z.array(line),quote:result})
type Entry=z.infer<typeof entry>
const key='brick-quotes.v2'
const lifetime=24*60*60*1000
const usable=(q:Entry['quote'])=>q.checked<=Date.now()+60000&&Date.now()-q.checked<lifetime
type Preferences={get:(key:string)=>string|null;set:(key:string,value:string)=>void}

export function quoteCache(storage:Preferences){
  function read():Entry[]{
    try{
      const data=JSON.parse(storage.get(key)??'[]')
      if(!Array.isArray(data))return []
      const entries:Entry[]=[]
      for(const row of data.slice(0,6)){
        const parsed=entry.safeParse(row)
        if(parsed.success&&usable(parsed.data.quote))entries.push(parsed.data)
      }
      if(entries.length!==data.length)storage.set(key,JSON.stringify(entries))
      return entries
    }catch{return []}
  }
  function others(project:string,market:string){
    return read().filter(r=>r.project!==project||r.market!==market)
  }
  return {
    clear(){storage.set(key,'[]')},
    remember(project:string,market:string,order:Order,skip:Set<string>,raw:unknown):Check{
      const quote=result.parse(raw)
      if(!usable(quote))throw Error('Invalid quote time')
      servicePlan(order,market,quote,skip)
      const skipped=order.rows.filter(r=>r.need&&(skip.has(r.part.id)||exclusion(r.part))).map(r=>({id:r.part.id,qty:r.need}))
      const next={project,market,quote,skipped}
      storage.set(key,JSON.stringify([next,...others(project,market)].slice(0,6)))
      return {quote,skip}
    },
    restore(project:string,market:string,order:Order):Check|undefined{
      const match=read().find(r=>r.project===project&&r.market===market)
      if(!match)return
      const {quote,skipped}=match
      const need=new Map(order.rows.map(r=>[r.part.id,r.need]))
      // Printed and uncertain parts were never sent, so swapping them changes nothing.
      const known=(id:string)=>{const part=parts.get(id);return !!part&&!!exclusion(part)}
      const declined=skipped.filter(r=>!known(r.id))
      if(declined.some(r=>need.get(r.id)!==r.qty))return
      const skip=new Set([...declined.map(r=>r.id),...order.rows.filter(r=>r.need&&exclusion(r.part)).map(r=>r.part.id)])
      try{
        servicePlan(order,market,quote,skip)
        return {quote,skip,restored:true}
      }catch{return}
    },
    forget(project:string,market:string){
      storage.set(key,JSON.stringify(others(project,market)))
    }
  }
}
