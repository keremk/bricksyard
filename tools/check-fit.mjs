// Independent diagnostic for exported geometry. Cast vertical rays through
// actual LDraw shapes. Compare the solid intervals of neighboring parts.
// This is sampled, not an exact intersection test. A nominal interference
// can be intentional (a clutch, peg or axle), or an artifact of a library part.
import {readFileSync} from 'node:fs'

const name=process.argv[2]??'.local/castle.ldr'
const file=readFileSync(name.replace(/\.ldr$/,'.solids'))
const shapes=new Map()
for(let p=0;p<file.length;){
  const key=file.subarray(p,p+20).toString().replaceAll('\0','')
  const count=file.readUInt32LE(p+20)
  p+=24
  shapes.set(key,new Float32Array(file.buffer,file.byteOffset+p,count*9))
  p+=count*36
}
const tol=.09
// Asymmetric sample origin avoids grid edges and coincident diagonals.
const shiftX=.413389,shiftZ=.628177
const knob={samples:0,outside:0,maxRadius:0,depth:0}
const cache=new Map()
const step=Number(process.argv[3]??1)
function sample(key,m,fracX,fracZ) {
  const values=shapes.get(key)
  if(!values)throw Error('Missing solid '+key)
  const code=[key,...m,fracX,fracZ].join('/')
  const cached=cache.get(code)
  if(cached)return cached
  const mesh=new Float64Array(values.length)
  let x0=1e6,x1=-1e6,y0=1e6,y1=-1e6,z0=1e6,z1=-1e6
  for(let i=0;i<values.length;i+=3) {
    const u=values[i],v=values[i+1],w=values[i+2]
    const x=(m[0]*u+m[1]*v+m[2]*w+fracX)/step
    const y=m[3]*u+m[4]*v+m[5]*w
    const z=(m[6]*u+m[7]*v+m[8]*w+fracZ)/step
    x0=Math.min(x,x0);x1=Math.max(x,x1)
    y0=Math.min(y,y0);y1=Math.max(y,y1)
    z0=Math.min(z,z0);z1=Math.max(z,z1)
    mesh.set([x,y,z],i)
  }
  x0=Math.floor(x0);x1=Math.ceil(x1)
  z0=Math.floor(z0);z1=Math.ceil(z1)
  const dx=x1-x0,dz=z1-z0
  const rows=new Array(dx*dz)
  for(let i=0;i<mesh.length;i+=9) {
    const ax=mesh[i],ay=mesh[i+1],az=mesh[i+2]
    const bx=mesh[i+3],by=mesh[i+4],bz=mesh[i+5]
    const cx=mesh[i+6],cy=mesh[i+7],cz=mesh[i+8]
    const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
    if(Math.abs(det)<.000001)continue
    for(let z=Math.floor(Math.min(az,bz,cz));z<Math.max(az,bz,cz);z++) {
      for(let x=Math.floor(Math.min(ax,bx,cx));x<Math.max(ax,bx,cx);x++) {
        const vx=x+shiftX-ax,vz=z+shiftZ-az
        const u=(vx*(cz-az)-vz*(cx-ax))/det
        const v=((bx-ax)*vz-(bz-az)*vx)/det
        if(u<0||v<0||u+v>1)continue
        const k=(z-z0)*dx+x-x0
        const ray=rows[k]??(rows[k]=[])
        ray.push([ay+u*(by-ay)+v*(cy-ay),Math.sign(det)])
      }
    }
  }
  let broken=0
  for(let k=0;k<rows.length;k++){
    const hits=rows[k]
    if(!hits)continue
    const segments=[]
    hits.sort((a,b)=>a[0]-b[0])
    // A solid stud's top and the supporting brick's top are both front
    // faces on an inward ray. Keep the first entry and the last exit.
    if(hits[0][1]!==1||hits.at(-1)[1]!==-1){broken++;rows[k]=null;continue}
    let inside=false
    for(const [y,side] of hits) {
      if(side===1&&!inside)segments.push(y)
      if(side===-1){
        if(inside)segments.push(y)
        else segments[segments.length-1]=y
      }
      inside=side===1
    }
    rows[k]=segments
  }
  const shape={x0,x1,y0,y1,z0,z1,dx,rows,broken}
  cache.set(code,shape)
  return shape
}
const parts=[]
let id,owner
for(const line of readFileSync(name,'utf8').trim().split(/\r?\n/)){
  const fields=line.split(' ')
  if(line.startsWith('0 !BRICKYARD ')){id=fields[2];owner=Number(fields[3])}
  if(fields[0]!=='1')continue
  const [x,y,z,...m]=fields.slice(2,14).map(Number)
  const ref=fields[14]
  const u=Math.floor(x/step),v=Math.floor(z/step)
  const s=sample(ref,m,+(x-u*step).toFixed(5),+(z-v*step).toFixed(5))
  parts.push({id,owner,ref,x,y,z,s,l:u+s.x0,r:u+s.x1,t:v+s.z0,b:v+s.z1})
}
let matches=0,candidates=0,broken=0,rays=0
const examples=new Map()
for(const [i,a] of parts.entries()){
  broken+=a.s.broken;rays+=a.s.rows.length
  for(let j=0;j<i;j++){
    const b=parts[j]
    const y0=Math.max(a.y+a.s.y0,b.y+b.s.y0),y1=Math.min(a.y+a.s.y1,b.y+b.s.y1)
    if(y1-y0<tol)continue
    const l=Math.max(a.l,b.l),r=Math.min(a.r,b.r)
    const t=Math.max(a.t,b.t),end=Math.min(a.b,b.b)
    if(l>=r||t>=end)continue
    candidates++
    let samples=0,worst=0,total=0
    for(let z=t;z<end;z++)for(let x=l;x<r;x++){
      const av=a.s.rows[(z-a.t)*a.s.dx+(x-a.l)]
      if(!av)continue
      const bv=b.s.rows[(z-b.t)*b.s.dx+(x-b.l)]
      if(!bv)continue
      for(let m=0;m<av.length;m+=2)for(let n=0;n<bv.length;n+=2){
        const dist=Math.min(av[m+1]+a.y,bv[n+1]+b.y)-Math.max(av[m]+a.y,bv[n]+b.y)
        if(dist>tol){
          samples++;worst=Math.max(worst,dist);total+=dist*step*step
          // Identify which contacts under a 2577 fall within the nominal
          // stud cylinders. This is diagnostic only. Keep the raw hits.
          const upper=a.y<b.y?a:b,lower=upper===a?b:a
          if(upper.ref==='2577.dat'&&upper.y+24===lower.y){
            const dx=(x+shiftX)*step,dz=(z+shiftZ)*step
            const r=Math.hypot(dx-20*Math.floor(dx/20)-10,dz-20*Math.floor(dz/20)-10)
            const top=Math.max(av[m]+a.y,bv[n]+b.y)
            const bottom=top+dist
            knob.samples++
            knob.maxRadius=Math.max(knob.maxRadius,r)
            knob.depth=Math.max(knob.depth,lower.y-top)
            if(r>6.001||top<lower.y-4.001||bottom>lower.y+.001)knob.outside++
          }
        }
      }
    }
    if(samples===0)continue
    matches++
    const label=(a.owner===b.owner?'kit ':'    ')+[a.ref.slice(0,-4),b.ref.slice(0,-4)].sort().join(' x ')
    let info=examples.get(label)
    if(!info)examples.set(label,info={label,n:0,total:0,worst:0,max:0,eg:'',owners:[]})
    info.n++
    info.total+=total
    info.worst=Math.max(info.worst,worst)
    info.owners.push([a.owner,b.owner])
    if(total>info.max){info.max=total;info.eg=`#${a.owner} ${a.ref} vs #${b.owner} ${b.ref}`}
  }
}
console.log(parts.length,'meshes,',candidates,'pairs close,',matches,'nominal overlaps,',broken,'of',rays,'bounding box samples skipped for open or inconsistent surfaces')
if(knob.samples)console.log('Under 2577:',knob.samples,'contacts,',knob.outside,'outside nominal studs, max radius',knob.maxRadius.toFixed(3),'depth',knob.depth.toFixed(3),'LDraw units')
for(const line of [...examples.values()].sort((a,b)=>b.max-a.max)) {
  const {n,label,worst,max,eg}=line
  console.log(label.padEnd(27),String(n).padStart(3),worst.toFixed(2),max.toFixed(1),eg)
  if(process.env.PAIRS&&label.includes(process.env.PAIRS))console.log(JSON.stringify(line.owners))
}
