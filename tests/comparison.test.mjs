import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { alderwick } from '../src/sets/alderwick.ts'
import { shopping } from '../src/build/shopping.ts'
import { rows } from '../src/build/inventory.ts'
import { requestLines,reviewWindow } from '../src/build/brick-quote.ts'
import { comparison,legoCharges } from '../src/build/comparison.ts'
import { listingLife } from '../src/build/lego-check.ts'

const model=(parts,owned={})=>shopping({pieces:parts.map((item,id)=>({item,id}))},owned)
const a='300121',b='302326'
const empty=()=>new Set()
function prices(market='es-es'){
  return {market,checked:Date.now(),prices:new Map([[a,500],[b,400]]),listings:new Map([[a,'available'],[b,'available']])}
}
function check(order,counts={},country='ES'){
  const skip=new Set()
  const matches=requestLines(order,skip).map(l=>({...l,priced:counts[l.id]??l.qty}))
  return {skip,quote:{country,matches,checked:Date.now(),cost:{parts:980,shipping:120,fee:10,duties:15,total:1125}}}
}

test('Alderwick price snapshot reconciles all exact IDs and both Spain options down to the cent',()=>{
  const order=shopping(alderwick())
  const data=[...rows(readFileSync('docs/sourcing/alderwick-spain-prices-2026-12-29.csv','utf8'))].slice(1)
  const lego={market:'es-es',checked:Date.now(),listings:new Map(),prices:new Map()}
  const quoted={}
  assert.equal(data.length,order.distinct)
  for(const [id,,,need,n,remaining,status,unit,total,rest] of data){
    assert.equal(order.rows.find(l=>l.part.id===id).need,+need)
    assert.equal(+need,+n + +remaining)
    const cents=Math.round(+unit*100)
    assert.equal(+need*cents,Math.round(+total*100))
    assert.equal(+remaining*cents,Math.round(+rest*100))
    quoted[id]=+n
    lego.prices.set(id,cents)
    lego.listings.set(id,status)
  }
  assert.equal(lego.prices.size,184)
  const service=check(order,quoted)
  service.quote.cost={parts:74347,shipping:2386,fee:0,duties:0,total:76733}
  const {only,split,difference}=comparison(order,'es-es',service,lego,empty)
  assert.deepEqual([only.full.count,only.full.subtotal,only.now.count,only.now.subtotal],[2500,56079,2497,55936])
  assert.deepEqual([split.full.serviceCount,split.full.legoCount,split.full.legoParts,split.full.legoFees],[2462,38,2956,595])
  assert.deepEqual([split.full.subtotal,split.now.count,split.now.subtotal,difference],[80284,2499,80253,24205])
  assert.deepEqual(split.gaps.map(g=>g.line.part.id),['6223923'])
})

test('partial quote counts only the balance after owned pieces, and delivery is recalculated at each threshold',()=>{
  const order=model([a,a,a,a,b,b],{[a]:1})
  const lego=prices()
  lego.listings.set(a,'soldOut')
  const service=check(order,{[a]:2,[b]:0})
  const {only,split,difference}=comparison(order,'es-es',service,lego,empty)
  assert.deepEqual([only.full.count,only.full.subtotal],[5,2300+595])
  assert.deepEqual([split.full.count,split.full.legoParts,split.full.subtotal],[5,1300,1125+1300+595])
  assert.deepEqual([split.now.count,split.now.subtotal],[4,1125+800+595+600])
  assert.equal(split.gaps[0].line.need,1)
  assert.equal(difference,125)
  const all=check(order)
  const result=comparison(order,'es-es',all,lego,empty)
  assert.equal(result.split.full.subtotal,1125)
  assert.equal(result.split.full.legoFees,0)
  assert.equal(result.difference,1125-2895)
})

test('unknown, unpriced, unmatched or reported IDs never produce a full estimate or fictitious saving',()=>{
  const order=model([a,b])
  const service=check(order,{[b]:0})
  for(const change of [l=>l.prices.delete(b),l=>l.prices.set(b,0),l=>l.prices.set(b,0.3),
    l=>l.listings.set(b,'unmatched'),l=>l.listings.set(b,'unknown'),l=>l.listings.delete(b),
    l=>l.checked-=listingLife,l=>l.market='de-de',l=>{l.listings.set(b,'soldOut');l.prices.delete(b)}]){
    const lego=prices()
    change(lego)
    const result=comparison(order,'es-es',service,lego,empty)
    assert.equal(result.only.full,undefined)
    assert.equal(result.split.full,undefined)
    assert.equal(result.difference,undefined)
  }
  const flagged=comparison(order,'es-es',service,prices(),(lines,balance)=>new Set(balance?[b]:[]))
  assert.equal(flagged.only.full.count,2)
  assert.equal(flagged.split.gaps[0].reason,'reported')
  assert.equal(flagged.difference,undefined)
})
test('unusable Brick Service quote leaves a valid LEGO-only result',()=>{
  const order=model([a,b])
  const stale=check(order),alternate=check(order,{[b]:0}),blocked=check(order)
  stale.quote.checked-=reviewWindow
  alternate.quote.matches.find(m=>m.id===b).alternative={part:'other',qty:1}
  blocked.quote.blocked='Invalid quote'
  for(const service of [stale,alternate,blocked,undefined,check(order,{[a]:0,[b]:0})]){
    const result=comparison(order,'es-es',service,prices(),empty)
    assert.equal(result.only.full.count,2)
    assert.equal(result.split,undefined)
    assert.equal(result.difference,undefined)
  }
})
test('Spain fees respect both thresholds and no basket combines currencies or assumes unknown delivery is free',()=>{
  assert.deepEqual(legoCharges('es-es',1199,true),{shipping:595,fee:600})
  assert.deepEqual(legoCharges('es-es',1200,true),{shipping:595,fee:0})
  assert.deepEqual(legoCharges('es-es',5499,true),{shipping:595,fee:0})
  assert.deepEqual(legoCharges('es-es',5500,true),{shipping:0,fee:0})
  assert.equal(legoCharges('es-es',5600,false),undefined)
  const order=model([a,b])
  for(const market of ['en-us','de-de']){
    const service=check(order,{[b]:0},market.slice(-2).toUpperCase())
    const {only,split,difference}=comparison(order,market,service,prices(market),empty)
    assert.equal(only.full.legoFees,undefined)
    assert.equal(split.full.subtotal,market==='de-de'?1525:undefined)
    assert.equal(difference,undefined)
  }
  const large=model(Array(1000).fill(a))
  assert.equal(comparison(large,'es-es',undefined,prices(),empty).only.full.legoFees,undefined)
})
