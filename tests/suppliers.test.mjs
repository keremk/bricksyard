import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { items,parts } from '../src/catalog/parts.ts'
import { brickLink } from '../src/build/wanted.ts'
import { readInventory,rows } from '../src/build/inventory.ts'
import { toSupplier } from '../connector/brick-quote.ts'
import { markets,pickABrick,shopping } from '../src/build/shopping.ts'
import { comparePrices,deliveryCurrency,isEU,optionsFor,priceInCents,shoppingFiles } from '../src/build/suppliers.ts'
import { requestLines,servicePlan,exclusion } from '../src/build/brick-quote.ts'
import { alderwick } from '../src/sets/alderwick.ts'
import { porto } from '../src/sets/porto.ts'

const model=alderwick(),full=shopping(model)
const plans=optionsFor(full,'de-de')
const orderOf=(codes,owned)=>shopping({pieces:codes.map((item,id)=>({item,id}))},owned)
const ids=new Map(Array.from(parts.values(),p=>{
  const {code,color}=brickLink(p)
  return [code+'/'+color,p.id]
}))

// Re-import the actual bytes from all three formats. Look up marketplace
// part AND color so a changed print or color can't pass a piece-count check.
function amounts(group){
  const {format,files}=shoppingFiles(group)
  const totals={}
  const add=(id,n)=>{
    assert.ok(parts.has(id)&&n>0)
    totals[id]=(totals[id]??0)+n
  }
  for(const file of files){
    if(group.shop==='wlwyb'){
      assert.equal(format,'CSV')
      const [header,...entries]=file.trimEnd().split('\r\n')
      assert.equal(header,'part,colour,qty')
      assert.ok(entries.length<=2000&&file.length<1_000_000)
      for(const entry of entries){
        const [code,color,qty]=entry.split(',')
        assert.match(entry,/^[\w.-]+,\d+,[1-9]\d*$/)
        add(ids.get(code+'/'+color),Number(qty))
      }
    }else if(format==='CSV'){
      const rows=readInventory(file)
      assert.ok(Object.keys(rows).length<=(group.shop==='owl'?300:200))
      for(const [id,n] of Object.entries(rows))add(id,n)
    }else{
      for(const [,code,color,n] of file.matchAll(/<ITEMID>([^<]+)<\/ITEMID>\s*<COLOR>(\d+)<\/COLOR>\s*<MINQTY>(\d+)<\/MINQTY>\s*<CONDITION>N<\/CONDITION>/g))
        add(ids.get(code+'/'+color),Number(n))
    }
  }
  assert.equal(Object.values(totals).reduce((a,b)=>a+b,0),group.pieces)
  return totals
}

function verify(order,market){
  const expected=Object.fromEntries(order.rows.filter(r=>r.need).map(r=>[r.part.id,r.need]))
  const options=optionsFor(order,market)
  assert.equal(options.length===0,!order.needed)
  for(const {groups,id} of options){
    const recovered={}
    for(const group of groups){
      assert.ok(group.pieces)
      for(const [element,n] of Object.entries(amounts(group))){
        assert.ok(!(element in recovered),'Appears in both lists for '+id)
        recovered[element]=n
      }
    }
    const wanted=id==='wlwyb'?Object.fromEntries(order.rows.filter(r=>r.need&&!exclusion(r.part)).map(r=>[r.part.id,r.need])):expected
    assert.deepEqual(recovered,wanted,id)
  }
}

test('every supplier request agrees with the catalog crosswalk, excluding all prints and variants marked for review',()=>{
  const [header,...catalog]=rows(readFileSync(new URL('../docs/sourcing/catalog.csv',import.meta.url),'utf8'))
  assert.equal(catalog.length,parts.size)
  const mapped=new Set()
  for(const record of catalog){
    const column=name=>record[header.indexOf(name)]
    const id=column('element_id'),part=parts.get(id)
    assert.ok(part,id)
    assert.equal(String(part.design),column('lego_design'),id)
    assert.equal(part.ref,column('rebrickable_part'),id)
    assert.equal(String(part.color),column('rebrickable_color'),id)
    const blocked=column('bricklink_check_variant')==='review'||/pr\d/.test(part.ref)||/pb\d/.test(column('bricklink_part'))
    if(blocked){
      assert.throws(()=>toSupplier({id,qty:2},0),id)
      continue
    }
    const line=toSupplier({id,qty:2},0)
    assert.deepEqual(line,{part:column('bricklink_part'),colour:Number(column('bricklink_color')),qty:2,ref:'1'},id)
    const key=line.part+'/'+line.colour
    assert.ok(!mapped.has(key),key)
    mapped.add(key)
  }
})

