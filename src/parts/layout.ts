import { hinge,item,partById,size,type Item,type Element } from '../catalog/parts.ts'
import type { Piece,V } from '../project/format.ts'

// Coordinates in LDraw units, relative to the center of the item's underside.
// 20 units are one stud. Y points down, Z points toward the back of the table.
export interface Detail {
  part:Element
  ref:string
  color:number
  offset:V
  matrix:number[]
  moving?:boolean
}
const basis=[
  [1,0,0,0,1,0,0,0,1],[0,0,1,0,1,0,-1,0,0],
  [-1,0,0,0,1,0,0,0,-1],[0,0,-1,0,1,0,1,0,0],
]
function transform(m:number[],v:V):V {
  const [x,y,z]=v
  return [m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z]
}
function product(a:number[],b:number[]) {
  const m=[]
  for(let i=0;i<9;i+=3)for(let k=0;k<3;k++)m.push(a[i]*b[k]+a[i+1]*b[k+3]+a[i+2]*b[k+6])
  return m
}
function original(def:Item):V {
  const y=-def.h*8
  if(def.code==='30357')return [-20,y,-20]
  if(def.kind==='corner')return [-10,y,-10]
  if(def.kind==='quarter')return [-40,y,40]
  if(def.kind==='slope')return [0,y,10]
  if(def.kind==='hip')return [-10,y,10]
  if(def.kind==='leaf')return [-10,y,10]
  if(def.kind==='branch')return [0,y,30]
  if(def.kind==='crown')return [0,y,10]
  if(['22388','54200','85984'].includes(def.code))return [0,0,0]
  return [0,y,0]
}

const cache=new Map<string,Detail[]>()
export function layout(i:Item) {
  const known=cache.get(i.id)
  if(known)return known
  const out:Detail[]=[]
  const raw=(part:Element,ref:string,offset:V,matrix=basis[0],color=part.color,moving=false)=>{
    out.push({part,ref,color,offset,matrix,moving})
  }
  const [a,b,c,d]=i.components
  if(i.kind==='figure') {
    // The leg pair and printed torso are sold as two elements. Each includes
    // captive plastic parts in the geometry library. Preserve that distinction.
    raw(a,'3815b',[0,-40,0])
    raw(a,'3816c',[0,-28,0])
    raw(a,'3817c',[0,-28,0])
    raw(b,'973',[0,-72,0])
    const knight=b.ref.startsWith('973c30')
    const arm=knight?179:b.ref.startsWith('973c03')?0:b.ref.startsWith('973c22')?4:15
    const hand=knight?179:b.ref.includes('h03')?0:b.ref.includes('h19')?70:14
    for(const s of [-1,1]){
      raw(b,s<0?'3818':'3819',[s*15.552,-63,0],[.985,s*.17,0,-s*.17,.985,0,0,0,1],arm)
      raw(b,'3820',[s*23.6904,-45.226,-9.8982],[.985,s*.1202,-s*.1202,-s*.17,.6964,-.6964,0,.707,.707],hand)
    }
    raw(c,'3626c',[0,-96,0])
    if(d)raw(d,d.ref,[0,-96,0])
  }else if(i.kind==='glass'){
    raw(a,a.ref,[0,-i.h*8,0])
    raw(b,b.ref,[0,-i.h*8,0])
  }else if(i.kind==='door'){
    raw(a,a.ref,[0,-144,0])
    raw(b,b.ref,[-32,-144,5])
  }else if(i.kind==='flag'){
    raw(a,a.ref,[-40,-24,0])
    raw(b,b.ref,[-40,-96,0])
    raw(c,c.ref,[-40,-84,0],basis[1])
    raw(d,d.ref,[-40,-96,0])
  }else if(i.kind==='bridge'){
    for(const q of hinge){
      const el=partById(q.id)
      const axle=el.ref==='3707'
      const top=q.y+(axle?0:item(q.id).h)
      const ref=el.ref==='32064a'?'32064c':el.ref
      raw(el,ref,[(q.x-4)*20,-top*8,(6-q.z)*20],basis[q.r],el.color,q.moving)
    }
  }else{
    raw(a,i.code==='32064a'?'32064c':i.code,original(i))
  }
  cache.set(i.id,out)
  return out
}
export function geometry(p:Piece) {
  const def=item(p.item),{w,d}=size(def,p.r)
  const base=basis[p.r]
  return layout(def).map(g=>{
    const v=transform(base,g.offset)
    v[0]+=(p.x+w*.5)*20
    v[1]-=p.y*8
    v[2]-=(p.z+d*.5)*20
    return {...g,offset:v,matrix:product(base,g.matrix)}
  })
}
