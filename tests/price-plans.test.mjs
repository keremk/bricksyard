import test from 'node:test'
import assert from 'node:assert/strict'
import { baskets,pricePlans,lowestDelivered,serviceOnly } from '../src/build/price-plans.ts'
import { shopping } from '../src/build/shopping.ts'
import { requestLines,reviewWindow } from '../src/build/brick-quote.ts'
import { sourcePlan } from '../src/build/sourcing.ts'

const a='300121',b='302326',c='300301'
const model=(parts,owned={})=>shopping({pieces:parts.map((item,id)=>({item,id}))},owned)
const empty=()=>new Set()
function prices(amounts,sold=[],market='es-es'){
  return {market,checked:Date.now(),prices:new Map(Object.entries(amounts)),
    listings:new Map(Object.keys(amounts).map(id=>[id,sold.includes(id)?'soldOut':'available']))}
}
function check(order,amounts,shipping=0,fee=0,limits={},country='ES'){
  const skip=new Set()
  const matches=requestLines(order,skip).map(l=>{
    const priced=amounts[l.id]?(limits[l.id]??l.qty):0
    return {...l,priced,cents:amounts[l.id]*priced||undefined}
  })
  const parts=matches.reduce((n,m)=>n+(m.cents??0),0)
  return {skip,quote:{country,matches,checked:Date.now(),cost:{parts,shipping,fee,duties:0,total:parts+shipping+fee}}}
}
function verify(order,choice){
  const balance=new Map(order.rows.map(l=>[l.part.id,l.need]))
  const take=(id,n)=>balance.set(id,balance.get(id)-n)
  for(const l of choice.price.listedLines)take(l.part.id,l.need)
  for(const g of choice.price.gaps)take(g.line.part.id,g.line.need)
  for(const m of choice.check?.quote.matches??[])take(m.id,m.priced)
  assert.ok([...balance.values()].every(n=>n===0))
  assert.equal(choice.price.now.count+choice.price.gaps.reduce((s,g)=>s+g.line.need,0),order.needed)
}

test('LEGO-first buys just the shortage, Best price obtains a fresh split and uses its revised prices and delivery',async()=>{
  const order=model([a,a,b,c,c],{[a]:1})
  const lego=prices({[a]:6000,[b]:280,[c]:400},[c])
  const base=check(order,{[a]:8000,[b]:120,[c]:100},3000)
  const calls=[]
  const result=await pricePlans(order,'es-es',base,lego,empty,async basket=>{
    calls.push(basket.rows.map(l=>[l.part.id,l.need]))
    return {check:check(basket,{[b]:130,[c]:115},400,basket.distinct===1?1000:0)}
  })
  assert.deepEqual(calls,[[[c,2]],[[c,2],[b,1]]])
  assert.equal(result.full.price.now.count,2)
  assert.equal(result.lego.price.now.subtotal,6280+230+400+1000)
  assert.equal(result.best.price.now.subtotal,6000+130+230+400)
  assert.equal(result.best.price.now.serviceCount,3)
  assert.equal(result.best.price.now.legoCount,1)
  for(const choice of Object.values(result))verify(order,choice)
})

test('higher delivery and small-order fees can erase savings and leave LEGO alone cheapest',async()=>{
  const order=model([a,b])
  const lego=prices({[a]:6000,[b]:200})
  const units={[a]:8100,[b]:50}
  const calls=[]
  const result=await pricePlans(order,'es-es',check(order,units,500),lego,empty,async basket=>{
    calls.push(basket.needed)
    return {check:check(basket,units,200,1000)}
  })
  assert.equal(calls[0],1)
  assert.equal(result.best.price.now.subtotal,6200)
  assert.equal(result.best.price.now.serviceCount,0)
  assert.equal(result.best.check,undefined)
})

test('a different split can qualify for free LEGO delivery and beat cheaper individual lines',async()=>{
  const order=model([a,b,c])
  const units={[a]:11000,[b]:80,[c]:1000}
  const lego=prices({[a]:5400,[b]:100,[c]:2500})
  const calls=[]
  const result=await pricePlans(order,'es-es',check(order,units,100),lego,empty,async basket=>{
    calls.push(basket.rows.map(l=>l.part.id).sort())
    return {check:check(basket,units,100)}
  })
  assert.deepEqual(calls,[[b,c].sort(),[c]])
  assert.equal(result.best.price.now.legoFees,0)
  assert.equal(result.best.price.now.subtotal,5500+1000+100)
  verify(order,result.best)
})

test('partial service quantities are repriced for exactly those units, including owned deductions',async()=>{
  const order=model([a,a,a,a,b],{[a]:1})
  const lego=prices({[a]:900,[b]:6000})
  const units={[a]:200,[b]:12000}
  const base=check(order,units,300,0,{[a]:2})
  const result=await pricePlans(order,'es-es',base,lego,empty,async basket=>{
    assert.deepEqual(basket.rows.map(l=>[l.part.id,l.need]),[[a,2]])
    return {check:check(basket,units,100)}
  })
  assert.equal(result.best.price.now.subtotal,7400)
  const plan=sourcePlan(order,'es-es',result.best.check)
  assert.deepEqual([plan.exact,plan.rest,plan.groups[0].rows[0].need],[2,2,2])
  assert.equal(plan.rows.find(r=>r.line.part.id===a).rest,1)
  verify(order,result.best)
})

test('coverage wins before price, and equal-size lists with different gaps cannot be compared',async()=>{
  const order=model([a,b])
  const lego=prices({[a]:6000,[b]:100},[b])
  const units={[a]:8900,[b]:50}
  const result=await pricePlans(order,'es-es',check(order,units),lego,empty,async basket=>({check:check(basket,units,900)}))
  assert.equal(result.best.price.now.count,2)
  assert.equal(result.best.price.now.subtotal,6950)
  const other={price:{...result.full.price,gaps:[{line:order.rows.find(l=>l.part.id===a)}]}}
  assert.match(lowestDelivered([result.full,other]).error,/different pieces/)
})

