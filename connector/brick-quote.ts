import { z } from 'zod'
import { parts } from '../src/catalog/parts.ts'
import { maximum } from '../src/project/format.ts'
import { markets } from '../src/build/shopping.ts'
import { brickLink } from '../src/build/wanted.ts'
import { destination,exclusion,type Asked,type CheckoutMode,type ServiceQuote,type Match } from '../src/build/brick-quote.ts'

const endpoint='https://mcp.welovewhatyoubuild.com/mcp'
const countries=new Set(markets.map(([code])=>destination(code)).filter(Boolean))
const qty=z.int().positive().max(maximum)
export const input=z.strictObject({
  country:z.string().refine(code=>countries.has(code)),
  lines:z.array(z.strictObject({id:z.string().refine(id=>parts.has(id)&&!exclusion(parts.get(id)!)),qty})).min(1).max(Math.min(2000,parts.size))
})
const numberOrText=z.union([z.string(),z.int()])
const identity={
  line_no:z.int().positive(),ref:z.string(),part:numberOrText,colour:numberOrText,
  asked_part:numberOrText.optional(),asked_colour:numberOrText.optional(),asked_color:numberOrText.optional(),
  served_colour:z.never().optional(),served_color:z.never().optional(),replacement:z.never().optional(),
  served_part:z.string().min(1).optional(),served_because:z.string().optional(),part_name:z.string().nullable().optional(),
  qty_needed:z.int().positive().optional()
}
const cents=z.int().nonnegative().nullable()
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const result=z.object({
  fixture:z.literal(false),country:z.string(),can_be_ordered:z.boolean(),why_not:z.string().nullable(),
  lines:z.array(z.object({...identity,qty_asked:qty,qty_priced:z.int().nonnegative(),line_total_eur:z.number().nonnegative().nullable()})),
  left_out:z.array(z.object({...identity,qty:numberOrText,reason:z.string()})),
  to_pay_in_euro_cents:z.object({parts:cents,shipping:cents,duties:cents,small_order_extra:cents.optional(),total_to_pay:cents}),
  vat:z.string(),ships_by:date.nullable(),delivery_estimate:z.object({earliest:date,latest:date,test_data:z.boolean()}).nullable()
})

export function toSupplier({id,qty}:Asked,index:number){
  const element=parts.get(id)
  if(!element||exclusion(element))throw Error('Unverified variant')
  const {code,color}=brickLink(element)
  return {part:code,colour:color,qty,ref:String(index+1)}
}
const verify=(ok:unknown)=>{if(!ok)throw Error('Invalid supplier result')}
export function reconcile(country:string,asked:Asked[],raw:unknown):ServiceQuote{
  const data=result.parse(raw)
  verify(data.country===country)
  const sent=asked.map(toSupplier)
  const charged=new Map<number,typeof data.lines[number]>()
  const omitted=new Map<number,typeof data.left_out[number]>()
  for(const line of [...data.lines,...data.left_out]){
    const n=line.line_no-1
    const l=sent[n]
    verify(l&&line.ref===l.ref&&String(line.part)===l.part&&String(line.colour)===String(l.colour))
    if(line.asked_part!==undefined)verify(String(line.asked_part)===l.part)
    for(const color of [line.asked_colour,line.asked_color])if(color!==undefined)verify(String(color)===String(l.colour))
    if('qty_priced' in line){
      verify(!charged.has(n)&&line.qty_asked===l.qty&&line.qty_priced>0)
      charged.set(n,line)
    }else{
      verify(!omitted.has(n)&&/^[1-9]\d*$/.test(String(line.qty)))
      omitted.set(n,line)
    }
  }
  const matches=asked.map((item,n):Match=>{
    const yes=charged.get(n),no=omitted.get(n)
    if(yes?.qty_needed!==undefined&&no?.qty_needed!==undefined)verify(yes.qty_needed===no.qty_needed)
    const served=yes?.served_part??no?.served_part
    const needed=yes?.qty_needed??no?.qty_needed??item.qty
    verify((yes?.qty_priced??0)+Number(no?.qty??0)===needed)
    if(served){
      verify(!yes?.served_part||!no?.served_part||yes.served_part===no.served_part)
      return {...item,priced:0,reason:'alternative',alternative:{
        part:served,name:yes?.part_name??no?.part_name??'',qty:yes?.qty_priced??0,
        why:yes?.served_because??no?.served_because??'equivalent'
      }}
    }
    verify(needed===item.qty&&!yes?.served_because&&!no?.served_because)
    if(yes&&data.can_be_ordered)verify(yes.line_total_eur!==null)
    return {...item,priced:yes?.qty_priced??0,reason:no?.reason,
      cents:yes?.line_total_eur==null?undefined:Math.round(yes.line_total_eur*100)}
  })
  const {parts:subtotal,shipping,duties,small_order_extra:fee=0,total_to_pay:total}=data.to_pay_in_euro_cents
  const quote:ServiceQuote={country,matches,checked:Date.now(),vat:data.vat,dispatch:data.ships_by??undefined}
  if(data.delivery_estimate&&!data.delivery_estimate.test_data)
    quote.arrival=data.delivery_estimate.earliest+' – '+data.delivery_estimate.latest
  if(!data.can_be_ordered)quote.blocked=data.why_not||'The supplier cannot offer delivery for this list.'
  else{
    if(subtotal===null||shipping===null||fee===null||duties===null||total===null||
        subtotal+shipping+fee+duties!==total||!charged.size||total<=0)throw Error('Incomplete total')
    quote.cost={parts:subtotal,shipping,fee,duties,total}
  }
  return quote
}

