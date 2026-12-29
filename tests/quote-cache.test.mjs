import test from 'node:test'
import assert from 'node:assert/strict'
import { quoteCache } from '../src/build/quote-cache.ts'
import { exclusion,reviewWindow } from '../src/build/brick-quote.ts'
import { parts } from '../src/catalog/parts.ts'
import { shopping } from '../src/build/shopping.ts'
import { sourcePlan } from '../src/build/sourcing.ts'

const project='custom set'
const market='es-es'
const skip=new Set(['302326'])
const bill=(owned={})=>shopping({pieces:['300121','300121','302326','302326'].map((item,id)=>({item,id}))},owned)
const order=bill()
const quote=()=>({
  country:'ES',checked:Date.now(),
  cost:{parts:300,shipping:200,fee:100,duties:0,total:600},
  matches:[{id:'300121',qty:2,priced:1,reason:'more_than_we_can_supply'}]
})
function fixture(){
  const storage=new Map()
  const cache=quoteCache(storage)
  const save=(value=quote())=>cache.remember(project,market,order,skip,value)
  const restore=()=>cache.restore(project,market,order)
  return {storage,cache,save,restore}
}

test('reuse a partial quote with its exact exclusions only for the matching project, destination and balance',()=>{
  const {cache,save,restore}=fixture()
  const check=save()
  assert.deepEqual(restore(),{...check,restored:true})
  assert.equal(cache.restore('another',market,order),undefined)
  assert.equal(cache.restore(project,'fr-fr',order),undefined)
  for(const id of ['302326','300121']){
    assert.equal(cache.restore(project,market,bill({[id]:1})),undefined)
    assert.equal(cache.restore(project,market,bill({[id]:2})),undefined)
  }
  assert.equal(cache.restore(project,market,bill({'302326':1,'300121':1})),undefined)
  assert.ok(cache.restore(project,market,{...order,rows:order.rows.toReversed()}))
  assert.equal(sourcePlan(order,market,restore()).rest,3)
  cache.forget(project,market)
  assert.equal(restore(),undefined)
})
test('a quote outlives a swap between printed parts, which the store was never asked about',()=>{
  const {cache}=fixture()
  const set=(...prints)=>shopping({pieces:['300121','300121',...prints].map((item,id)=>({item,id}))})
  const pair=[...parts.values()].filter(p=>exclusion(p)).slice(0,2).map(p=>p.id)
  const before=set(pair[0]),after=set(pair[1],pair[1])
  cache.remember(project,market,before,new Set(),quote())
  const kept=cache.restore(project,market,after)
  assert.deepEqual([...kept.skip],[pair[1]])
  assert.equal(sourcePlan(after,market,kept).rest,3)
  assert.equal(cache.restore(project,market,shopping({pieces:['300121',pair[0]].map((item,id)=>({item,id}))})),undefined)
})
test('old results retain sourcing details, never a confirmed total',()=>{
  const {save,restore,storage}=fixture()
  save({...quote(),checked:Date.now()-reviewWindow-100})
  const check=restore()
  assert.ok(check)
  const plan=sourcePlan(order,market,check)
  assert.equal(plan.exact,1)
  assert.equal(plan.expired,true)
  assert.equal(plan.unconfirmed,true)
  assert.equal(plan.isPriced,false)
  const [key,raw]=storage.entries().next().value
  const entries=JSON.parse(raw)
  entries[0].quote.checked=Date.now()-24*60*60*1000
  storage.set(key,JSON.stringify(entries))
  assert.equal(restore(),undefined)
  assert.equal(storage.get(key),'[]')
})
test('malformed refreshes preserve the good quote, bad storage is ignored and unknown details are omitted',()=>{
  const {save,restore,storage}=fixture()
  const q=quote()
  const check=save({...q,consent:true,url:'private',token:'secret',matches:[{...q.matches[0],key:'secret'}]})
  const [key,raw]=storage.entries().next().value
  assert.doesNotMatch(raw,/private|secret|consent/)
  for(const invalid of [{country:'US'},{checked:Date.now()+120000},{cost:{...q.cost,total:1}},
    {matches:[{...q.matches[0],qty:3}]},{matches:[{...q.matches[0],priced:3}]},{cost:null}]){
    assert.throws(()=>save({...q,...invalid}))
    assert.deepEqual(restore().quote,check.quote)
  }
  for(const bad of ['{','[{}]',raw.replace('"country":"ES"','"country":"FR"'),raw.replace('"qty":2','"qty":3')]){
    storage.set(key,bad)
    assert.equal(restore(),undefined)
  }
})
test('a valid unpriceable result remains useful without a price and history stays bounded',()=>{
  const {save,restore,cache,storage}=fixture()
  save({...quote(),cost:undefined,blocked:'No delivery'})
  const plan=sourcePlan(order,market,restore())
  assert.equal(plan.isPriced,false)
  assert.equal(plan.rest,4)
  for(let i=0;i<8;i++)cache.remember('set'+i,market,order,skip,quote())
  assert.equal(restore(),undefined)
  assert.equal(JSON.parse(storage.values().next().value).length,6)
  assert.ok(cache.restore('set7',market,order))
})
