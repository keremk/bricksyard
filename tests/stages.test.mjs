import test from 'node:test'
import assert from 'node:assert/strict'
import { blank } from '../src/project/format.ts'
import { Draft } from '../src/project/draft.ts'
import { parse } from '../src/project/transfer.ts'
import { StageOrder } from '../src/build/stages.ts'
import { plan } from '../src/build/guide.ts'
import { item } from '../src/catalog/parts.ts'

function stack(){
  const d=new Draft(blank())
  for(const x of [0,0,9])assert.equal(d.add(d.make(item('300121'),x,0)),'')
  return d
}
test('stage changes are atomic, reusable after import and affect further building',()=>{
  const draft=stack(),order=new StageOrder(draft.model)
  const [base,roof,separate]=order.model.pieces
  order.list[0].name=' Lower level '
  const next=order.add()
  order.list[next].name='Upper level'
  order.assign(next,[roof])
  assert.deepEqual(order.counts(),[2,1])
  assert.equal(order.check(order.proposal()),'')
  assert.equal(draft.arrange(order),'')
  const after=parse(JSON.parse(JSON.stringify(draft.model)))
  assert.deepEqual(after.stages,['Lower level','Upper level'])
  assert.deepEqual(plan(after).placements.map(p=>p.id),[base.id,separate.id,roof.id])
  assert.equal(draft.make(item('300121'),18,0).stage,1)
  draft.undo()
  assert.deepEqual(draft.model.stages,['My build'])
  draft.redo()
  assert.deepEqual(draft.model.stages,after.stages)
  assert.match(draft.arrange(order),/changed/)
})
test('putting supporting pieces after their dependents is rejected, with no silent edits',()=>{
  const draft=stack(),prev=draft.model
  const order=new StageOrder(prev)
  order.assign(order.add(),[prev.pieces[0]])
  assert.match(draft.arrange(order),/support first/)
  assert.equal(draft.model,prev)
  assert.equal(order.move(1,-1),0)
  assert.equal(draft.arrange(order),'')
  assert.deepEqual(draft.model.pieces.map(p=>p.stage),[0,1,1])
})
test('cancel never mutates the project, repeated stage names stay distinct, merge keeps every brick',()=>{
  const draft=stack(),prev=draft.model
  const o=new StageOrder(prev)
  o.list[o.add()].name='My build'
  o.assign(1,[prev.pieces[2]])
  assert.deepEqual(o.counts(),[2,1])
  o.move(1,-1)
  assert.deepEqual(o.counts(),[1,2])
  assert.deepEqual(prev.stages,['My build'])
  o.merge(0)
  assert.deepEqual(o.counts(),[3])
  assert.equal(draft.arrange(o),'')
  assert.equal(draft.model,prev)
  o.list[0].name='   '
  assert.match(draft.arrange(o),/name/)
})
