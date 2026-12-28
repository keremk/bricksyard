import test from 'node:test'
import assert from 'node:assert/strict'
import { assemblies,branches,carried,joints } from '../src/build/connectivity.ts'
import { Draft } from '../src/project/draft.ts'
import { blank } from '../src/project/format.ts'
import { sku,item } from '../src/catalog/parts.ts'
import { alderwick } from '../src/sets/alderwick.ts'
const brick=item(sku('3001',4))
const post=item(sku('3005',1))
const add=(d,part,x=0,z=0)=>assert.equal(d.add(d.make(part,x,z)),'')
test('an alternate path to the table removes the weak joint and leaves the roof supported',()=>{
  const d=new Draft(blank())
  add(d,post)
  add(d,brick)
  assert.deepEqual([...carried(d.model.pieces,[1])],[1,2])
  assert.equal(assemblies(d.model.pieces).length,1)
  assert.equal(branches(d.model.pieces,1).length,1)
  assert.equal(joints(d.model.pieces)[0].studs,1)
  assert.equal(d.add({...d.make(post,3,0),y:0}),'')
  assert.deepEqual([...carried(d.model.pieces,[1])],[1])
  assert.deepEqual(joints(d.model.pieces),[])
  add(d,post,8)
  const groups=assemblies(d.model.pieces)
  assert.equal(groups.length,2)
  assert.equal(groups[0].count,3)
  assert.equal(groups[1].count,1)
})
test('many single-stud connections in a column give one branch to inspect',()=>{
  const d=new Draft(blank())
  for(let n=0;n<12;n++)add(d,post)
  for(let n=0;n<12;n++)add(d,brick,5,0)
  assert.deepEqual(assemblies(d.model.pieces).map(g=>g.count),[12,12])
  const narrow=branches(d.model.pieces)
  assert.equal(narrow.length,1)
  assert.equal(narrow[0].count,11)
  assert.equal(narrow[0].above,2)
  assert.equal(narrow[0].below,1)
  assert.equal(narrow[0].overhang,0)
  assert.equal(joints(d.model.pieces).filter(q=>q.studs===8).length,11)
})
test('the 17 largest single-stud groups are individually selectable and editable',()=>{
  const d=new Draft(alderwick())
  const groups=branches(d.model.pieces)
  assert.equal(groups.length,17)
  assert.deepEqual(groups.slice(0,2).map(q=>q.count),[19,19])
  for(const g of groups){
    const ids=carried(d.model.pieces,[g.above])
    assert.equal(ids.size,g.count)
    assert.equal(d.group(d.model.pieces.filter(p=>ids.has(p.id)),'remove'),'')
    assert.equal(d.count,2500-g.count)
    d.undo()
    assert.equal(d.count,2500)
  }
})