test('the Spain example files reconcile every element of Alderwick with no overlap',()=>{
  const file=name=>readFileSync(new URL('../output/alderwick/alderwick-castle-'+name+'.csv',import.meta.url),'utf8')
  const [header,...lines]=file('brick-service-2462').trimEnd().split(/\r?\n/)
  const remainder=readInventory(file('lego-remaining-38'))
  assert.equal(header,'part,colour,qty')
  assert.equal(lines.length,157)
  assert.equal(Object.keys(remainder).length,27)
  assert.equal(Object.values(remainder).reduce((a,b)=>a+b,0),38)
  assert.equal(remainder['6037507'],4)
  assert.equal(remainder['6554425'],3)
  const listed=readInventory(file('lego-listed-37'))
  assert.ok(!('6223923' in listed))
  assert.deepEqual({...listed,'6223923':1},remainder)
  const merged={...remainder}
  for(const entry of lines){
    const [code,color,qty]=entry.split(',')
    const id=ids.get(code+'/'+color)
    assert.ok(id&&!(id in merged),entry)
    assert.equal(exclusion(parts.get(id)),'')
    merged[id]=Number(qty)
  }
  assert.deepEqual(merged,Object.fromEntries(full.rows.map(r=>[r.part.id,r.need])))
})

test('Brick Service request files cannot include excluded prints or one-way variants',()=>{
  const bill=shopping(model,{'6451128':111,'6554425':1})
  const [whole]=optionsFor(bill,'es-es').find(o=>o.id==='wlwyb').groups
  const service=shoppingFiles(whole)
  assert.equal(service.files.length,1)
  assert.match(service.files[0],/^part,colour,qty\r\n2577,86,25\r\n/)
  assert.doesNotMatch(service.files[0],/elementId|6451128|<ITEM>/)
  assert.match(service.files[0],/\r\n3023,11,6\r\n/)
  assert.doesNotMatch(service.files[0],/pb[0-9]+/)
  assert.deepEqual(amounts(whole),Object.fromEntries(bill.rows.filter(l=>l.need&&!exclusion(l.part)).map(l=>[l.part.id,l.need])))
  verify(bill,'es-es')
})

test('quoted plus unassigned recovers the exact balance for every destination',()=>{
  for(const [bill,market] of [[full,'es-es'],[shopping(porto()),'hr'],[orderOf([...items.keys()]),'en-us']]){
    const skip=new Set([bill.rows[0].part.id])
    const asked=requestLines(bill,skip)
    for(const mode of ['some','all','none']){
      const matches=asked.map((m,i)=>({...m,priced:mode==='all'?m.qty:mode==='none'?0:Math.min(i%4,m.qty)}))
      const q={country:market.slice(-2).toUpperCase(),matches,cost:{total:56},checked:1}
      const {groups,unconfirmed,unresolved}=servicePlan(bill,market,q,skip)
      const combined=Object.fromEntries(unresolved.map(r=>[r.part.id,r.need]))
      for(const group of groups)for(const [id,n] of Object.entries(amounts(group)))combined[id]=(combined[id]??0)+n
      assert.deepEqual(combined,Object.fromEntries(bill.rows.filter(r=>r.need).map(r=>[r.part.id,r.need])))
      assert.ok(groups.every(g=>g.shop==='wlwyb'))
      assert.equal(unconfirmed,mode==='none')
      assert.equal(groups.length,mode==='none'?0:1)
      assert.throws(()=>servicePlan(bill,market,{...q,matches:matches.slice(1)},skip))
      assert.throws(()=>servicePlan(bill,market,{...q,country:'GB'},skip))
    }
  }
})

