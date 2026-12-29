import { exclusion } from './brick-quote.ts'
import { localShop,markets,pickFiles,type Line,type Order } from './shopping.ts'
import { wanted,wantedLots } from './wanted.ts'

export const shops={
  lego:'LEGO Pick a Brick',
  owl:'Brick Owl',
  bricklink:'BrickLink',
  wlwyb:'We Love What You Build'
}
export type Shop=keyof typeof shops
export const brickService='https://welovewhatyoubuild.com/bricks/shop/quote'
export const deliveryCurrency=(market:string)=>{
  const currencies:Record<string,string>={
    'en-us':'USD','en-ca':'CAD','en-gb':'GBP','en-au':'AUD','en-nz':'NZD',
    'da-dk':'DKK','sv-se':'SEK','pl-pl':'PLN','en-cz':'CZK','en-hu':'HUF','ro-ro':'RON','':'USD'
  }
  return currencies[market]??'EUR'
}
export const isEU=(market:string)=>markets.some(([code])=>code===market)&&!['','en-us','en-ca','en-gb','en-au','en-nz'].includes(market)

export interface Parcel {
  shop:Shop
  rows:Line[]
  pieces:number
}
export interface Option {
  id:string
  name:string
  detail:string
  groups:Parcel[]
  unconfirmed?:boolean
}

// A request only. An export is never evidence for a price comparison.
export function optionsFor(order:Order,market:string):Option[]{
  const rows=order.rows.filter(r=>r.need>0)
  const options:Option[]=[]
  function add(shop:Shop,lines:Line[],detail:string){
    if(!lines.length)return
    const pieces=lines.reduce((n,r)=>n+r.need,0)
    options.push({id:shop,name:shops[shop],detail,unconfirmed:true,groups:[{shop,rows:lines,pieces}]})
  }
  if(localShop(market))add('lego',rows,'Check on LEGO.com')
  if(market)add('wlwyb',rows.filter(r=>!exclusion(r.part)),'Request a quote')
  return options
}

export function shoppingFiles(group:Parcel,condition:'new'|'either'='new'){
  const {shop}=group
  if(shop==='wlwyb'){
    // The columns their quote page and docs name, colour spelled this way.
    // Use BrickLink's part/color pair, never the combined LEGO element ID.
    if(group.rows.some(r=>exclusion(r.part)))throw Error('Unverified variant in Brick Service file')
    const {lots,review}=wantedLots(group)
    const lines=lots.map(({code,color,count})=>[code,color,count].join(','))
    const csv=['part,colour,qty',...lines,''].join('\r\n')
    return {files:[csv],review,format:'CSV'}
  }
  if(shop==='bricklink'){
    const {xml,review}=wanted(group,condition)
    return {files:[xml],review,format:'XML'}
  }
  return {files:pickFiles(group,shop==='owl'?300:200),review:[],format:'CSV'}
}

// Prices are entered by the builder for this destination in one currency.
// Reject ambiguous thousands separators, missing amounts and partial quotes.
export function priceInCents(value:string){
  const match=/^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(value.trim())
  if(!match)return
  const cents=Number(match[1])*100+Number((match[2]??'').padEnd(2,'0'))
  return cents>0?cents:undefined
}
export interface Quote { amounts:string[]; complete:boolean; confirmedAt?:number }
export function confirmedPrice({groups,unconfirmed}:Option,quote?:Quote){
  if(unconfirmed||!quote?.complete||!groups.length||quote.amounts.length!==groups.length)return
  const amounts=quote.amounts.map(priceInCents)
  if(amounts.every(v=>v!==undefined))return {amounts,total:amounts.reduce((sum,n)=>sum+n,0)}
}
export function comparePrices(options:Option[],quotes:Map<string,Quote>){
  const totals=new Map<string,number>()
  for(const option of options){
    const price=confirmedPrice(option,quotes.get(option.id))
    if(price)totals.set(option.id,price.total)
  }
  const best=totals.size>=2?Math.min(...totals.values()):undefined
  const lego=totals.get('lego')
  return {totals,best,savings:best!==undefined&&lego!==undefined?lego-best:undefined}
}
