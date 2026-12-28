import test from 'node:test'
import assert from 'node:assert/strict'
import { brickLink,brickLinkPage,wanted } from '../src/build/wanted.ts'
import { shopping,pickFiles } from '../src/build/shopping.ts'
import { parts } from '../src/catalog/parts.ts'
import { alderwick } from '../src/sets/alderwick.ts'
import { readInventory } from '../src/build/inventory.ts'
const model=alderwick()
test('the entire catalog has distinct export identities and a full-color two-way check for 2577',()=>{
  const keys=new Set()
  for(const p of parts.values()){
    const match=brickLink(p)
    assert.ok(match.code&&match.name&&Number.isInteger(match.color))
    keys.add(match.code+'/'+match.color)
  }
  assert.equal(keys.size,921)
  const corner=parts.get('6451128')
  assert.deepEqual(brickLink(corner),{code:'2577',color:86,name:'Light Bluish Gray',check:false})
  assert.match(brickLinkPage(corner),/\?P=2577&idColor=86/)
  assert.throws(()=>brickLink({...corner,ref:'missing'}),/6451128/)
  assert.throws(()=>brickLink({...corner,color:-5}),/6451128/)
})
test('BrickLink XML uses the needed quantity and marketplace color for each element',()=>{
  const need=shopping(model,{'6451128':111,'6642302':1})
  const list=wanted(need)
  assert.equal(list.distinct,183)
  assert.equal(list.review.length,5)
  assert.equal(list.xml.match(/<CONDITION>N<\/CONDITION>/g).length,183)
  assert.ok(!wanted(need,'either').xml.includes('<CONDITION>'))
  assert.match(list.xml,/<ITEMID>2577<\/ITEMID>\s+<COLOR>86<\/COLOR>\s+<MINQTY>25<\/MINQTY>/)
  assert.ok(!list.xml.includes('6451128'))
  assert.equal([...list.xml.matchAll(/<MINQTY>(\d+)<\/MINQTY>/g)].reduce((n,m)=>n+Number(m[1]),0),2388)
  const all=shopping(model)
  assert.equal(wanted(all).review.length,6)
  assert.equal(wanted(all).distinct,184)
  assert.ok(wanted(all).xml.includes('<ITEMID>973pb6227c01</ITEMID>'))
  assert.ok(!wanted(all).xml.includes(model.name))
})
test('large quantities survive CSV batching without repeated IDs in a file',()=>{
  const pieces=Array.from({length:2500},()=>({item:'300121'}))
  const order=shopping({pieces})
  const files=pickFiles(order).map(f=>readInventory(f))
  assert.deepEqual(files.map(f=>f['300121']),[999,999,502])
  assert.equal(order.rows[0].need,2500)
  assert.equal(wanted(order).distinct,1)
  assert.ok(wanted(order).xml.includes('<MINQTY>2500</MINQTY>'))
})