test('only two store paths are offered and request files preserve eligible quantities',()=>{
  verify(full,'en-us')
  verify(shopping(model,{'6451128':111,'6642302':1,'6554425':100}),'de-de')
  verify(orderOf(['guard','ranger','guard','drawbridge','300121'],{'6538809':1,'300121':1}),'hr')
  verify(orderOf([...items.keys()]),'en-ie')
  const eu=plans.find(p=>p.id==='wlwyb')
  assert.deepEqual(eu.groups.map(g=>[g.shop,g.pieces]),[['wlwyb',2470]])
  assert.equal(amounts(eu.groups[0])['6554425'],undefined)
  assert.deepEqual(plans.map(o=>o.id),['lego','wlwyb'])
  assert.ok(plans.every(o=>o.unconfirmed))
  assert.throws(()=>shoppingFiles({shop:'wlwyb',rows:full.rows}))
  assert.deepEqual(optionsFor(full,'hr').find(p=>p.id==='wlwyb').groups.map(g=>g.shop),['wlwyb'])
})

test('all EU destinations are selectable and links never invent a local seller',()=>{
  assert.equal(new Set(markets.filter(([m])=>isEU(m)).map(([m])=>m)).size,27)
  assert.equal(deliveryCurrency('de-de'),'EUR')
  assert.equal(deliveryCurrency('pl-pl'),'PLN')
  assert.equal(deliveryCurrency('en-us'),'USD')
  assert.match(pickABrick('en-fi'),/lego\.com\/en-fi\//)
  for(const country of ['bg','cy','mt','hr']){
    assert.ok(optionsFor(full,country).every(p=>p.groups.every(g=>g.shop!=='lego')))
    assert.equal(pickABrick(country),pickABrick(''))
  }
})
test('no empty shipments for a fully owned set, owned prints or a print-only order',()=>{
  verify(orderOf(['300121'],{'300121':1}),'fr-fr')
  const guard=orderOf(['guard'])
  const owned=Object.fromEntries(guard.rows.filter(r=>!r.part.ref.includes('pr')).map(r=>[r.part.id,1]))
  const prints=orderOf(['guard'],owned)
  verify(prints,'en-be')
  assert.ok(!optionsFor(prints,'en-be').some(p=>p.id==='wlwyb'))
  assert.ok(optionsFor(guard,'en-be').some(p=>p.id==='wlwyb'))
  const plain=orderOf(['guard','300121'],Object.fromEntries(guard.rows.map(r=>[r.part.id,r.need])))
  const service=optionsFor(plain,'en-be').find(p=>p.id==='wlwyb')
  assert.equal(service.groups.length,1)
  assert.ok(!optionsFor(plain,'en-be').some(p=>p.id==='split'))
})
test('230 elements need two LEGO files and large quantities stay intact',()=>{
  const bill=shopping(porto())
  assert.equal(bill.distinct,230)
  const files=id=>shoppingFiles(optionsFor(bill,'en-us').find(o=>o.id===id).groups[0]).files
  assert.equal(files('lego').length,2)
  assert.equal(optionsFor(bill,'en-us').some(o=>o.id==='owl'),false)
  verify(bill,'es-es')
  verify(orderOf(Array(10000).fill('300121')),'en-us')
})
test('only two or more confirmed delivered totals can produce a winner or savings',()=>{
  const quotes=new Map()
  function quote(id,amounts,complete=true){
    quotes.set(id,{amounts,complete})
    const synthetic=[['lego',1],['owl',1],['split',2],['wlwyb',2]].map(([id,n])=>({id,groups:Array(n)}))
    assert.equal(comparePrices(plans,quotes).totals.size,0)
    return comparePrices(synthetic,quotes)
  }
  assert.equal(quote('lego',['538.54']).best,undefined)
  assert.equal(quote('split',['182,99']).best,undefined)
  assert.equal(quote('split',['182.99','']).best,undefined)
  assert.equal(quote('owl',['100.00'],false).best,undefined)
  assert.equal(quote('wlwyb',['1','2'],false).best,undefined)
  assert.equal(quote('owl',['632.66']).best,53854)
  const historic=quote('split',['182.99','281.84'])
  assert.equal(historic.best,46483)
  assert.equal(historic.savings,7371)
  assert.equal(quote('owl',['400.00']).best,40000)
  assert.equal(quote('lego',['534'],false).savings,undefined)
  for(const invalid of ['','-1','1,000','4.999','0','Infinity','1e3','1.2.3'])assert.equal(priceInCents(invalid),undefined)
  assert.equal(priceInCents('42,2'),4220)
})
