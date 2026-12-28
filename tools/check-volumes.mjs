// Compare the occupied cells to the vertices of each LDraw shape in the
// optional catalog fixture. One orientation suffices here. Unit tests check
// the four rotations separately. Mesh vertices alone cannot prove fit.
import { readFileSync } from 'node:fs'
import { layout } from '../src/parts/layout.ts'
import { library } from '../src/catalog/parts.ts'
import { cells } from '../src/build/board.ts'
const src=readFileSync(process.argv[2]??'.local/fixture.solids')
const maps=new Map()
for(let at=0;at<src.length;){
  const code=src.subarray(at,at+20).toString().replaceAll('\0','').replace('.dat','')
  const count=src.readUInt32LE(at+20)
  at+=24
  maps.set(code,new Float32Array(src.buffer,src.byteOffset+at,count*9))
  at+=count*36
}
// About 0.02 mm. This accommodates the nominal LDraw petal of 24866,
// which extends 0.043 units beyond the edge of a one-stud square.
const tolerance=.05
let vertices=0,misses=0
for(const shape of library){
  const i=shape.variants[0]
  const volumes=cells(i,0).map(q=>({
    left:q.x*20-tolerance,right:(q.x+1)*20+tolerance,
    back:q.z*20-tolerance,front:(q.z+1)*20+tolerance,
    bottom:q.lo*8-tolerance,top:q.hi*8+((q.stud||q.rim)?4:0)+tolerance,
  }))
  for(const g of layout(i)){
    const [ex,ey,ez]=g.offset
    const m=g.matrix,v=maps.get(g.ref)
    if(!v)throw Error('Missing solid '+g.ref)
    let missed=0
    for(let n=0;n<v.length;n+=3){
      const a=v[n],b=v[n+1],c=v[n+2]
      const x=ex+m[0]*a+m[1]*b+m[2]*c+i.w*10
      const y=-(ey+m[3]*a+m[4]*b+m[5]*c)
      const z=-(ez+m[6]*a+m[7]*b+m[8]*c)+i.d*10
      vertices++
      if(!volumes.some(q=>q.left<=x&&q.right>=x&&q.back<=z&&q.front>=z&&q.bottom<=y&&q.top>=y))missed++
    }
    if(missed)console.error(shape.name,g.ref,missed,'vertices outside occupied cells')
    misses+=missed
  }
}
console.log(library.length,'shapes and assemblies,',vertices,'triangle vertices,',misses,'outside cells')
if(misses)process.exitCode=1
