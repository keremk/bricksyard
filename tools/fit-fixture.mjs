// Fit fixture for the optional LDraw ray check. One of each shape sits
// on a 16 × 16 studded plate. Each top stud is capped with a 1 × 1.
import { writeFile,mkdir } from 'node:fs/promises'
import { blank } from '../src/project/format.ts'
import { library,sku,shapes } from '../src/catalog/parts.ts'
import { cells,review } from '../src/build/board.ts'
import { ldraw } from '../src/project/ldraw.ts'
const model=blank('Catalog fit fixture')
const add=(item,x,z,y)=>model.pieces.push({item,x,z,y,r:0,id:model.pieces.length+1,stage:0})
for(const [n,s] of library.entries()){
  const i=s.variants[0]
  const x=n%14*24-168,z=Math.floor(n/14)*24-128
  const dx=x+Math.floor((16-i.w)*.5),dz=z+Math.floor((16-i.d)*.5)
  add(shapes.get('91405').variants[0].id,x,z,0)
  add(i.id,dx,dz,1)
  for(const c of cells(i,0))if(c.stud)add(sku('3005',1),dx+c.x,dz+c.z,1+c.hi)
}
const result=review(model)
if(result.issues.length)throw Error(JSON.stringify(result.issues))
await mkdir('.local',{recursive:true})
await writeFile('.local/fixture.ldr',ldraw(model))
console.log('Prepared',library.length,'assemblies in .local/fixture.ldr')