test('an unsuccessful fresh quote cannot turn projected savings into a price claim',async()=>{
  const order=model([a,b])
  const lego=prices({[a]:6000,[b]:1000})
  const base=check(order,{[a]:8100,[b]:300})
  for(const error of ['Rate limited','Network failed']){
    const result=await pricePlans(order,'es-es',base,lego,empty,async()=>({error}))
    assert.equal(result.best.error,error)
    assert.equal(result.full.price.now.subtotal,7000)
    assert.equal(result.split.price.now.subtotal,8400)
  }
  const offer=await pricePlans(order,'es-es',base,lego,empty,async basket=>{
    const checked=check(basket,{[b]:400})
    checked.quote.matches[0].alternative={part:'wrong',qty:1}
    checked.quote.matches[0].priced=0
    return {check:checked}
  })
  assert.match(offer.best.error,/exact split/)
})

test('unknowns, stale evidence, currency mismatch or missing delivery rates suppress Best price',async()=>{
  const order=model([a,b]),units={[a]:6000,[b]:1000}
  for(const market of ['en-us','de-de']){
    const base=check(order,units,0,0,{},market.slice(-2).toUpperCase())
    const offers=await pricePlans(order,market,base,prices(units,[],market),empty,async()=>assert.fail())
    assert.match(offers.best.error,/currenc|delivery/)
  }
  const base=check(order,units)
  base.quote.checked-=reviewWindow
  assert.ok((await pricePlans(order,'es-es',base,prices(units),empty,async()=>assert.fail())).best.error)
  base.quote.checked=Date.now()
  base.quote.matches[0].cents=0
  assert.match((await pricePlans(order,'es-es',base,prices(units),empty,async()=>assert.fail())).best.error,/line prices/)
})

test('Brick Service fee relief requires an actual quote at the changed quantities',async()=>{
  const order=model([a,b,c])
  const lego=prices({[a]:6100,[b]:2500,[c]:4000})
  const units={[a]:12000,[b]:2600,[c]:500}
  const calls=[]
  const result=await pricePlans(order,'es-es',check(order,units,999),lego,empty,async basket=>{
    calls.push(basket.rows.map(r=>r.part.id))
    return {check:check(basket,units,300,basket.distinct===1?1000:0)}
  })
  assert.deepEqual(calls,[[c],[c,b]])
  assert.equal(result.best.price.now.subtotal,6100+3100+300)
  assert.equal(result.best.price.now.service.fee,0)
  verify(order,result.best)
})

test('a provider returning no prices for the LEGO shortage leaves the exact gap visible',async()=>{
  const order=model([a,b])
  const lego=prices({[a]:6400,[b]:500},[b])
  const result=await pricePlans(order,'es-es',check(order,{[a]:7900}),lego,empty,async basket=>{
    const checked=check(basket,{})
    delete checked.quote.cost
    checked.quote.blocked='No prices'
    checked.quote.matches[0].reason='no_quote'
    return {check:checked}
  })
  assert.equal(result.lego.price.now.legoCount,1)
  assert.equal(result.lego.price.now.serviceCount,0)
  assert.equal(result.lego.price.gaps[0].line.part.id,b)
  assert.equal(result.best.price.now.subtotal,6400)
  for(const choice of Object.values(result))verify(order,choice)
})

test('an updated basket price can displace an initially cheaper full-service estimate',async()=>{
  const order=model([a,b])
  const lego=prices({[a]:6100,[b]:900})
  const base=check(order,{[a]:5400,[b]:900},100)
  const result=await pricePlans(order,'es-es',base,lego,empty,async basket=>{
    return {check:check(basket,{[a]:5500,[b]:1000},1100)}
  })
  assert.equal(result.best.price.now.subtotal,7000)
  assert.equal(result.best.price.now.serviceCount,0)
})

test('the builder sees one offer per way to buy, the verified lowest first and nothing marked best without proof',async()=>{
  const order=model([a,a,b,c,c],{[a]:1})
  const lego=prices({[a]:6000,[b]:280,[c]:400},[c])
  const units={[a]:8000,[b]:120,[c]:100}
  const base=check(order,units,3000)
  const service=serviceOnly(order,'es-es',base)
  assert.equal(service.price.now.subtotal,base.quote.cost.total)
  const show=(offers,alone=service)=>baskets(offers,alone).map(o=>[o.key,o.best])
  const quote=async basket=>({check:check(basket,units,400)})
  const offers=await pricePlans(order,'es-es',base,lego,empty,quote)
  assert.deepEqual(show(offers),[['both',true],['service',false],['lego',false]])
  assert.equal(baskets(offers,service)[0].choice,offers.best)
  // Without a verified winner the fullest offer comes first, with no claim.
  const failed=await pricePlans(order,'es-es',base,lego,empty,async()=>({error:'Rate limited'}))
  assert.ok(baskets(failed,service).every(o=>!o.best))
  assert.equal(baskets(failed,service)[0].choice.price.now.count,order.needed)
  // LEGO alone wins: it is marked, and no split is invented next to it.
  const dear=check(order,{[a]:9000,[b]:900,[c]:900},3000)
  const all=prices({[a]:6000,[b]:280,[c]:400})
  const alone=await pricePlans(order,'es-es',dear,all,empty,async()=>assert.fail())
  assert.deepEqual(show(alone,serviceOnly(order,'es-es',dear)),[['lego',true],['service',false]])
  assert.equal(serviceOnly(order,'es-es'),undefined)
})
