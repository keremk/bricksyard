import test from 'node:test'
import assert from 'node:assert/strict'
import { legoListings,matchListings } from '../connector/lego-listings.ts'
import { listingClient } from '../src/interface/lego-client.ts'
import { listingLife,legoBatch } from '../src/build/lego-check.ts'
import { parts } from '../src/catalog/parts.ts'

const ids=['6037507','6554425','6554504','6194410','6194414','9339','6223923']
const item=(id,availability='AVAILABLE',siblings=[])=>({
  id,designId:String(parts.get(id).design),availability,price:{currencyCode:'EUR'},siblings
})
const reply=(results,total=results.length)=>({data:{searchElements:{results,count:results.length,total}}})
const fixture=()=>reply([
  item('6223923','OUT_OF_STOCK'),item('6554504'),item('6037507'),
  item('6194410','OUT_OF_STOCK',[{id:'6194414',availability:'AVAILABLE'}]),
  item('4529672','AVAILABLE',[{id:'9339',availability:'OUT_OF_STOCK'}])
])
const expected=['available','unmatched','available','soldOut','available','soldOut','soldOut']
const post=(payload={market:'es-es',ids})=>{
  const body=JSON.stringify(payload)
  return new Request('https://bricksyard.app/connect/lego-listings',{method:'POST',
    headers:{'Content-Type':'application/json','Content-Length':String(body.length),Cookie:'private',Authorization:'private'},body})
}
test('regional lookup sends only the public storefront query and known element IDs, without credentials or quantities',async()=>{
  let calls=0
  const send=async(url,params)=>{
    calls++
    assert.equal(url,'https://www.lego.com/api/graphql/PickABrickQuery')
    assert.equal(params.redirect,'error')
    const headers=new Headers(params.headers)
    assert.equal(headers.get('x-locale'),'es-ES')
    assert.equal(headers.has('cookie'),false)
    assert.equal(headers.has('authorization'),false)
    const input=JSON.parse(params.body)
    assert.equal(input.operationName,'PickABrickQuery')
    assert.doesNotMatch(input.query,/mutation|cart|order|user|login/i)
    assert.equal(input.variables.input.query,ids.join(' '))
    assert.equal(input.variables.input.fetchSiblings,true)
    assert.deepEqual(input.variables.input.availability,['AVAILABLE','OUT_OF_STOCK'])
    return Response.json(fixture())
  }
  const res=await legoListings(post(),async()=>true,send)
  assert.equal(res.status,200)
  const {market,listings}=await res.json()
  assert.equal(market,'es-es')
  assert.deepEqual(listings,ids.map((id,i)=>({id,status:expected[i]})))
  assert.equal(calls,1)
  for(const payload of [{market:'hr'},{market:'es-ES'},{ids:[ids[0],ids[0]]},{ids:[]},{ids:['88888888']},
    {ids:[...parts.keys()].slice(0,51)},{query:'untrusted'},{qty:25},{url:'other'}]){
    assert.equal((await legoListings(post({market:'es-es',ids,...payload}),async()=>true,send)).status,400)
  }
  assert.equal((await legoListings(post(),async()=>false,send)).status,429)
  assert.equal(calls,1)
})
test('same design is insufficient, grouped colors need their own availability, incomplete results never prove absence',()=>{
  const results=[item('6554504'),item('6194410','AVAILABLE',[{id:'6194414'}]),
    item('6037507'),item('6037507','OUT_OF_STOCK'),{...item('9339'),designId:'wrong'}]
  assert.deepEqual(matchListings('es-es',ids,reply(results,6)).map(r=>r.status),
    ['unknown','unknown','available','available','unknown','unknown','unknown'])
  assert.deepEqual(matchListings('es-es',['6554425'],reply([item('6554504')])),[{id:'6554425',status:'unmatched'}])
  assert.throws(()=>matchListings('en-us',ids,fixture()))
  assert.throws(()=>matchListings('es-es',ids,{...fixture(),errors:[{message:'no data'}]}))
  assert.throws(()=>matchListings('es-es',ids,{data:{}}))
})
test('unavailable storefront, errors and rate limits fail without a fictional empty catalog',async()=>{
  for(const [status,send] of [[502,async()=>Response.json({errors:['failed']})],[502,async()=>{throw Error('offline')}],
    [502,async()=>new Response('blocked',{status:403})],[429,async()=>new Response('',{status:429})]]){
    assert.equal((await legoListings(post(),async()=>true,send)).status,status)
  }
})
test('shared regional cache deduplicates previews and batches, including four-digit IDs, and expires',async()=>{
  const storage=new Map(),calls=[]
  const send=async(_url,params)=>{
    const {market,ids}=JSON.parse(params.body)
    assert.equal(params.credentials,'omit')
    calls.push({market,ids})
    return Response.json({market,checked:Date.now(),listings:ids.map(id=>({id,status:market==='es-es'?'available':'soldOut'}))})
  }
  const check=listingClient(storage,send)
  const all=[...new Set([...ids,...parts.keys()])].slice(0,125)
  const [whole,preview]=await Promise.all([check('es-es',all),check('es-es',['9339'])])
  assert.equal(whole.listings.size,125)
  assert.equal(preview.listings.get('9339'),'available')
  assert.deepEqual(calls.map(c=>c.ids.length),[legoBatch,legoBatch,25])
  assert.deepEqual(calls.flatMap(c=>c.ids),all)
  const again=listingClient(storage,send)
  assert.equal((await again('es-es',ids)).listings.get('6554425'),'available')
  assert.equal(calls.length,3)
  assert.equal((await again('de-de',ids)).listings.get('6554425'),'soldOut')
  assert.equal(calls.length,4)
  const [key,data]=storage.entries().next().value
  storage.set(key,JSON.stringify(JSON.parse(data).map(([k,h])=>[k,{...h,checked:h.checked-listingLife-50}])))
  const expired=listingClient(storage,send)
  await expired('es-es',ids)
  assert.equal(calls.length,5)
})
test('bad responses stay unknown, valid batches survive, and a rate limit pauses subsequent requests',async()=>{
  let calls=0
  const check=listingClient(new Map(),async(_url,{body})=>{
    const {ids,market}=JSON.parse(body)
    const listings=ids.map(id=>({id,status:'available'}))
    calls++
    if(calls===2)return Response.json({market:'en-us',checked:Date.now(),listings})
    if(calls===3)return Response.json({seconds:60},{status:429})
    return Response.json({market,checked:Date.now(),listings})
  })
  const all=[...parts.keys()].slice(0,165)
  const {listings,retryAt}=await check('es-es',all)
  assert.ok(retryAt>Date.now())
  assert.equal(listings.get(all[0]),'available')
  for(const id of all.slice(50))assert.equal(listings.get(id),'unknown')
  await check('es-es',all)
  assert.equal(calls,3)
})

