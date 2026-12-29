import { markets,type Order,type Line } from './shopping.ts'
import { parts,type Element } from '../catalog/parts.ts'
import { brickLink } from './wanted.ts'
import type { Parcel } from './suppliers.ts'

export const quotePath='/connect/brick-quote'
export const checkoutPath='/connect/brick-checkout'
export const reviewWindow=15*60*1000
export type CheckoutMode='simulation'|'live'
export function destination(market:string){
  return market&&markets.some(([code])=>code===market)?market.slice(-2).toUpperCase():''
}
export interface Asked { id:string; qty:number }
export interface Match extends Asked {
  priced:number
  reason?:string
  cents?:number
  alternative?:{part:string;name:string;qty:number;why:string}
}
export interface ServiceQuote {
  checkoutMode?:CheckoutMode
  country:string
  matches:Match[]
  checked:number
  cost?:{parts:number;shipping:number;fee:number;duties:number;total:number}
  vat?:string
  dispatch?:string
  arrival?:string
  blocked?:string
}

// The service takes a part/color pair, not a LEGO element ID. Only accept
// reversible, unique pairs. Fail closed if a catalog change introduces aliases.
const pair=(p:Element)=>{
  const {code,color}=brickLink(p)
  return code+'/'+color
}
const pairs=new Map<string,number>()
for(const p of parts.values())pairs.set(pair(p),(pairs.get(pair(p))??0)+1)
export const isPrint=(part:Element)=>/pr\d+/.test(part.ref)||/printed/i.test(part.name)
export function exclusion(part:Element){
  if(isPrint(part))return 'Brick Service does not sell printed parts'
  if(brickLink(part).check||pairs.get(pair(part))!==1)return 'Exact variant unverified'
  return ''
}
export function requestLines(order:Order,skip:ReadonlySet<string>){
  return order.rows.filter(r=>r.need&&!skip.has(r.part.id)&&!exclusion(r.part)).map(r=>({id:r.part.id,qty:r.need}))
}

// Reconcile against the current balance, never a project title or just the total.
// A suggested replacement isn't an exact match and never changes the design.
export function servicePlan(order:Order,market:string,quote:ServiceQuote,skip:ReadonlySet<string>,limits?:ReadonlyMap<string,number>){
  const asked=requestLines(order,skip)
  if(quote.country!==destination(market)||!asked.length||quote.matches.length!==asked.length)
    throw Error('Wrong quote')
  const byId=new Map(quote.matches.map(m=>[m.id,m]))
  const priced:Line[]=[],rest:Line[]=[]
  for(const row of order.rows){
    if(!row.need)continue
    if(skip.has(row.part.id)||exclusion(row.part)){rest.push(row);continue}
    const match=byId.get(row.part.id)
    const requested=limits?.get(row.part.id)??row.need
    if(!match||match.qty!==requested||!Number.isSafeInteger(requested)||requested<=0||requested>row.need||
       !Number.isSafeInteger(match.priced)||match.priced<0||match.priced>requested||match.alternative&&match.priced)
      throw Error('Mismatched quote')
    const n=quote.blocked?0:match.priced
    if(n)priced.push({...row,need:n})
    if(n<row.need)rest.push({...row,need:row.need-n})
  }
  const groups:Parcel[]=[]
  const add=(shop:Parcel['shop'],rows:Line[])=>{
    if(rows.length)groups.push({shop,rows,pieces:rows.reduce((n,r)=>n+r.need,0)})
  }
  add('wlwyb',priced)
  const comparable=!!quote.cost&&!quote.blocked&&!quote.matches.some(m=>m.alternative)&&priced.length>0
  return {groups,unresolved:rest,unconfirmed:!comparable,detail:priced.length?'Quoted pieces':'No quote'}
}

export type Cost=NonNullable<ServiceQuote['cost']>
export function sameCost(a:Cost,b:Cost){
  return a.parts===b.parts&&a.fee===b.fee&&a.shipping===b.shipping&&a.duties===b.duties&&a.total===b.total
}

export function checkoutLink(value:unknown){
  if(typeof value!=='string')return
  try{
    const url=new URL(value)
    if(url.origin==='https://welovewhatyoubuild.com'&&!url.username&&!url.password)return url.href
  }catch{/* Invalid checkout links are never opened. */}
}
