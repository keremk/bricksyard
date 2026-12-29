import test from 'node:test'
import assert from 'node:assert/strict'
import { colorGroups,targetColors,replaceColor } from '../src/build/palette.ts'
import { item,sku } from '../src/catalog/parts.ts'
import { shopping } from '../src/build/shopping.ts'
import { alderwick } from '../src/sets/alderwick.ts'
import { blank } from '../src/project/format.ts'
import { parse } from '../src/project/transfer.ts'
import { Draft } from '../src/project/draft.ts'
import { review } from '../src/build/board.ts'
import { Built } from '../src/build/bags.ts'

test('color changes skip unavailable molds, preserve the order count and undo in one edit',()=>{
  const model=alderwick(),d=new Draft(model)
  const built=new Built(model,null)
  built.mark(model,true)
  const first=colorGroups(model.pieces)[0]
  assert.deepEqual([first.color,first.count],[71,774])
  assert.deepEqual(targetColors(first.entries)[0],[72,494])
  const config={from:71,to:72}
  const preview=replaceColor(model.pieces,config)
  assert.equal(preview.unavailable.get(item('6451128')),136)
  assert.equal(preview.skipped,280)
  assert.equal(preview.changed,494)
  assert.equal(d.model,model)
  assert.equal(d.repaint(config),'')
  assert.deepEqual(d.model.pieces,preview.pieces)
  assert.equal(d.count,2500)
  assert.equal(review(d.model).groups,1)
  assert.equal(shopping(d.model).rows.find(l=>l.part.id==='6451128').count,136)
  assert.deepEqual(parse(d.model,false),d.model)
  const updated=new Built(d.model,built.save())
  assert.ok(updated.count>0&&updated.count<=2500-494)
  d.undo()
  assert.deepEqual(d.model.pieces,model.pieces)
  d.redo()
  assert.deepEqual(d.model.pieces,preview.pieces)
})

test('a subset, a single shape, and no catalog match all respect the requested scope',()=>{
  const d=new Draft(blank('Traffic lights',5))
  for(const [n,id] of ['300121','300121',sku('3005',4),sku('3005',47)].entries())
    d.add({...d.make(item(id),n*5,0),...(n===3?{lit:true}:{})})
  const model=d.model
  assert.match(d.repaint({from:4,to:999}),/available/)
  assert.equal(d.model,model)
  assert.equal(d.repaint({from:4,to:1,shape:'3001',ids:new Set([1,3])}),'')
  assert.deepEqual(d.model.pieces.map(p=>p.item),['300123','300121',sku('3005',4),sku('3005',47)])
  assert.equal(d.repaint({from:47,to:15}),'')
  assert.equal(d.find(4).lit,undefined)
  const before=shopping(model,{'300121':2})
  const after=shopping(d.model,{'300121':2})
  assert.equal(before.needed+1,after.needed)
  assert.equal(d.count,4)
})

test('doors and windows keep their complete kits and figures and bridges are independent',()=>{
  const p=blank()
  p.pieces=['guard','drawbridge','lattice:70','door:70'].map((id,n)=>({id:n+1,item:id,x:n*16,z:0,y:0,r:0,stage:0}))
  const next=replaceColor(p.pieces,{from:70,to:0})
  assert.equal(next.changed,1)
  assert.equal(next.skipped,1)
  assert.deepEqual(next.pieces.map(p=>p.item),['guard','drawbridge','lattice:0','door:70'])
  assert.equal(shopping(p).count,shopping(next).count)
  assert.equal(shopping(p).total-shopping(next).total,2)
  assert.deepEqual(colorGroups(p.pieces).map(g=>g.count),[2])
})
