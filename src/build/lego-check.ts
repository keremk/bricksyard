import { rows,inventoryLimit } from './inventory.ts'
import { localShop,pickABrick,type Line } from './shopping.ts'

export const legoPath='/connect/lego-listings'
export const legoBatch=50
export const listingLife=15*60*1000
export const listingLabels={
  available:'Listed as available',
  soldOut:'Out of stock',
  unmatched:'No exact listing found',
  unknown:'Couldn’t verify listing'
} as const
export type Listing=keyof typeof listingLabels
export type Listings=Map<string,Listing>

// A regional search is a lookup only. Leave unavailable markets without a link.
export function legoSearch(market:string,ids:string[]){
  if(!localShop(market)||!ids.length||ids.length>legoBatch||ids.some(id=>!/^\d+$/.test(id)))return
  return pickABrick(market)+'?includeOutOfStock=true&query='+ids.join('+')
}

// Only use reports with an explicit error. A plain elementId,quantity request
// cannot establish what LEGO rejected. A missing row never proves acceptance.
export interface Issue {id:string;quantity:number;error:string}
export function readIssues(text:string,lines:Line[]){
  if(text.length>inventoryLimit)throw Error('Use an error report under 5 MB.')
  const list=rows(text.trimStart())
  const header=list.next().value?.map(s=>s.toLowerCase().replace(/[\s._-]/g,''))??[]
  const code=header.findIndex(k=>['elementid','idelemento','iddelelemento','iddepieza'].includes(k))
  const qty=header.findIndex(k=>['quantity','cantidad'].includes(k))
  const error=header.findIndex(k=>['error','errormessage','mensajeerror','mensajedeerror'].includes(k))
  if([code,qty,error].includes(-1)||header.length!==3)
    throw Error('Choose an error report with Element ID, Quantity and Error columns.')
  const requested=new Map(lines.map(l=>[l.part.id,l.need]))
  const issues=new Map<string,Issue>()
  for(const record of list){
    const id=record[code],n=record[qty],message=record[error]
    if(record.length!==3||!message||!requested.has(id)||!/^[1-9]\d*$/.test(n)||Number(n)>requested.get(id)!)
      throw Error('This report has parts or quantities that aren’t on your LEGO list. Use the report for the list you downloaded here.')
    if(issues.has(id))throw Error('The report repeats element #'+id+'. Check the report before importing.')
    issues.set(id,{id,quantity:Number(n),error:message.slice(0,200)})
  }
  if(!issues.size)throw Error('No reported issues in this file.')
  return [...issues.values()]
}

export function signature(lines:Line[]){
  return JSON.stringify(lines.filter(r=>r.need).map(r=>[r.part.id,r.need]).sort())
}
