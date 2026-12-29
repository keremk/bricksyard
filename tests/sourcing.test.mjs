import test from 'node:test'
import assert from 'node:assert/strict'
import { alternatives,sourcePlan } from '../src/build/sourcing.ts'
import { shopping } from '../src/build/shopping.ts'
import { readIssues,legoSearch } from '../src/build/lego-check.ts'
import { readInventory } from '../src/build/inventory.ts'
import { requestLines,servicePlan,exclusion } from '../src/build/brick-quote.ts'
import { toSupplier } from '../connector/brick-quote.ts'
import { item,parts,choices } from '../src/catalog/parts.ts'
import { blank } from '../src/project/format.ts'
import { Draft } from '../src/project/draft.ts'

const id='300121'
const pieces=(...ids)=>ids.map((item,i)=>({id:i+1,item,x:i*10,y:0,z:0,r:0,stage:0}))
const order=shopping({pieces:pieces(...Array(11).fill(id))},{[id]:1})
const quote=priced=>({skip:new Set(),quote:{country:'ES',matches:[{id,qty:10,priced}],
  checked:Date.now(),cost:{parts:300,shipping:1000,fee:1000,duties:0,total:2300}}})
test('no store receives unverified pieces, including partial, blocked and proposed substitutes',()=>{
  const plan=sourcePlan(order,'es-es',quote(6))
  assert.equal(plan.exact,6)
  assert.equal(plan.rest,4)
  assert.equal(plan.canCheckout,true)
  assert.deepEqual(plan.groups.map(g=>g.shop),['wlwyb'])
  assert.equal(plan.rows[0].reason,'Partial quote')
  const noQuote=sourcePlan(order,'hr')
  assert.deepEqual(noQuote.groups,[])
  assert.equal(noQuote.rest,10)
  const blocked=quote(10)
  blocked.quote.blocked='No delivery'
  const unavailable=sourcePlan(order,'es-es',blocked)
  assert.equal(unavailable.canCheckout,false)
  assert.equal(unavailable.rest,10)
  assert.deepEqual(unavailable.groups,[])
  const alt=quote(0)
  alt.quote.matches[0].alternative={part:'999',qty:10,why:'old_mould',name:'test'}
  assert.equal(sourcePlan(order,'es-es',alt).canCheckout,false)
  const subset=shopping({pieces:pieces(id,'302326')})
  const check={skip:new Set([id]),quote:{...quote(1).quote,matches:[{id:'302326',qty:1,priced:1}]}}
  const p=sourcePlan(subset,'es-es',check)
  assert.equal(p.groups[0].rows[0].part.id,'302326')
  assert.equal(p.groups.length,1)
  assert.equal(p.rest,1)
})
test('unverified mappings and printed variants cannot enter a quote or checkout, including a forged reply',()=>{
  const order=shopping({pieces:pieces('guard','visitor','smith')})
  const asked=requestLines(order,new Set())
  for(const row of order.rows)assert.equal(asked.some(q=>q.id===row.part.id),!exclusion(row.part))
  assert.ok(asked.some(q=>q.id==='6037507'))
  for(const id of ['6554425','4222693','4529672']){
    assert.ok(!asked.some(q=>q.id===id))
    assert.throws(()=>toSupplier({id,qty:1},0))
    assert.throws(()=>servicePlan(order,'es-es',{country:'ES',matches:[...asked,{id,qty:1}].map(m=>({...m,priced:m.qty}))},new Set()))
  }
})
test('regional lookups are exact, and LEGO errors never turn a request into availability or ownership',()=>{
  const lines=shopping({pieces:pieces('guard','guard','guard')}).rows
  const report='Element ID,Quantity,Error\n6037507,1,"Not enough, try later"'
  assert.deepEqual(readIssues(report,lines),[{id:'6037507',quantity:1,error:'Not enough, try later'}])
  assert.equal(readIssues('ID del elemento;Cantidad;Error\n6554425;3;Sin existencias',lines)[0].id,'6554425')
  assert.throws(()=>readInventory(report))
  for(const bad of ['elementId,quantity\n6037507,3',report+'\\n6037507,1,Again',report.replace(',1,',',4,'),report.replace('6037507','99999')])
    assert.throws(()=>readIssues(bad,lines))
  assert.equal(legoSearch('hr',['6037507']),undefined)
  assert.equal(legoSearch('es-es',['6037507','6554425']),'https://www.lego.com/es-es/pick-and-build/pick-a-brick?includeOutOfStock=true&query=6037507+6554425')
})
test('removing headwear preserves the rest, removing an essential component names whole figures, and support checks still apply',()=>{
  const draft=new Draft({...blank(),pieces:pieces('guard','ranger')})
  const before=shopping(draft.model)
  const remove=draft.removal('6037507')
  assert.equal(remove.apply(),'')
  assert.equal(shopping(draft.model).count,before.count-2)
  assert.equal(draft.model.pieces.length,2)
  for(const p of draft.model.pieces)assert.equal(item(p.item).components.length,3)
  assert.ok(remove.apply())
  draft.undo()
  assert.deepEqual(shopping(draft.model),before)
  assert.equal(draft.removal('6554425').label,'Remove 1 figure')
  const base=pieces('300121','300123')
  base[1].x=0
  base[1].y=3
  const tower=new Draft({...blank(),pieces:base})
  assert.match(tower.removal('300121').apply(),/supports/)
  assert.equal(tower.undoable,false)
})
test('comparing alternatives always starts from the original, without edits or undo history',()=>{
  const project={...blank(),pieces:pieces(id,id,'guard','ranger')}
  const before=structuredClone(project)
  let edits=0
  const draft=new Draft(project,()=>edits++)
  const [red,blue]=alternatives(parts.get(id))
  const first=draft.previewElement(id,red.id)
  const next=draft.previewElement(id,blue.id)
  assert.deepEqual([...first.changed],[1,2])
  assert.deepEqual(first.pieces.map(p=>p.item),[red.id,red.id,'guard','ranger'])
  assert.deepEqual(next.pieces.map(p=>p.item),[blue.id,blue.id,'guard','ranger'])
  assert.equal(next.pieces[2],project.pieces[2])
  assert.equal(typeof draft.previewElement(id,'302326'),'string')
  const helmet=item('guard').components[3]
  const alternative=alternatives(helmet)[0].id
  const figure=draft.previewElement(helmet.id,alternative)
  assert.deepEqual([...figure.changed],[3,4])
  assert.deepEqual(draft.model,before)
  assert.equal(draft.undoable,false)
  assert.equal(edits,0)
  assert.equal(draft.replaceElement(helmet.id,alternative),'')
  assert.deepEqual(draft.model.pieces,figure.pieces)
  assert.equal(edits,1)
  draft.undo()
  assert.deepEqual(draft.model.pieces,before.pieces)
})
test('model edits use only compatible shapes or figure slots, update every occurrence and can be undone',()=>{
  const draft=new Draft({...blank(),pieces:pieces(id,id,'guard','ranger')})
  const before=shopping(draft.model)
  const helmet=item('guard').components[3]
  const swap=alternatives(helmet)[0]
  assert.ok(choices[3].includes(swap))
  assert.ok(draft.replaceElement(helmet.id,choices[2][0].id))
  assert.equal(draft.replaceElement(helmet.id,swap.id),'')
  assert.equal(shopping(draft.model).rows.find(l=>l.part===swap).need,2)
  assert.equal(shopping(draft.model).needed,before.needed)
  assert.ok(draft.replaceElement(id,'302326'))
  assert.equal(draft.replaceElement(id,alternatives(parts.get(id))[0].id),'')
  draft.undo()
  draft.undo()
  assert.deepEqual(shopping(draft.model),before)
  const bridge=new Draft({...blank(),pieces:pieces('drawbridge')})
  const part=item('drawbridge').components.find(c=>alternatives(c).length)
  assert.ok(bridge.replaceElement(part.id,alternatives(part)[0].id))
  assert.equal(bridge.undoable,false)
})
