import { item } from '../src/catalog/parts.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { largeModel } from './large-model.mjs'
import { review } from '../src/build/board.ts'
import { organize,Built } from '../src/build/bags.ts'
import { maximum } from '../src/project/format.ts'
import { Draft } from '../src/project/draft.ts'
import { parse } from '../src/project/transfer.ts'
import { shopping,pickFiles } from '../src/build/shopping.ts'

// A large user project without castle-specific stage names, part counts,
// IDs, coordinates, colors or photos. Exercise the normal editor pipeline.
test('a connected 10,000-piece custom build imports, splits into bags and exports exact quantities',()=>{
  const p=largeModel()
  const serialized=JSON.stringify(p)
  assert.ok(serialized.length<=5000000)
  const draft=new Draft(parse(JSON.parse(serialized)))
  const audit=review(draft.model)
  assert.equal(audit.groups,1)
  assert.equal(audit.pieces,maximum)
  assert.deepEqual(audit.issues,[])
  assert.match(draft.add(draft.make(item('300521'),80,100)),/10,000/)
  const guide=organize(draft.model)
  const progress=new Built(draft.model,null)
  assert.ok(guide.bags.length>50)
  for(const bag of guide.bags){
    assert.ok(bag.end-bag.start<12)
    progress.mark(bag,true)
  }
  assert.equal(progress.count,maximum)
  assert.equal(new Built(draft.model,progress.save()).count,maximum)
  const order=shopping(draft.model)
  const batched=pickFiles(order)
  assert.ok(batched.length>1)
  const result=new Map()
  for(const file of batched){
    const lines=file.trim().split('\r\n').slice(1)
    assert.ok(lines.length<=200)
    for(const line of lines){
      const [id,n]=line.split(',')
      assert.ok(+n<=999&&+n>0)
      result.set(id,(result.get(id)??0)+Number(n))
    }
  }
  assert.deepEqual(result,new Map(order.rows.map(l=>[l.part.id,l.need])))
})
