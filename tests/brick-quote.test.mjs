import test from 'node:test'
import assert from 'node:assert/strict'
import { brickQuote,reconcile } from '../connector/brick-quote.ts'
import { destination,requestLines,servicePlan } from '../src/build/brick-quote.ts'
import { shopping } from '../src/build/shopping.ts'
import { comparePrices,optionsFor } from '../src/build/suppliers.ts'
import { brickLink } from '../src/build/wanted.ts'
import { parts } from '../src/catalog/parts.ts'

const bill=shopping({pieces:['300121','300121','300121','302326','302326'].map((item,id)=>({item,id}))},{'300121':1})
const skip=new Set()
const asked=requestLines(bill,skip)
const input={country:'ES',lines:asked}
const records=asked.map(({id,qty},i)=>{
  const {code,color}=brickLink(parts.get(id))
  return {line_no:i+1,part:code,colour:color,ref:String(i+1),qty_priced:qty,qty_asked:qty,line_total_eur:1.75}
})
const answer=()=>({
  country:'ES',fixture:false,can_be_ordered:true,why_not:null,
  to_pay_in_euro_cents:{parts:350,small_order_extra:1000,shipping:2100,duties:0,total_to_pay:3450},
  lines:structuredClone(records),left_out:[],vat:'VAT included',ships_by:'2027-01-05',delivery_estimate:null
})
const post=(payload=input)=>{
  const body=JSON.stringify(payload)
  return new Request('https://bricksyard.app/connect/brick-quote',{
    method:'POST',headers:{'Content-Type':'application/json','Content-Length':String(body.length),
      cookie:'private',authorization:'private'},body})
}
const allowed=async()=>true
const envelope=result=>Response.json({jsonrpc:'2.0',id:1,result})

