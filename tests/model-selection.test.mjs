import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3,PerspectiveCamera,Vector3 } from 'three'
import { frameSelection,outlines } from '../src/render/selection.ts'
import { Navigation } from '../src/render/navigation.ts'
import { assemble,location } from '../src/render/assembly.ts'
import { Molds } from '../src/render/molds.ts'
import { item,hinge } from '../src/catalog/parts.ts'
import { alderwick } from '../src/sets/alderwick.ts'
import { pitch } from '../src/project/format.ts'

// Use the real framing math without mounting orbit controls or a renderer.
function camera(){
  return {
    camera:new PerspectiveCamera(26,1096/885,.1,2200),
    controls:{domElement:{clientWidth:1096,clientHeight:885},getAzimuthalAngle:()=>32*Math.PI/180,getPolarAngle:()=>Math.PI/3},
    frame:Navigation.prototype.frame,
    fit(...args){this.chosen=this.frame(...args)}
  }
}
const molds=new Molds()
globalThis.brickyardAssets={'molds.bin':'data:application/octet-stream;base64,'+readFileSync('public/molds.bin').toString('base64')}
try{await molds.ready()}finally{delete globalThis.brickyardAssets}

test('Alderwick frames the real wavy hair mesh from the front of the blacksmith with a clear view',()=>{
  const {pieces}=alderwick()
  const smith=pieces.find(p=>p.item==='smith')
  const def=item(smith.item)
  const hair=new Box3()
  let count=0
  assemble(molds,def,(geometry,color,matrix,material,slot)=>{
    assert.equal(def.components[slot].id,'6194410')
    assert.equal(geometry,molds.raw('11256'))
    hair.union(geometry.boundingBox.clone().applyMatrix4(location(smith).multiply(matrix)))
    count++
  },0,undefined,i=>def.components[i].id==='6194410')
  assert.equal(count,1)
  const center=hair.getCenter(new Vector3())
  assert.ok(center.y>smith.y*pitch+4)
  const nav=camera()
  const blocked=frameSelection(nav,pieces,[smith],[hair])
  assert.equal(blocked.size,0)
  const front=new Vector3(0,0,1).transformDirection(location(smith))
  assert.ok(nav.chosen.eye.clone().sub(center).normalize().dot(front)>.5)
})

test('repeated elements in an assembly retain separate slots and share one frame',()=>{
  const boxes=new Map()
  assemble(molds,item('drawbridge'),(geometry,color,matrix,material,slot)=>{
    if(hinge[slot].id!=='4211194')return
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    const box=boxes.get(slot)??new Box3()
    box.union(geometry.boundingBox.clone().applyMatrix4(matrix))
    boxes.set(slot,box)
  })
  const expected=hinge.flatMap((p,index)=>p.id==='4211194'?[index]:[])
  assert.deepEqual([...boxes.keys()],expected)
  const frames=outlines([...boxes.values()])
  assert.equal(frames.geometry.instanceCount,expected.length*12)
  frames.geometry.computeBoundingBox()
  const all=[...boxes.values()].reduce((a,b)=>a.union(b),new Box3())
  assert.ok(frames.geometry.boundingBox.min.distanceTo(all.min)<1e-4&&frames.geometry.boundingBox.max.distanceTo(all.max)<1e-4)
  frames.geometry.dispose()
})

test('a cutaway for an enclosed brick identifies only the roof and keeps the model intact',()=>{
  const brick={id:1,item:'300121',x:0,z:0,y:0,r:0,stage:0}
  const roof={...brick,id:2,item:'4211134',x:-1,z:-2,y:3}
  const pieces=[brick,roof,{...brick,id:3,x:25}]
  const snapshot=structuredClone(pieces)
  const frame=new Box3(new Vector3(),new Vector3(4,3*pitch,2))
  const hidden=frameSelection(camera(),pieces,[brick],[frame])
  assert.deepEqual([...hidden],[roof.id])
  assert.deepEqual(pieces,snapshot)
})
