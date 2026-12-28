import { test } from 'node:test'
import assert from 'node:assert/strict'
import { base,dimensions,initialBase,surfaces } from '../src/build/base.ts'
import { size,item } from '../src/catalog/parts.ts'
import { shopping } from '../src/build/shopping.ts'
import { organize } from '../src/build/bags.ts'
import { blank } from '../src/project/format.ts'

test('a base that fits one real plate has no hidden layer',()=>{
  const green=base(initialBase)
  assert.equal(green.layers,1)
  assert.equal(green.pieces.length,1)
  assert.equal(green.pieces[0].item,'6397826')
  assert.equal(item(green.pieces[0].item).code,'91405')
  assert.equal(green.cents,329)
  const gray=base({width:8,depth:8,color:72})
  assert.equal(gray.layers,1)
  assert.equal(gray.pieces[0].item,'4210802')
  assert.equal(item(gray.pieces[0].item).code,'41539')
  for(const change of [{width:0},{depth:29},{color:999}])
    assert.throws(()=>base({...initialBase,...change}),/catalog/)
})

test('all starter bases are connected, cover both faces and bridge every seam at the quoted price',()=>{
  let checked=0
  for(const width of dimensions)for(const depth of dimensions)for(const color of surfaces){
    // base also uses the editor review to reject disconnected/floating/overlapping assemblies.
    const {pieces,cents,layers}=base({width,depth,color})
    const purchase=shopping({pieces})
    assert.equal(purchase.count,pieces.length)
    assert.equal(purchase.total,cents)
    assert.equal(layers,pieces.length>1?2:1)
    const cells=Array.from({length:layers},()=>new Uint16Array(width*depth))
    for(const p of pieces){
      assert.equal(p.stage,0)
      const part=item(p.item)
      assert.equal(part.kind,'plate')
      assert.equal(part.h,1)
      assert.equal(part.components[0].id,p.item)
      if(p.y===layers-1)assert.equal(part.color,color)
      const {w,d}=size(part,p.r)
      const x=p.x+width/2,z=p.z+depth/2
      assert.ok(x>=0&&z>=0&&x+w<=width&&z+d<=depth)
      for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++){
        assert.equal(cells[p.y][j*width+i],0)
        cells[p.y][j*width+i]=p.id
      }
    }
    for(const face of cells)assert.equal(face.includes(0),false)
    if(layers===2)for(let i=0;i<width*depth;i++){
      const [lower,upper]=cells
      if(i%width&&upper[i]!==upper[i-1])assert.equal(lower[i],lower[i-1])
      if(i>=width&&upper[i]!==upper[i-width])assert.equal(lower[i],lower[i-width])
    }
    checked++
  }
  assert.equal(checked,1000)
})

test('a foundation gets its own instructions before the custom build',()=>{
  const p=blank('Tidal pool')
  p.stages.unshift('Base')
  p.pieces=base({width:32,depth:24,color:321}).pieces
  const n=p.pieces.length
  p.pieces.push({item:'300121',x:0,z:0,y:2,r:0,id:n+1,stage:1})
  const {bags}=organize(p)
  assert.deepEqual(bags.map(b=>b.name),['Base','Tidal pool'])
  assert.deepEqual(bags.map(b=>b.count),[n,1])
  assert.deepEqual(bags[1].requires,[0])
})
