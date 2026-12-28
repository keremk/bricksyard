import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile,readdir } from 'node:fs/promises'
import { workshop,identify } from '../src/build/kit.ts'
import { item,parts } from '../src/catalog/parts.ts'
import { parse } from '../src/project/parse.ts'
import { review,Board } from '../src/build/board.ts'
import { plan } from '../src/build/guide.ts'
import { shopping,pickFiles } from '../src/build/shopping.ts'
import { report,inventory,inspect } from '../src/live/check.ts'
import { indexOf,combine,fileName,codeOf,budget } from '../src/live/design.ts'
import { resolve } from '../src/box/modules.ts'
import { guide } from '../connector/guide.ts'
import { checkSyntax } from '../connector/syntax.ts'
import { porto } from '../src/sets/porto.ts'

test('the 2,500-piece village is the output of ordinary workshop modules, with no preview-only geometry',async()=>{
  const path=new URL('../examples/porto-lume/',import.meta.url)
  const {title,target,policy,width,depth}=JSON.parse(await readFile(new URL('layout.json',path),'utf8'))
  const {api,finish}=workshop(title,target)
  const names=(await readdir(path,{recursive:true})).filter(n=>n.endsWith('.js')).sort()
  let bytes=0
  for(const name of names){
    const src=await readFile(new URL(name,path),'utf8')
    assert.match(name,fileName)
    assert.equal(checkSyntax(src),'')
    assert.ok(src.length<=budget.each)
    bytes+=src.length
    if(!name.startsWith('shared/'))(await import(new URL(name,path))).default(api)
  }
  assert.ok(names.length<=budget.files&&bytes<=budget.total)
  const model=parse(finish()),copy=porto()
  assert.deepEqual(model,{...copy,id:model.id})
  assert.notEqual(copy.id,porto().id)
  const audit=report(model,policy)
  assert.deepEqual(audit.notes,[])
  assert.equal(audit.ok,true)
  assert.deepEqual([audit.width,audit.depth,audit.height],[width,depth,112])
  assert.deepEqual([audit.count,audit.positions,audit.groups,audit.weak,audit.steps],[2500,2380,1,0,223])
  assert.equal(audit.sections.length,30)
  assert.equal(audit.sections.reduce((sum,c)=>sum+c.count,0),2500)
  assert.equal(model.pieces.filter(q=>item(q.item).kind==='figure').length,10)
  assert.equal(api.count(),2500)
  assert.equal(api.remaining(),0)
  assert.ok(model.shots.length>2)
})

test('the village inventory, order files, component searches and step-by-step insertion order agree',()=>{
  const p=porto(),bill=shopping(p),rows=inventory(p)
  assert.equal(bill.count,2500)
  assert.equal(bill.total,46984)
  assert.equal(rows.length,231)
  assert.deepEqual(rows.map(r=>[r.element,r.quantity,r.unitCents]),bill.rows.map(r=>[r.part.id,r.count,r.part.cents]))
  const csv=pickFiles(bill)
  assert.deepEqual(csv.map(s=>s.trim().split('\n').length-1),[200,31])
  const lots=csv.flatMap(s=>s.trim().split('\n').slice(1).map(l=>l.trim().split(',')))
  assert.equal(lots.reduce((sum,[,n])=>sum+Number(n),0),2500)
  assert.ok(lots.every(([id])=>parts.has(id)))
  assert.deepEqual(inspect(p,{kind:'parts',start:200,limit:200}),{rows:rows.slice(200),total:231})
  const board=new Board()
  const guide=plan(p)
  const placed=new Set()
  for(const step of guide.steps){
    for(const q of step.pieces){
      assert.ok(!placed.has(q.id))
      assert.ok([...guide.below.get(q.id)??[]].every(other=>placed.has(other.id)))
      assert.equal(board.inspect(q).error,'')
      board.insert(q)
      placed.add(q.id)
    }
  }
  assert.equal(placed.size,p.pieces.length)
})

