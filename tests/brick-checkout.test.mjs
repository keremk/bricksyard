import test from 'node:test'
import assert from 'node:assert/strict'
import { brickCheckout } from '../connector/brick-checkout.ts'
import { checkoutLink,reviewWindow } from '../src/build/brick-quote.ts'

const cost={parts:3125,fee:0,shipping:2100,duties:0,total:5225}
const query={mode:'simulation',country:'ES',checked:Date.now(),key:crypto.randomUUID(),consent:true,
  lines:[{id:'300121',qty:3},{id:'302326',qty:2}],cost}
const post=(data)=>{
  const body=JSON.stringify(data)
  return new Request('http://localhost/connect/brick-checkout',{
    method:'POST',headers:{'Content-Type':'application/json','Content-Length':String(body.length),
      cookie:'private',authorization:'private'},body})
}
const yes=async()=>true
const mockUrl='https://welovewhatyoubuild.com/example-only'
const total={parts:3125,shipping:2100,duties:0,total_to_pay:5225}
const lines=[{part:'3001',colour:5,qty:3,line_no:1},{part:'3023',colour:11,qty:2,line_no:2}]
const price=()=>({country:'ES',fixture:false,can_be_ordered:true,why_not:null,
  to_pay_in_euro_cents:{...total},left_out:[],vat:'VAT included',ships_by:null,delivery_estimate:null,
  lines:lines.map(({qty,...l},i)=>({...l,ref:String(i+1),qty_asked:qty,qty_priced:qty,line_total_eur:i?11.25:20}))})
const receipt=()=>({state:'awaiting_payment',prefilled:false,checkout_url:mockUrl,
  expires_at:new Date(Date.now()+86400000).toISOString(),seconds_left:86400,lines_left_out:[],
  lines:structuredClone(lines),to_pay_in_euro_cents:{...total}})
const mock=data=>Response.json({jsonrpc:'2.0',id:1,result:{structuredContent:data}})

// All tests inject an in-memory transport, including the opt-in code path.
test('preview never contacts the supplier and a browser cannot switch the server to live',async()=>{
  let calls=0
  const send=()=>{calls++;throw Error('Network disabled')}
  const check=(patch={},mode='simulation',allow=yes)=>brickCheckout(post({...query,...patch}),allow,mode,send)
  const response=await check()
  assert.equal(response.status,200)
  assert.equal(response.headers.get('Cache-Control'),'no-store')
  const result=await response.json()
  assert.equal(result.mode,'simulation')
  assert.equal(result.pieces,5)
  assert.deepEqual(result.cost,cost)
  assert.equal(result.url,null)
  for(const bad of [{consent:false},{key:'bad'},{country:'ZZ'},{buyer:'private'},{url:mockUrl},{lines:[]},
    {lines:[query.lines[0],query.lines[0]]},{lines:[{id:'invalid',qty:1}]},{cost:{...cost,parts:1}}])
    assert.equal((await check(bad)).status,400)
  assert.equal((await check({},'simulation',async()=>false)).status,429)
  assert.equal((await check({mode:'live'})).status,409)
  assert.equal((await check({},'live')).status,409)
  assert.equal((await check({checked:Date.now()-reviewWindow-1})).status,409)
  for(const id of ['6554425','4222693'])assert.equal((await check({lines:[{id,qty:1}]})).status,400)
  assert.equal(calls,0)
})
async function runFake(before,after,record=[]){
  const send=async(url,params)=>{
    record.push({url,params,...JSON.parse(params.body).params})
    return mock(record.length===1?before:after)
  }
  return brickCheckout(post({...query,mode:'live'}),yes,'live',send)
}
test('a simulated supplier receives the reviewed subset twice, same country and unique key, no personal data',async()=>{
  const record=[]
  const res=await runFake(price(),receipt(),record)
  assert.equal(res.status,200)
  assert.equal((await res.json()).url,mockUrl)
  assert.deepEqual(record.map(r=>r.name),['quote_list','place_order'])
  assert.deepEqual(record[1].arguments,{...record[0].arguments,idempotency_key:query.key})
  assert.deepEqual(record[0].arguments,{country:'ES',lines:lines.map(({line_no,...l})=>({...l,ref:String(line_no)}))})
  for(const r of record){
    assert.equal(r.url,'https://mcp.welovewhatyoubuild.com/mcp')
    assert.deepEqual(Object.keys(r.params.headers).sort(),['Accept','Content-Type'])
    assert.equal(r.params.redirect,'error')
  }
})
test('new price, reduced quantities, substitutions or uncertain quotes stop before checkout',async()=>{
  for(const change of [p=>p.fixture=true,p=>p.country='NL',p=>p.can_be_ordered=false,
    p=>{p.to_pay_in_euro_cents.shipping++;p.to_pay_in_euro_cents.total_to_pay++},
    p=>{p.lines[0].qty_priced--;p.left_out.push({...p.lines[0],qty:1,reason:'more_than_we_can_supply'})},
    p=>Object.assign(p.lines[0],{served_part:'variant',served_because:'equivalent'})]){
    const p=price(),record=[]
    change(p)
    const result=await runFake(p,receipt(),record)
    assert.equal(result.status,409)
    assert.equal(record.length,1)
  }
})
test('no link or retry on a changed, expired, repeated or untrusted checkout response',async()=>{
  for(const url of ['http://welovewhatyoubuild.com','https://welovewhatyoubuild.com.example.org',
    'https://other.example@welovewhatyoubuild.com/test','javascript:void(0)',null])assert.equal(checkoutLink(url),undefined)
  for(const change of [p=>p.lines.pop(),p=>p.lines[0].line_no=2,p=>p.lines[0].qty++,p=>p.lines[0].colour++,
    p=>p.lines[0].asked_part='123',p=>p.lines[0].served_part='variant',p=>p.lines[0].served_colour=3,
    p=>p.lines_left_out.push(1),p=>p.to_pay_in_euro_cents.parts++,
    p=>p.seconds_left=0,p=>p.expires_at=new Date(0).toISOString(),p=>p.state='paid',p=>p.checkout_url=null,
    p=>p.checkout_url='https://example.org',p=>p.prefilled=true]){
    const result=receipt(),record=[]
    change(result)
    const res=await runFake(price(),result,record)
    assert.equal(res.status,502)
    assert.deepEqual(await res.json(),{error:'uncertain'})
    assert.equal(record.length,2)
  }
})