export const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
function limited(value:unknown,source:'app'|'supplier'='supplier'){
  const wait=typeof value==='string'&&!Number.isFinite(Number(value))?(Date.parse(value)-Date.now())/1000:Number(value)
  const seconds=Number.isFinite(wait)&&wait>0?Math.ceil(wait):60
  return reply({error:'rate',source,seconds},429)
}
const failed=()=>reply({error:'unavailable'},502)

export function validLines(lines:Asked[]){
  return new Set(lines.map(l=>l.id)).size===lines.length&&lines.reduce((n,l)=>n+l.qty,0)<=maximum
}

// The only two supported calls. Neither accepts browser-supplied tool names or arguments.
export async function supplier(send:typeof fetch,country:string,lines:Asked[],key?:string){
  const response=await send(endpoint,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',
      params:{name:key?'place_order':'quote_list',arguments:{country,lines:lines.map(toSupplier),idempotency_key:key}}})
  })
  if(response.status===429)return {failure:limited(response.headers.get('Retry-After'))}
  if(!response.ok)return {failure:failed()}
  const envelope=await response.json() as {jsonrpc:string;id:number;result?:{
    isError?:boolean;content?:{text?:string}[];structuredContent?:unknown}}
  if(!envelope.result||envelope.jsonrpc!=='2.0'||envelope.id!==1)return {failure:failed()}
  return {answer:envelope.result}
}

// A fixed, stateless quote call. Never forward a user-selected tool, URL,
// free-form arguments, model, cookies, or any of the browser's headers.
export async function brickQuote(request:Request,allow:()=>Promise<boolean>,send:typeof fetch=fetch,checkoutMode:CheckoutMode='simulation'){
  if(request.method!=='POST')return reply({error:'method'},405)
  if(request.headers.get('Content-Type')!=='application/json')return reply({error:'type'},415)
  const size=Number(request.headers.get('Content-Length'))
  if(!size||size>80000)return reply({error:'size'},413)
  if(!await allow())return limited(60,'app')
  const inputData=input.safeParse(await request.json().catch(()=>null))
  if(!inputData.success)return reply({error:'invalid'},400)
  const {country,lines}=inputData.data
  if(!validLines(lines))return reply({error:'invalid'},400)
  try{
    const {answer,failure}=await supplier(send,country,lines)
    if(failure)return failure
    if(answer.isError){
      const error=JSON.parse(answer.content?.[0]?.text??'{}')
      if(error.code==='rate_limited'||error.status===429)return limited(error.details?.retry_after_seconds)
      if(error.code==='nothing_priceable')return reply({country,checked:Date.now(),
        matches:lines.map(l=>({...l,priced:0,reason:'no_quote'})),blocked:'Brick Service could not price this list.'})
      return error.status===422||error.status===400?reply({error:'unsupported'},422):failed()
    }
    return reply({...reconcile(country,lines,answer.structuredContent),checkoutMode})
  }catch{return failed()}
}
