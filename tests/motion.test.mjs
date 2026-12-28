import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3,Matrix4,Vector3 } from 'three'
import { Molds } from '../src/render/molds.ts'
import { assemble,location } from '../src/render/assembly.ts'
import { pitch } from '../src/project/format.ts'
import { hinge,item } from '../src/catalog/parts.ts'
import { cells,Board } from '../src/build/board.ts'
import { alderwick } from '../src/sets/alderwick.ts'

test('all animated deck meshes stay inside the reserved space, for all rotations and in the finished castle',async()=>{
  const models=['molds.bin','inspect.bin']
  const assets=Object.fromEntries(models.map(s=>[s,'data:application/octet-stream;base64,'+readFileSync('public/'+s).toString('base64')]))
  const m=new Molds()
  try{
    globalThis.brickyardAssets=assets
    await m.ready()
    await m.full()
  }finally{delete globalThis.brickyardAssets}
  const castle=alderwick()
  const original=castle.pieces.find(p=>p.item==='drawbridge')
  const board=new Board(castle.pieces,original.id)
  assert.equal(board.inspect(original).error,'')
  const bridge=item(original.item)
  const positions=[0,1,2,3].map(r=>{
    const transform=location({...original,r})
    const core=cells(bridge,r).filter(c=>c.hi===24)
    assert.equal(core.length,60)
    const region=new Box3()
    for(const c of core){
      const x=original.x+c.x,z=original.z+c.z
      region.expandByPoint(new Vector3(x,(original.y+c.lo)*pitch,z))
      region.expandByPoint(new Vector3(x+1,(original.y+c.hi)*pitch,z+1))
      if(r===original.r){
        const neighbors=board.columns.get(x*1024+z)??[]
        for(const q of neighbors)assert.ok(q.hi<=original.y+c.lo||q.lo>=original.y+c.hi)
      }
    }
    const size=region.getSize(new Vector3())
    assert.ok(Math.abs(size.x*size.z-core.length)<1e-6)
    return {region:region.expandByScalar(.00001),transform}
  })
  const matrix=new Matrix4(),box=new Box3(),total=new Box3()
  for(let n=0;n<=900;n++){
    let count=0
    assemble(m,bridge,(g,color,t)=>{
      count++
      for(const entry of positions){
        matrix.multiplyMatrices(entry.transform,t)
        box.copy(g.boundingBox).applyMatrix4(matrix)
        assert.ok(entry.region.containsBox(box),'Deck exceeds its reserved volume at '+n/10+' degrees')
        if(entry===positions[original.r])total.union(box)
      }
    },n/900,undefined,index=>hinge[index].moving)
    assert.equal(count,15)
  }
  assert.ok(total.max.y/pitch-original.y>23.5)
  assert.ok(total.min.y/pitch-original.y>2)
})
