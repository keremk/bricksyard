import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Board,cells,review } from '../src/build/board.ts'
import { plan } from '../src/build/guide.ts'
import { item,parts,sku,size,hinge,items,library,choices,lookup } from '../src/catalog/parts.ts'
import { cards,pageSize,sheets,componentCards,imageStyle } from '../src/catalog/pictures.ts'
import { alderwick } from '../src/sets/alderwick.ts'
import { shopping,pickFiles,checklist } from '../src/build/shopping.ts'
import { ldraw } from '../src/project/ldraw.ts'
import { geometry } from '../src/parts/layout.ts'
import { parse } from '../src/project/transfer.ts'
const model=alderwick()
const order=shopping(model)
const R=review(model)
const starter=id=>({id:1,item:id,x:0,y:0,z:0,r:0,stage:0})
const skuList=str=>str.trim().split(/\r?\n/).slice(1).map(s=>s.split(',').map(Number))
test('castle is an editable, connected 2500-piece model',()=>{
  assert.equal(model.target,2500)
  assert.equal(model.limit,false)
  assert.equal(order.count,2500)
  assert.equal(order.total,53854)
  assert.equal(order.rows.length,184)
  assert.equal(model.pieces.filter(p=>item(p.item).kind==='figure').length,10)
  assert.equal(model.pieces.filter(p=>p.item==='drawbridge').length,1)
  assert.equal(R.pieces,order.count)
  assert.equal(R.groups,1)
  assert.deepEqual(R.issues,[])
  assert.deepEqual(parse(JSON.parse(JSON.stringify(model)),false),model)
})
test('every instruction can be lowered from above and supported in the indicated order',()=>{
  const {steps,placements}=plan(model)
  assert.equal(steps.length,215)
  assert.deepEqual(new Set(placements),new Set(model.pieces))
  assert.equal(steps.reduce((n,s)=>n+s.count,0),2500)
  const board=new Board()
  const soFar=[]
  for(const [j,stage] of steps.entries()){
    if(stage.count>12)assert.equal(stage.pieces[0].item,'drawbridge')
    for(const p of stage.pieces){
      const shape=item(p.item)
      assert.equal(board.inspect(p).error,'','step '+(j+1)+' part '+p.id)
      for(const c of cells(shape,p.r))assert.ok(board.highest(p.x+c.x,p.z+c.z)<=p.y+c.lo,
        'overhead obstruction for '+p.id+' in step '+(j+1))
      board.insert(p)
      soFar.push(p)
    }
    if(steps[j+1]?.section!==stage.section){
      assert.equal(review({pieces:soFar}).groups,1,stage.name)
    }
  }
})
test('catalog variants have order identities, correctly rotated footprints and local previews',()=>{
  assert.equal(library.length,150)
  assert.equal(new Set(cards).size,884)
  assert.equal(parts.size,921)
  for(const [i,id] of cards.entries()){
    if(i%pageSize===0){
      const webp=readFileSync('public/parts-'+Math.floor(i/pageSize)+'.webp')
      assert.equal(webp.subarray(8,12).toString(),'WEBP')
    }
    const def=item(id)
    assert.ok(def.components.every(c=>parts.get(c.id)===c))
    assert.equal(def.cents,def.components.reduce((n,e)=>n+e.cents,0))
    assert.equal(shopping({pieces:[starter(id)]}).count,def.components.length)
    for(let r=0;r<4;r++){
      const mask=cells(def,r)
      assert.ok(mask.some(c=>c.socket))
      assert.equal(mask.length,new Set(mask.map(c=>[c.x,c.z].join(':'))).size)
      const {w,d}=size(def,r)
      for(const c of mask.filter(m=>m.socket)){
        assert.ok(c.x>=0&&c.x<w&&c.z>=0&&c.z<d)
      }
      const shape=geometry({...starter(id),r})
      assert.ok(shape.length>=def.components.length)
      assert.ok(shape.every(s=>s.matrix.length===9&&s.offset.length===3&&s.offset.every(Number.isFinite)))
    }
  }
  for(const p of parts.values()){
    assert.match(p.id,/^[1-9][0-9]+$/)
    assert.ok(p.cents>0)
    assert.ok(!p.name.startsWith('Part '))
  }
  assert.throws(()=>sku('3039',4))
  assert.ok(lookup('2x4',item(sku('3001',4))))
  assert.ok(lookup('300121',item(sku('3001',4))))
})
test('both store and catalog color names work and all 917 orderable elements have pictures',()=>{
  assert.ok(lookup('2577 Medium Stone Grey',item('6451128')))
  assert.ok(lookup('Medium Stone Gray 6451128',item('6451128')))
  assert.match(checklist(order),/Medium Stone Grey/)
  assert.equal(new Set(sheets).size,sheets.length)
  for(let n=0;n<sheets.length;n+=pageSize)assert.ok(readFileSync('public/parts-'+Math.floor(n/pageSize)+'.webp').length>3000)
  for(const [id,card] of componentCards)assert.equal(item(card.owner).components[card.index].id,id)
  const ids=new Set(library.flatMap(s=>s.variants.flatMap(i=>i.components.map(c=>c.id))))
  for(const c of choices.flat())ids.add(c.id)
  assert.equal(ids.size,917)
  for(const id of ids)assert.ok(imageStyle(id))
})
test('a bridge has exactly the pilot order list and a reserved swept volume',()=>{
  const rows=skuList(readFileSync('docs/sourcing/bridge-pick-a-brick.csv','utf8'))
  const bridge=starter('drawbridge')
  const shop=shopping({pieces:[bridge]})
  assert.equal(hinge.filter(q=>q.moving).length,15)
  assert.equal(shop.count,38)
  assert.equal(shop.total,717)
  assert.deepEqual(new Map(skuList(pickFiles(shop)[0])),new Map(rows))
  const board=new Board([bridge])
  const obstacle={...starter(sku('3001',4)),x:2,z:5,y:14,id:2}
  assert.match(board.inspect(obstacle).error,/Overlaps/)
  assert.equal(board.inspect({...obstacle,x:9,z:0,y:0}).error,'')
})
test('Pick a Brick batches merge matching IDs before the split and never sell owned pieces',()=>{
  const full=pickFiles(order)
  assert.equal(full.length,1)
  assert.ok(full[0].startsWith('elementId,quantity\r\n'))
  const all=skuList(full[0])
  assert.equal(all.length,184)
  assert.equal(all.reduce((n,row)=>n+row[1],0),2500)
  const owned=Object.fromEntries(all)
  const left=shopping(model,owned)
  assert.equal(left.balance,0)
  assert.deepEqual(pickFiles(left),[])
  const [id,n]=all[0]
  owned[id]=n-3
  const rest=shopping(model,owned)
  assert.deepEqual(skuList(pickFiles(rest)[0]),[[id,3]])
  assert.equal(rest.balance,3*parts.get(String(id)).cents)
  assert.equal(checklist(rest).trim().split('\n').length,185)
  const massive=shopping({pieces:[...items.keys()].map(starter)})
  const groups=pickFiles(massive)
  assert.ok(groups.length>=4)
  assert.ok(groups.every(g=>skuList(g).length<=200))
  assert.equal(new Set(groups.flatMap(skuList).map(p=>p[0])).size,massive.distinct)
  assert.throws(()=>pickFiles(massive,0))
})
test('an LDraw scene preserves the exact order multiset, color conversions and instruction count',()=>{
  const text=ldraw(model)
  const tags=[...text.matchAll(/^0 !BRICKYARD (\d+) (\d+) (\d+)/gm)]
  assert.equal(tags.length,order.count)
  const expected=order.rows.flatMap(l=>Array(l.count).fill(l.part.id)).sort()
  assert.deepEqual(tags.map(t=>t[1]).sort(),expected)
  const steps=text.match(/^0 STEP/gm).length+1
  assert.equal(steps,plan(model).steps.length)
  assert.match(text,/\r\n1 43 [^\n]*2431\.dat/)
  assert.ok(!/undefined|NaN|Infinity/.test(text))
  for(const line of text.trim().split(/\r?\n/).filter(s=>s.startsWith('1 ')))assert.equal(line.split(' ').length,15)
})
test('printed elements with identical base designs stay distinct in a custom figure order',()=>{
  const mix='person:'+choices.map(c=>c.at(-1).id).join(':')
  const figures=['guard','merchant',mix].map(starter)
  const partsList=shopping({pieces:figures})
  assert.equal(partsList.count,12)
  for(const id of ['6554425','6554504'])assert.ok(partsList.rows.some(l=>l.part.id===id))
  assert.throws(()=>item('person:1:2:3:4'))
})
