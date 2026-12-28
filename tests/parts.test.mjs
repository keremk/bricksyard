import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parts,item,sku,lookup,library,shapes,matches } from '../src/catalog/parts.ts'
import { cells,Board } from '../src/build/board.ts'
import { instructions,kitStep } from '../src/build/kits.ts'
const brick=shapes.get('3001')
test('an exact element number and optional color must describe the same item',()=>{
  assert.equal(lookup('#300121',brick),true)
  assert.equal(lookup('300121',brick,1),false)
  assert.equal(lookup('300121',brick,4),true)
  assert.equal(lookup('brick 2x4 red',brick),true)
  assert.equal(lookup('2 x 4 brick',brick),true)
  assert.equal(lookup('red brick 2x4',brick,1),false)
  assert.equal(matches('#300121',item(sku('3001',4))),true)
  assert.equal(matches('#300121',item(sku('3001',1))),false)
  assert.equal(matches('minifig',item('ranger')),true)
  assert.equal(matches('6554425',item('guard')),true)
  assert.equal(matches('6554425',item('merchant')),false)
  assert.equal(matches('light bluish grey',item('6000066')),true)
})
test('assembly guides consume the exact purchase components once and in the right order',()=>{
  for(const d of library)for(const def of d.variants){
    const steps=instructions(def)
    if(def.components.length===1){assert.equal(steps.length,0);continue}
    const seen=new Set()
    const ids=[]
    for(const n of steps.keys()){
      const {added,previous,counts}=kitStep(def,n)
      for(const index of added){
        assert.ok(!seen.has(index))
        assert.ok(parts.has(def.components[index].id))
        seen.add(index)
      }
      for(const index of previous)assert.ok(seen.has(index)&&!added.has(index))
      for(const [id,count] of counts)for(let k=0;k<count;k++)ids.push(id)
    }
    assert.equal(seen.size,def.components.length)
    assert.deepEqual(ids.sort(),def.components.map(p=>p.id).sort())
  }
  const bridge=item('drawbridge')
  assert.equal(instructions(bridge).length,8)
  const deck=kitStep(bridge,5)
  assert.equal(deck.underside,true)
  assert.equal(deck.previous.size,0)
  assert.equal(kitStep(bridge,6).previous.size,3)
  assert.equal(kitStep(bridge,7).previous.size,37)
  assert.deepEqual([...kitStep(bridge,7).counts.keys()],['370726'])
})
test('all primary and on-demand inspection meshes parse and contain valid normal and position data',()=>{
  const keys=new Set()
  for(const path of ['molds','inspect']){
    const b=readFileSync('public/'+path+'.bin')
    let p=4
    for(let n=b.readUInt32LE(0);n>0;n--){
      const name=b.toString('utf8',p,p+12).replaceAll('\0','')
      assert.ok(name&&!keys.has(name))
      keys.add(name)
      const verts=b.readUInt32LE(p+12),indices=b.readUInt32LE(p+16)
      assert.ok(verts>0&&indices>0&&indices%3===0)
      p+=20
      for(let j=0;j<verts;j++,p+=10){
        const normal=Math.hypot(b.readInt8(p+6),b.readInt8(p+7),b.readInt8(p+8))
        assert.ok(Math.abs(normal-127)<1,name)
      }
      for(let j=0;j<indices;j++,p+=2)assert.ok(b.readUInt16LE(p)<verts,name)
    }
    assert.equal(p,b.length)
  }
  for(const d of library)if(d.variants[0].components.length===1)
    assert.ok(keys.has(d.code==='32064a'?'32064c':d.code),d.code)
})
test('under-arch clearance and leaf sockets use the actual shapes, in all orientations',()=>{
  const p={id:1,item:sku('16577',71),x:0,z:0,y:0,r:0,stage:0}
  const board=new Board([p])
  const low={...p,id:2,item:sku('3005',1)}
  assert.match(board.inspect({...low,x:1}).error,/Overlaps/)
  assert.equal(board.inspect({...low,x:3}).error,'')
  for(let r=0;r<4;r++){
    const branch=cells(shapes.get('2423').variants[0],r)
    const canopy=cells(shapes.get('2417').variants[0],r)
    assert.equal(branch.filter(c=>c.socket).length,1)
    assert.equal(canopy.filter(c=>c.socket).length,6)
    assert.equal(canopy.filter(c=>c.stud).length,14)
  }
})

test('wedges, openings and rounded edges have distinct usable studs',()=>{
  const counts={'87081':12,'30565':11,'30357':8,'6003':31,'11213':24,'41770':4,'41769':4,'78443':7,'30503':10,'32059':20}
  for(const [code,n] of Object.entries(counts))for(let r=0;r<4;r++){
    const c=cells(shapes.get(code).variants[0],r)
    assert.equal(c.filter(s=>s.stud).length,n)
    assert.equal(c.filter(s=>s.socket).length,n)
  }
  const wedge=shapes.get('41770').variants[0]
  const p={id:1,item:wedge.id,x:0,z:0,y:0,r:0,stage:0}
  const board=new Board([p])
  const stud={...p,id:2,item:sku('3005',1),y:1}
  assert.equal(board.inspect(stud).error,'')
  assert.match(board.inspect({...stud,x:1}).error,/stud/)
  assert.match(board.inspect({...stud,x:1,y:0}).error,/Overlaps/)
})
