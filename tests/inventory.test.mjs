import test from 'node:test'
import assert from 'node:assert/strict'
import { readInventory,matchInventory } from '../src/build/inventory.ts'
import { checklist,pickFiles,shopping } from '../src/build/shopping.ts'
import { alderwick } from '../src/sets/alderwick.ts'

test('owned CSV handles spreadsheet delimiters, duplicate IDs, BOM and escaped text',()=>{
  assert.deepEqual(readInventory('\ufeffElement ID,Owned,Label\r\n300121,10,"1,2"\r\n\r\n300121,3,"a""b\nc"\r\n'),{'300121':13})
  assert.deepEqual(readInventory('quantity;element_id\r4;300121\r'),{'300121':4})
  assert.deepEqual(readInventory('ELEMENTID\tOWNED\tQuantity\n300121\t0\t10'),{'300121':0})
})
test('malformed CSV never silently imports a partial or wrong-color list',()=>{
  for(const s of ['Design ID,quantity\n3001,1','eleMentId,quantity,Quantity\n300121,4,0','elementId,quantity','',
    ...['1,-1','300121,1.3','300121,2,2','1e3,1','300121,\n','"1"b,1','300121,"1','__proto__,2','300121,=1+2'].map(r=>'elementId,quantity\n300121,5\n'+r)])
    assert.throws(()=>readInventory(s),undefined,s)
})
test('reconciliation is independent of preview mode, limits excess, and preserves unrelated entries',()=>{
  const model={pieces:[{item:'300121'},{item:'300121'},{item:'6000066'}]}
  const owned={'6000066':1,'300121':1,'6451128':3}
  const order=shopping(model,owned)
  const incoming={'300121':4,'3001':7}
  const add=matchInventory(order,owned,incoming,false)
  assert.deepEqual(add,{next:{'300121':2,'6000066':1,'6451128':3},matched:1,surplus:3,covered:3,ignored:1,balance:0})
  const replace=matchInventory(order,owned,incoming,true)
  assert.deepEqual(replace,{next:{'300121':2,'6451128':3},matched:1,surplus:2,covered:2,ignored:1,balance:shopping(model,replace.next).balance})
  assert.deepEqual(owned,{'6000066':1,'300121':1,'6451128':3})
})
test('the checklist round-trips exact owned quantities, and the remaining Pick a Brick CSV covers the full set',()=>{
  const model=alderwick()
  const owned={'6451128':107,'6000066':22}
  const order=shopping(model,owned)
  assert.deepEqual(matchInventory(order,{},readInventory(checklist(order)),true).next,owned)
  const result=matchInventory(order,owned,readInventory(pickFiles(order)[0]),false)
  assert.equal(result.covered,2500)
  assert.equal(result.ignored+result.surplus+result.balance,0)
  assert.deepEqual(pickFiles(shopping(model,result.next)),[])
})
