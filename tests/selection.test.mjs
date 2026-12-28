import test from 'node:test'
import assert from 'node:assert/strict'
import { collect,position,preview,restingOn,rotated,rotateInPlace,standalone } from '../src/build/selection.ts'
import { Board,review } from '../src/build/board.ts'
import { item,sku } from '../src/catalog/parts.ts'
import { Draft } from '../src/project/draft.ts'
import { blank } from '../src/project/format.ts'
import { parse } from '../src/project/transfer.ts'
import { alderwick } from '../src/sets/alderwick.ts'

function windowKit(){
  const d=new Draft(blank('Single window'))
  const add=(id,x,z)=>assert.equal(d.add(d.make(item(id),x,z)),'')
  add(sku('3710',70),-4,9)
  add('lattice:70',-3,9)
  add(sku('3710',70),-4,9)
  return d
}
test('rotating a selection four times preserves its exact location and orientation',()=>{
  let pieces=windowKit().model.pieces
  const original=pieces
  for(let i=0;i<4;i++)pieces=rotateInPlace(collect(pieces))
  assert.deepEqual(pieces,original)
  const g=collect(original)
  assert.deepEqual(rotated(rotated(g,3),1),g)
  assert.deepEqual([g.x,g.y,g.z,g.width,g.depth,g.height,g.count],[-4,0,9,4,1,8,4])
  assert.equal(standalone(g),true)
  assert.equal(standalone(collect([original[0],original[2]])),false)
})
test('copying into another project keeps every brick editable and consumes the exact budget',()=>{
  const g=rotated(collect(windowKit().model.pieces),1)
  const d=new Draft({...blank('Street',5),limit:true})
  const base=item(sku('41539',72))
  assert.equal(d.add(d.make(base,0,0)),'')
  const y=restingOn(g,d.board,0,0)
  assert.equal(y,1)
  assert.equal(preview(g,d.board,0,0,y),'')
  assert.match(preview(g,d.board,0,0,0),/overlap/i)
  assert.equal(d.group(position(g,0,0,y),'insert'),'')
  assert.deepEqual(d.model.pieces.map(p=>p.id),[1,2,3,4])
  assert.equal(d.count,5)
  assert.match(d.group(position(g,6,6,y),'insert'),/limit/)
  d.undo()
  assert.equal(d.count,1)
  d.redo()
  assert.equal(d.recolor(d.find(3),'lattice:0'),'')
  assert.equal(review(d.model).groups,1)
  assert.equal(parse(d.model).pieces[2].item,'lattice:0')
})
test('moving and deleting groups roll back atomically, including pieces above the selection',()=>{
  const d=windowKit()
  const original=d.model
  assert.match(d.group(original.pieces.slice(0,2),'remove'),/supports/)
  assert.match(d.group(position(collect(original.pieces.slice(0,2)),0,0,0),'move'),/supports/)
  assert.equal(d.model,original)
  const shifted=position(collect(original.pieces),1,2,0)
  assert.equal(d.group(shifted,'move'),'')
  assert.equal(d.group(shifted,'remove'),'')
  assert.equal(d.count,0)
  d.undo()
  d.undo()
  assert.deepEqual(d.model.pieces,original.pieces)
})
test('a rotated copy of the complete castle still passes the support and order checks',()=>{
  const original=alderwick(),g=rotated(collect(original.pieces),1)
  const fresh=new Draft(blank())
  assert.equal(preview(g,new Board(),0,0,0),'')
  assert.equal(fresh.group(position(g,0,0,0),'insert'),'')
  const result=review(fresh.model)
  assert.equal(result.groups,1)
  assert.equal(result.pieces,2500)
  assert.equal(result.issues.length,0)
  assert.equal(parse(fresh.model).pieces.length,original.pieces.length)
})