test('grouped color prices belong only to their own element, including out-of-stock variants',()=>{
  const price=centAmount=>({currencyCode:'EUR',centAmount})
  const group=cents=>({...item('4529672','AVAILABLE',[{id:'9339',availability:'OUT_OF_STOCK',price:price(cents)}]),price:price(52)})
  const result=groups=>matchListings('es-es',['4529672','9339'],reply(groups))
  assert.deepEqual(result([group(77)]),[
    {id:'4529672',status:'available',cents:52},{id:'9339',status:'soldOut',cents:77}
  ])
  for(const cents of [0,null,undefined,52.5,-1,Number.MAX_SAFE_INTEGER+1])
    assert.deepEqual(result([group(cents)])[1],{id:'9339',status:'soldOut'})
  assert.deepEqual(result([group(77),group(78),group(77)])[1],{id:'9339',status:'soldOut'})
  const wrong=group(77)
  wrong.siblings[0].price.currencyCode='USD'
  assert.throws(()=>result([wrong]),/currency/)
})
test('comparison retries just missing unit prices, and rejects prices for the wrong currency',async()=>{
  const cache=new Map(),calls=[]
  const send=async(_url,{body})=>{
    const {market,ids}=JSON.parse(body)
    calls.push(ids)
    const listings=ids.map(id=>({id,status:'available',cents:calls.length===1&&id==='9339'?undefined:77}))
    return Response.json({market,currency:'EUR',listings,checked:Date.now()})
  }
  const check=listingClient(cache,send)
  const ids=['9339','4529672']
  assert.equal((await check('es-es',ids)).prices.size,1)
  const again=listingClient(cache,send)
  assert.equal((await again('es-es',ids,undefined,true)).prices.size,2)
  assert.equal((await again('es-es',ids,undefined,true)).prices.get('9339'),77)
  assert.deepEqual(calls,[ids,['9339']])
  const us=await again('en-us',ids,undefined,true)
  assert.equal(us.prices.size,0)
  assert.equal(us.listings.get('9339'),'unknown')
})
