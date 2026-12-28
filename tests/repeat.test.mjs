import test from 'node:test'
import assert from 'node:assert/strict'
import { Draft } from '../src/project/draft.ts'
import { parse } from '../src/project/transfer.ts'
import { blank } from '../src/project/format.ts'
import { item,sku } from '../src/catalog/parts.ts'
import { shopping } from '../src/build/shopping.ts'
import { repeat,initialPattern } from '../src/build/repeat.ts'
import { review,boxOf } from '../src/build/board.ts'

function first(id='300121',r=0){
  const draft=new Draft(blank())
  assert.equal(draft.add(draft.make(item(id),0,0,r)),'')
  return draft
}

test('repeating staggered rows produces a bonded wall with real, same-color end bricks in all directions',()=>{
  for(const r of [0,1,2,3])for(const reverse of [true,false]){
    const d=first('300121',r)
    const result=repeat(d,d.model.pieces,{across:r%2?1:6,deep:r%2?6:1,high:5,stagger:true,gap:0,left:reverse,back:reverse})
    assert.equal(result.error,'')
    assert.equal(result.count,31)
    assert.equal(result.cents,619)
    assert.equal(result.groups,1)
    assert.equal(d.count,1)
    assert.equal(d.group(result.additions,'insert'),'')
    const model=parse(d.model)
    const box=boxOf(model.pieces)
    assert.deepEqual([box.w,box.d,box.h],r%2?[2,24,15]:[24,2,15])
    assert.equal(review(model).groups,1)
    const order=shopping(model)
    assert.deepEqual(order.rows.map(l=>[l.part.id,l.count]),[['300121',28],['300321',4]])
    assert.equal(order.total,640)
    d.undo()
    assert.equal(d.count,1)
    d.redo()
    assert.equal(d.count,32)
  }
})
test('repeat validates caps and area before expanding and checks every hidden obstruction',()=>{
  const d=first()
  const check=(diff)=>repeat(d,[d.model.pieces[0]],{...initialPattern,...diff})
  assert.match(check({high:1.5}).error,/whole/)
  assert.match(check({across:512,deep:512,high:512}).error,/10,000/)
  assert.match(check({high:180}).error,/height/)
  d.settings('Small wall',12,true)
  assert.match(check({across:4,high:3,stagger:true}).error,/limit/)
  d.add(d.make(item('300121'),4,0))
  assert.match(check({}).error,/Overlaps/)
  assert.equal(check({left:true}).error,'')
  const t=first(sku('2431',71))
  assert.match(repeat(t,t.model.pieces,{...initialPattern,high:2}).error,/stud/)
  assert.match(repeat(t,t.model.pieces,{...initialPattern,high:2,stagger:true}).error,/matching/)
})
test('a repeated group keeps component counts, orientations, and individual lamp settings',()=>{
  const d=first()
  const q=d.make(item('lattice:70'),1,0)
  d.add({...q,lit:false})
  const result=repeat(d,d.model.pieces,{...initialPattern,across:3,deep:2,gap:1,back:true})
  assert.equal(result.error,'')
  assert.equal(result.count,15)
  assert.equal(result.groups,6)
  assert.equal(result.additions.filter(p=>p.lit===false).length,5)
  assert.equal(d.group(result.additions,'insert'),'')
  assert.equal(d.count,18)
  assert.equal(review(d.model).groups,6)
})