test('only quote_list can leave the quote endpoint and only catalog identifiers, counts, line refs and country cross the boundary',async()=>{
  let calls=0
  const res=await brickQuote(post(),allowed,async(url,params)=>{
    calls++
    assert.equal(url,'https://mcp.welovewhatyoubuild.com/mcp')
    assert.equal(params.redirect,'error')
    assert.deepEqual(Object.keys(params.headers).sort(),['Accept','Content-Type'])
    assert.deepEqual(JSON.parse(params.body),{jsonrpc:'2.0',id:1,method:'tools/call',params:{
      name:'quote_list',arguments:{country:'ES',lines:[
        {part:'3001',colour:5,qty:2,ref:'1'},{part:'3023',colour:11,qty:2,ref:'2'}
      ]}
    }})
    return envelope({structuredContent:answer()})
  })
  assert.equal(res.status,200)
  assert.equal(res.headers.get('Cache-Control'),'no-store')
  assert.equal(calls,1)
  const result=await res.json()
  assert.equal(result.cost.total,3450)
  assert.equal(result.matches[0].cents,175)
  assert.deepEqual(servicePlan(bill,'es-es',result,skip).groups.map(g=>g.pieces),[4])
  assert.equal(destination('en-gb'),'GB')
  assert.equal(destination('hr'),'HR')
  assert.equal(destination(''),'')
})
test('untrusted, duplicate, over-limit, unknown and unwanted inputs cannot be forwarded',async()=>{
  let calls=0
  const send=()=>{calls++;throw Error('not expected')}
  for(const bad of [{...input,name:'other'}, {...input,model:'text'}, {...input,country:'XX'},
    {lines:[]},{lines:[...asked,asked[0]]},{lines:[{id:'00000000',qty:1}]},
    {lines:[{...asked[0],ref:'arbitrary'}]},{lines:[{...asked[0],qty:0}]},
    {lines:[{...asked[0],qty:10000},asked[1]]}]){
    assert.equal((await brickQuote(post({...input,...bad}),allowed,send)).status,400)
  }
  const limited=await brickQuote(post(),async()=>false,send)
  assert.equal(limited.status,429)
  assert.deepEqual(await limited.json(),{error:'rate',source:'app',seconds:60})
  assert.equal(calls,0)
})
test('partial quantities are counted once even when the response is reordered',()=>{
  const a=answer()
  a.lines.reverse()
  a.lines[0].qty_priced=1
  a.left_out=[{...a.lines[0],qty:1,reason:'more_than_we_can_supply'}]
  const q=reconcile('ES',asked,a)
  const plan=servicePlan(bill,'es-es',q,skip)
  assert.deepEqual(plan.groups.map(g=>g.pieces),[3])
  assert.equal(plan.unresolved[0].part.id,'302326')
  assert.equal(q.matches[1].reason,'more_than_we_can_supply')
  assert.equal(comparePrices([{id:'wlwyb',...plan}],new Map([['wlwyb',{amounts:['34.50',''],complete:true}]])).totals.size,0)
})
test('an alternate part or mould never silently changes the requested list or wins a price comparison',()=>{
  const a=answer()
  Object.assign(a.lines[1],{served_part:'xyz',served_because:'equivalent',qty_needed:4,qty_priced:4})
  const q=reconcile('ES',asked,a)
  const plan=servicePlan(bill,'es-es',q,skip)
  assert.deepEqual(plan.groups.map(g=>g.pieces),[2])
  assert.equal(q.matches[1].alternative.qty,4)
  assert.equal(plan.unresolved[0].part.id,'302326')
  const options=optionsFor(bill,'es-es')
  Object.assign(options.find(o=>o.id==='wlwyb'),plan)
  assert.equal(comparePrices(options,new Map([['wlwyb',{amounts:['34.50','10'],complete:true}]])).totals.size,0)
})
test('rejects missing, duplicate, mismatched and simulated supplier data and incomplete or inconsistent totals',()=>{
  for(const edit of [a=>a.lines.pop(),a=>a.lines.push(a.lines[0]),a=>a.country='DE',a=>a.fixture=true,
    a=>a.lines[0].asked_part='other',a=>a.lines[0].asked_colour=99,a=>a.lines[0].asked_color=99,
    a=>a.lines[0].served_colour=5,a=>a.lines[0].part='abc',a=>a.lines[0].colour=85,a=>a.lines[0].ref='2',a=>a.lines[0].qty_priced--,
    a=>a.lines[0].qty_asked++,a=>a.to_pay_in_euro_cents.shipping=null,a=>a.to_pay_in_euro_cents.total_to_pay++,
    a=>a.lines[0].line_total_eur=null]){
    const a=answer();edit(a)
    assert.throws(()=>reconcile('ES',asked,a))
  }
  const a=answer()
  a.can_be_ordered=false
  a.why_not='Delivery unavailable'
  a.to_pay_in_euro_cents.shipping=null
  const q=reconcile('ES',asked,a)
  assert.equal(q.cost,undefined)
  assert.equal(q.blocked,a.why_not)
})
test('no-price, rate limiting, malformed data and outages never turn into a zero-cost offer',async()=>{
  const send=async result=>brickQuote(post(),allowed,async()=>result)
  const error=code=>envelope({isError:true,content:[{text:JSON.stringify({code})}]})
  const q=await (await send(error('nothing_priceable'))).json()
  assert.equal(q.cost,undefined)
  assert.ok(q.matches.every(m=>m.reason==='no_quote'))
  assert.deepEqual(servicePlan(bill,'es-es',q,skip).groups.map(g=>[g.shop,g.pieces]),[])
  assert.equal((await send(error('rate_limited'))).status,429)
  const limited=await send(new Response('',{status:429,headers:{'Retry-After':'12'}}))
  assert.deepEqual(await limited.json(),{error:'rate',source:'supplier',seconds:12})
  const date=new Date(Date.now()+30000).toUTCString()
  const timed=await send(new Response('',{status:429,headers:{'Retry-After':date}}))
  const {seconds}=await timed.json()
  assert.ok(seconds>=28&&seconds<=30)
  for(const res of [error('server'),new Response('Error',{status:500}),new Response('<html>'),envelope({structuredContent:{}})])
    assert.equal((await send(res)).status,502)
})