test('the owner can keep a handmade detail while the agent replaces supports below an existing roof',()=>{
  const {api:k,finish}=workshop('Observatory',100)
  const y=k.base(16,16)
  k.section('Floor')
  const lower=k.part(3001,15,4,4,y)
  k.section('Roof')
  const roof=k.part(3020,71,4,4,y+3)
  const detail=k.part(3004,14,4,4,y+4)
  const seed=parse(finish())
  const original=structuredClone(seed)
  const revised=workshop('Observatory at dusk',120,seed),a=revised.api
  a.section('Strengthen the tower')
  a.remove([lower.id])
  assert.throws(()=>parse(revised.finish()),/support/)
  a.part(3003,15,4,4,y)
  a.part(3003,15,6,4,y)
  a.recolor(roof.id,72)
  const edited=parse(revised.finish())
  assert.deepEqual(seed,original)
  assert.equal(edited.pieces.length,seed.pieces.length+1)
  assert.equal(a.count(),k.count()+1)
  assert.deepEqual(edited.pieces.find(p=>p.id===detail.id),detail)
  assert.equal(item(edited.pieces.find(p=>p.id===roof.id).item).color,72)
  assert.ok(edited.pieces.at(-1).stage<=roof.stage)
  assert.ok(report(edited,'at-most').ok)
  assert.equal(inspect(edited,{kind:'inspect',box:[4,4,y+4,2,1,3],start:0,limit:50}).rows[0].id,detail.id)
  assert.equal(inspect(edited,{kind:'inspect',stage:0,start:0,limit:1}).total,1)
  a.pieces()[0].y=24
  assert.equal(a.pieces()[0].y,0)
})

test('the guide examples build directly in the same kit as the editor',async()=>{
  // Run only the hand-authored examples in the server guide. Agent files run in the browser sandbox.
  const examples=guide.example.match(/export default function\(k\)\s*\{[^}]+\}/g)
  assert.equal(examples.length,3)
  for(const [code,count] of [[examples.slice(0,2),63],[examples.slice(2),38]]){
    const {api,finish}=workshop('Pavilion',count)
    for(const text of code){
      const recipe=await import('data:text/javascript,'+encodeURIComponent(text))
      recipe.default(api)
    }
    const model=parse(finish())
    assert.equal(api.count(),count)
    assert.ok(report(model,'exact').ok)
  }
})

test('a space plane is a free-standing connected set without a terrain base, building or template',()=>{
  const {api:k,finish}=workshop('Orbiter',12)
  k.section('Hull')
  k.part(3020,71,1,1,0)
  k.part(3020,71,1,3,0)
  k.section('Wings')
  k.part(3020,15,0,1,1,1)
  k.part(3020,15,2,1,1,1)
  k.part(3020,15,4,1,1,1)
  k.section('Engines')
  k.part(3004,72,0,2,2)
  k.part(3004,72,4,2,2)
  k.part(3003,15,2,2,2)
  k.part(3039,47,2,2,5)
  k.part('3069b',1,2,1,2)
  k.part('3069b',1,2,4,2)
  k.part(3004,1,2,2,8)
  const p=parse(finish())
  assert.equal(k.count(),12)
  assert.ok(report(p,'exact').ok)
  assert.ok(report({...p,target:13},'about').ok)
  assert.ok(!report({...p,target:11},'at-most').ok)
  assert.ok(!report({...p,target:13},'exact').ok)
  assert.ok(!report({...p,target:120},'about').ok)
})

test('kits count the real components in windows, doors, trees and people',()=>{
  const {api:k,finish}=workshop('Garden',150)
  const y=k.base(16,16)
  k.door(2,2,y)
  k.window(8,2,y)
  k.tree(8,9,y)
  k.person('maker',3,10,y)
  k.part(6182,71,10,5,y)
  const p=parse(finish())
  assert.ok(report(p,'at-most').ok)
  assert.equal(k.count(),inventory(p).reduce((sum,r)=>sum+r.quantity,0))
  assert.ok(k.count()>=p.pieces.length+5)
  assert.ok(k.info('maker').count===4)
  assert.equal(k.top(2,2),y+18)
  assert.equal(k.top(8,2),y+6)
  assert.equal(k.top(8,9),y+11)
  assert.equal(k.info('drawbridge').count,item('drawbridge').components.length)
})

