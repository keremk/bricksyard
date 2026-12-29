import { z } from 'zod'
import { checkoutLink,reviewWindow,sameCost,type CheckoutMode } from '../src/build/brick-quote.ts'
import { input,reconcile,reply,supplier,toSupplier,validLines } from './brick-quote.ts'

const cents=z.int().nonnegative()
const review=input.extend({
  mode:z.enum(['simulation','live']),consent:z.literal(true),key:z.uuid(),checked:z.int().positive(),
  cost:z.strictObject({parts:cents,shipping:cents,fee:cents,duties:cents,total:z.int().positive()})
})
type Review=z.infer<typeof review>
const result=z.object({
  state:z.literal('awaiting_payment'),prefilled:z.literal(false),
  checkout_url:z.string().nullable(),expires_at:z.string(),seconds_left:z.int().positive(),
  lines_left_out:z.array(z.int()).length(0),
  lines:z.array(z.object({
    line_no:z.int().positive(),part:z.string(),colour:z.int(),qty:z.int().positive(),
    asked_part:z.never().optional(),served_because:z.never().optional(),served_part:z.never().optional(),
    served_colour:z.never().optional(),served_color:z.never().optional(),asked_colour:z.never().optional(),
    asked_color:z.never().optional(),replacement:z.never().optional()
  })),
  to_pay_in_euro_cents:z.object({
    parts:cents,shipping:cents,small_order_extra:cents.optional(),duties:cents,total_to_pay:cents
  })
})

// Exercise the same receipt checks in preview. There is deliberately no redirect or order ID.
function simulate({lines,cost}:Review){
  return {
    state:'awaiting_payment',prefilled:false,checkout_url:null,
    expires_at:new Date(Date.now()+86400000).toISOString(),seconds_left:86400,lines_left_out:[],
    lines:lines.map((l,i)=>({line_no:i+1,...toSupplier(l,i)})),
    to_pay_in_euro_cents:{...cost,small_order_extra:cost.fee,total_to_pay:cost.total}
  }
}

function receipt(review:Review,raw:unknown){
  const r=result.parse(raw)
  const {parts,shipping,small_order_extra:fee=0,duties,total_to_pay:total}=r.to_pay_in_euro_cents
  const cost={parts,shipping,fee,duties,total}
  const expected=review.lines.map(toSupplier)
  const url=checkoutLink(r.checkout_url)
  if(!sameCost(cost,review.cost)||!(Date.parse(r.expires_at)>Date.now())||
    review.mode==='live'&&!url||r.lines.length!==expected.length||
    new Set(r.lines.map(l=>l.line_no)).size!==expected.length)throw Error('Unverified checkout')
  for(const l of r.lines){
    const row=expected[l.line_no-1]
    if(!row||row.part!==l.part||row.colour!==l.colour||row.qty!==l.qty)throw Error('Checkout changed')
  }
  return reply({mode:review.mode,cost,pieces:expected.reduce((n,l)=>n+l.qty,0),
    expires:r.expires_at,url:review.mode==='live'?url:null})
}

export async function brickCheckout(request:Request,allow:()=>Promise<boolean>,mode:CheckoutMode,send:typeof fetch){
  if(request.method!=='POST')return reply({error:'method'},405)
  if(request.headers.get('Content-Type')!=='application/json')return reply({error:'type'},415)
  const size=Number(request.headers.get('Content-Length'))
  if(!size||size>80000)return reply({error:'size'},413)
  if(!await allow())return reply({error:'rate'},429)
  const parsed=review.safeParse(await request.json().catch(()=>null))
  if(!parsed.success||!validLines(parsed.data.lines))return reply({error:'invalid'},400)
  const data=parsed.data
  const {country,lines,checked,cost,key}=data
  if(cost.parts+cost.shipping+cost.fee+cost.duties!==cost.total)return reply({error:'invalid'},400)
  const changed=()=>reply({error:'refresh'},409)
  if(mode!==data.mode||checked>Date.now()+60000||Date.now()-checked>reviewWindow)return changed()
  if(mode!=='live')return receipt(data,simulate(data))

  // Reprice exactly the subset the buyer reviewed, with no silent substitutions.
  try{
    const {answer,failure}=await supplier(send,country,lines)
    if(failure||answer.isError)return changed()
    const fresh=reconcile(country,lines,answer.structuredContent)
    if(!fresh.cost||!sameCost(cost,fresh.cost)||fresh.matches.some(m=>m.priced!==m.qty||m.alternative))return changed()
  }catch{return changed()}
  // From this point the supplier might already have created an unpaid checkout.
  // Never retry automatically or return a changed, repeated or untrusted link.
  try{
    const {answer}=await supplier(send,country,lines,key)
    if(answer&&!answer.isError)return receipt(data,answer.structuredContent)
  }catch{/* No safe payment link. */}
  return reply({error:'uncertain'},502)
}
