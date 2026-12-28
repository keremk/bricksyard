import test from 'node:test'
import assert from 'node:assert/strict'
import { organize,Built,distribution } from '../src/build/bags.ts'
import { shopping } from '../src/build/shopping.ts'
import { Board,cells } from '../src/build/board.ts'
import { repeatedLayer } from '../src/build/guide.ts'
import { item,sku } from '../src/catalog/parts.ts'
import { blank } from '../src/project/format.ts'
import { alderwick } from '../src/sets/alderwick.ts'

const model=alderwick(),book=organize(model)
test('a purchase line splits exactly across the right bags, including repeated kit components',()=>{
  const amounts=book.bags.map(()=>0)
  for(const {part,count} of shopping(model).rows){
    const uses=distribution(book,part.id)
    assert.equal(uses.reduce((sum,row)=>sum+row.count,0),count)
    for(const row of uses){
      amounts[row.index]+=row.count
      assert.equal(book.bagOf[book.stepOf.get(row.first)],row.index)
      const owner=book.bags[row.index].pieces.find(q=>item(q.item).components.some(c=>c.id===part.id))
      assert.equal(owner.id,row.first)
    }
  }
  assert.deepEqual(amounts,book.bags.map(b=>b.count))
  assert.deepEqual(distribution(book,'6451128').map(q=>[q.index+1,q.count]),[[6,120],[8,16]])
  assert.deepEqual(distribution(book,'absent'),[])
})
test('every supplied piece is in one illustrated bag with earlier supports',()=>{
  assert.equal(book.bags.length,17)
  assert.deepEqual(book.bags.flatMap(b=>b.pieces),book.placements)
  assert.equal(book.bags.reduce((total,b)=>total+b.count,0),2500)
  assert.equal(book.stepOf.size,model.pieces.length)
  for(const [j,bag] of book.bags.entries()){
    assert.equal(bag.name,model.stages[j])
    assert.ok(bag.requires.every(i=>i<j))
    for(const piece of bag.pieces)assert.equal(book.bagOf[book.stepOf.get(piece.id)],j)
  }
  assert.equal(book.bags[5].start,53)
  assert.equal(book.bags[5].end,74)
  assert.ok(book.bags[5].requires.length)
  assert.equal(book.bags[5].count,253)
})
test('unlabelled free builds split into manageable bags without splitting a kit',()=>{
  const p=blank('Custom panels',600)
  const part=sku('3005',4)
  p.pieces=Array.from({length:550},(_,n)=>({item:part,id:n+1,x:n%25,z:Math.floor(n/25),r:0,y:0,stage:0}))
  p.pieces.push({item:'drawbridge',id:551,x:40,z:30,r:0,y:0,stage:0})
  const g=organize(p)
  assert.equal(g.bags.length,4)
  assert.ok(g.bags.every(b=>b.end-b.start<12))
  assert.equal(g.bags.reduce((n,b)=>n+b.count,0),588)
  assert.equal(g.steps[g.stepOf.get(551)].count,38)
  p.pieces=[]
  assert.equal(organize(p).bags.length,0)
})
test('checking a bag counts its physical parts once, each unchanged placement survives edits',()=>{
  const built=new Built(model,null)
  const bridgeBag=book.bags[1]
  const step=book.steps[bridgeBag.start]
  built.mark(step,true)
  built.mark(bridgeBag,true)
  assert.equal(built.count,bridgeBag.count)
  assert.ok(built.complete(step))
  const changed=structuredClone(model)
  changed.name='My own village'
  const first=changed.pieces.find(p=>p.id===step.pieces[0].id)
  first.r=(first.r+1)%4
  const restored=new Built(changed,built.save())
  assert.equal(restored.count,bridgeBag.count-item(first.item).components.length)
  assert.ok(!restored.complete(bridgeBag))
  restored.mark(bridgeBag,false)
  assert.equal(restored.count,0)
  assert.equal(new Built(model,'broken').count,0)
})
test('a standard 2577 layer consists of four pieces and 44 matching studs',()=>{
  const board=new Board(model.pieces)
  const step=book.steps[53]
  assert.equal(step.count,12)
  const info=repeatedLayer(step.pieces)
  assert.equal(info.count,4)
  assert.equal(info.times,3)
  assert.equal(cells(item('6451128'),0).filter(c=>c.stud).length,11)
  assert.deepEqual(info.base.map(p=>p.r).sort(),[0,1,2,3])
  assert.equal(info.base.flatMap(p=>board.anchors(p)).length,44)
  assert.ok(step.pieces.every(p=>p.item==='6451128'&&board.anchors(p).length===11))
  assert.equal(model.pieces.filter(p=>p.item==='6451128').length,136)
  const rearranged=structuredClone(step.pieces)
  rearranged[4].r=0
  assert.equal(repeatedLayer(rearranged),undefined)
  assert.equal(repeatedLayer(step.pieces.slice(1)),undefined)
  assert.equal(repeatedLayer(step.pieces.filter(p=>p.y!==5)),undefined)
  assert.equal(repeatedLayer(info.base),undefined)
  assert.equal(repeatedLayer(step.pieces.toReversed()).times,3)
})
test('orange markers omit smooth tiles and empty space under a partially supported brick',()=>{
  const piece={id:1,item:sku('3005',4),x:0,z:0,y:0,r:0,stage:0}
  const tile={...piece,id:2,item:sku('3070b',15),x:1,y:2}
  const above={...piece,id:3,item:'300121',y:3}
  assert.deepEqual(new Board([piece,tile,above]).anchors(above),[{x:.5,y:3,z:.5}])
})