test('inventory and mechanical constraints reject impossible asks without admitting phantom placements',()=>{
  const {api:k}=workshop('Stud tests',100)
  const tile=k.id('3069b',15)
  const brick=k.id(3004,15)
  k.put(tile,0,0)
  assert.equal(k.can(brick,0,0),false)
  assert.throws(()=>k.put(brick,0,0),/stud/)
  assert.throws(()=>k.put(brick,0,0,0),/Overlaps.*#1/)
  assert.throws(()=>k.put(brick,6,6,10),/support/)
  assert.throws(()=>k.put(brick,2.1,3),/whole number/)
  assert.throws(()=>k.put('no-such-item',2,3),/Unknown/)
  assert.throws(()=>identify(3001,10000),/Stocked colors/)
  assert.throws(()=>k.person(brick,1,1,0),/minifigure/)
  assert.throws(()=>k.roof(320,2,2,0,4,5),/even/)
  assert.equal(k.count(),1)
  assert.equal(k.top(0,0),1)
})

test('disconnected sections and long branches hanging on one stud cannot finish',()=>{
  const {api:k,finish}=workshop('Review',100)
  k.part(3001,15,0,0)
  k.part(3001,15,10,0)
  let r=report(finish(),'at-most')
  assert.equal(r.groups,2)
  assert.equal(r.ok,false)
  k.remove([2])
  for(let i=0;i<8;i++)k.part(3005,14,0,0)
  r=report(finish(),'at-most')
  assert.equal(r.groups,1)
  assert.equal(r.weak,1)
  assert.equal(r.ok,false)
  assert.match(r.notes.join(' '),/single stud/)
  assert.deepEqual(review(finish()).issues,[])
})

test('source files, imports, deleted modules and incremental reconnects are versioned',()=>{
  const f='01-ground.js',h='shared/wall.js'
  assert.equal(resolve(f,'./'+h),h)
  assert.equal(resolve(h,'../'+f),f)
  assert.equal(resolve(f,'../outside.js'),undefined)
  assert.doesNotMatch('../outside.js',fileName)
  assert.match(checkSyntax('import x from "three"; export default () => x'),/only import/)
  assert.match(checkSyntax('export default {'),/syntax error/)
  assert.match(checkSyntax('const a=0'),/exports nothing/)
  const before={revision:2,seed:{name:'Keep my copy'},files:{[f]:{text:'first',revision:1},[h]:{text:'common',revision:2}}}
  const msg={type:'draft',draft:{revision:3},names:[[f,3],[h,2]],files:{[f]:{text:'replacement',revision:3}}}
  const after=combine(before,msg)
  assert.deepEqual(indexOf(after),{[f]:3,[h]:2})
  assert.deepEqual(codeOf(after),{[f]:'replacement',[h]:'common'})
  assert.equal(after.seed,before.seed)
  assert.deepEqual(codeOf(combine(after,{...msg,names:[[h,2]],files:{}})),{[h]:'common'})
  assert.throws(()=>combine(before,{...msg,files:{}}),/Missing assembly/)
  assert.throws(()=>combine(undefined,msg),/Missing assembly/)
})

test('the same recipes can form a stepped waterfront, an arcade and a round observatory',()=>{
  const {api:k,finish}=workshop('Waterfront observatory',500)
  const shore=k.base(32,32,1)
  k.section('Stone terrace')
  const top=k.terrace(71,4,0,shore,24,16,3,19)
  k.section('Steps to the water')
  assert.equal(k.stairs(71,12,16,shore,8,top-shore),top)
  assert.equal(k.top(15,16),top)
  assert.equal(k.top(15,16+top-shore-1),shore+1)
  k.tile(41,0,28,shore,32,4)
  k.section('Colonnade')
  const arch=k.arcade(71,4,14,top,6,4)
  assert.equal(arch,top+15)
  k.plate(71,4,14,arch,24,1)
  k.section('Observatory')
  const old=k.count()
  assert.equal(k.round(6,2,top,3),top+10)
  assert.equal(k.count(),old+13)
  const p=parse(finish())
  assert.equal(inventory(p).find(r=>r.element==='6451128').quantity,12)
  const result=report(p,'at-most')
  assert.deepEqual(result.notes,[])
  assert.equal(result.groups,1)
  assert.equal(result.weak,0)
})

test('stair direction is measured from the rotated minimum corner and exposed heights are actual plate units',()=>{
  for(const rise of [1,2,3])for(const r of [0,1,2,3]){
    const {api:k,finish}=workshop('Stair test',100)
    const y=k.base(16,16)
    const top=k.stairs(71,4,3,y,4,8,r,rise)
    for(let i=0;i<8;i++){
      const h=k.top(4+(r%2?i:0),3+(r%2?0:i))
      assert.equal(h,y+rise*(r===0||r===3?8-i:1+i))
    }
    assert.equal(top,y+8*rise)
    assert.ok(report(parse(finish()),'at-most').ok)
  }
  const {api}=workshop('Bounds',50)
  assert.throws(()=>api.stairs(71,0,0,0,4,0),/Stair count/)
  assert.throws(()=>api.arcade(14,0,0,0,4),/arch/)
  assert.throws(()=>api.wall(71,0,0,0,4,2,'y'),/axis/)
})

test('the construction report stays small when a set has a large number of chapters',()=>{
  const {api:k,finish}=workshop('Chapters',400)
  for(let i=0;i<300;i++){
    k.section('Chapter '+i+' '+'.'.repeat(60))
    k.part(3022,71,1,1,i)
  }
  const r=report(parse(finish()),'at-most')
  assert.equal(r.sectionCount,300)
  assert.equal(r.sections.length,160)
  assert.equal(r.count,300)
  assert.ok(JSON.stringify(r).length<80000)
})
