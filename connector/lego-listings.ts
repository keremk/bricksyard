import { z } from 'zod'
import { parts } from '../src/catalog/parts.ts'
import { legoBatch,type Listing } from '../src/build/lego-check.ts'
import { localShop } from '../src/build/shopping.ts'
import { deliveryCurrency } from '../src/build/suppliers.ts'
import { reply } from './brick-quote.ts'

// The regional Pick a Brick storefront groups colors into a single result.
// Request just the public listing fields. No session, cart or account operations.
const endpoint='https://www.lego.com/api/graphql/PickABrickQuery'
const query=`query PickABrickQuery($input: ElementQueryInput!) {
  searchElements(input: $input) {
    total count
    results {
      id designId availability price { currencyCode centAmount }
      siblings { id availability price { currencyCode centAmount } }
    }
  }
}`
const input=z.strictObject({
  market:z.string().refine(localShop),
  ids:z.array(z.string().refine(id=>parts.has(id))).min(1).max(legoBatch).refine(ids=>new Set(ids).size===ids.length)
})
const variant=z.object({
  id:z.string(),availability:z.string().nullish(),
  price:z.object({currencyCode:z.string(),centAmount:z.number().nullish()}).nullish()
})
const group=variant.extend({
  designId:z.string(),
  siblings:z.array(variant).max(500)
})
const envelope=z.object({
  errors:z.array(z.unknown()).length(0).optional(),
  data:z.object({searchElements:z.object({
    total:z.int().nonnegative(),count:z.int().nonnegative(),results:z.array(group).max(legoBatch)
  })})
})

export function matchListings(market:string,ids:string[],response:unknown){
  const {results,total,count}=envelope.parse(response).data.searchElements
  if(count!==results.length||total<count)throw Error('Invalid result count')
  const currency=deliveryCurrency(market)
  const requested=new Set(ids)
  const hits=new Map<string,{status:Listing;cents?:number}>()
  for(const item of results){
    for(const entry of [item,...item.siblings]){
      if(entry.price&&entry.price.currencyCode!==currency)throw Error('Wrong store currency')
      if(!requested.has(entry.id))continue
      // An element ID specifies the decoration and color. The group design
      // alone is insufficient. A sibling has its own independent stock flag.
      const state:Listing=String(parts.get(entry.id)?.design)!==item.designId?'unknown':
        entry.availability==='AVAILABLE'?'available':entry.availability==='OUT_OF_STOCK'?'soldOut':'unknown'
      const cents=entry.price?.centAmount
      const hit:{status:Listing;cents?:number}={status:state}
      if(state!=='unknown'&&cents&&Number.isSafeInteger(cents)&&cents>0)hit.cents=cents
      const previous=hits.get(entry.id)
      if(previous&&previous.status!==state)hits.set(entry.id,{status:'unknown'})
      else if(previous&&previous.cents!==hit.cents)hits.set(entry.id,{status:state})
      else hits.set(entry.id,hit)
    }
  }
  return ids.map(id=>({id,...hits.get(id)??{status:total===count?'unmatched':'unknown'}}))
}

export async function legoListings(request:Request,allow:()=>Promise<boolean>,send:typeof fetch){
  if(request.method!=='POST')return reply({error:'method'},405)
  if(request.headers.get('Content-Type')!=='application/json')return reply({error:'type'},415)
  const bytes=Number(request.headers.get('Content-Length'))
  if(!Number.isSafeInteger(bytes)||bytes<=0||bytes>2048)return reply({error:'size'},413)
  if(!await allow())return reply({error:'rate',seconds:60},429)
  const payload=input.safeParse(await request.json().catch(()=>null))
  if(!payload.success)return reply({error:'invalid'},400)
  const {market,ids}=payload.data
  const [language,country]=market.split('-')
  const variables={input:{page:1,perPage:legoBatch,sort:{key:'RELEVANCE',direction:'DESC'},
    availability:['AVAILABLE','OUT_OF_STOCK'],query:ids.join(' '),fetchSiblings:true}}
  try{
    const response=await send(endpoint,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json','Accept':'application/json','User-Agent':'BricksYard/1.0 (+https://bricksyard.app/)','x-locale':language+'-'+country.toUpperCase()},
      body:JSON.stringify({operationName:'PickABrickQuery',variables,query})
    })
    if(response.status===429){
      const seconds=Number(response.headers.get('Retry-After'))
      return reply({error:'rate',seconds:Number.isSafeInteger(seconds)&&seconds>0?seconds:60},429)
    }
    if(!response.ok)throw Error('HTTP '+response.status)
    const listings=matchListings(market,ids,await response.json())
    return reply({market,currency:deliveryCurrency(market),listings,checked:Date.now()})
  }catch{return reply({error:'unavailable'},502)}
}
