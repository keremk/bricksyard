import { asset } from '../assets.ts'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Item } from '../catalog/parts.ts'
import { pitch } from '../project/format.ts'

// Rectangular parts use analytic beveled solids. Shaped parts use triangulated
// LDraw geometry, in hundredths of an LDU. Keep the original origins for joints.
export class Molds {
  private assets=new Map<string,T.BufferGeometry>()
  private bodies=new Map<string,T.BufferGeometry>()
  private details?:Promise<this>
  readonly stud=stud()
  full(){
    return this.details??=this.ready('inspect.bin').catch(e=>{this.details=undefined;throw e})
  }
  async ready(filename='molds.bin'){
    const file=await fetch(asset(filename))
    if(!file.ok)throw Error('Missing part library')
    const data=await file.arrayBuffer()
    const v=new DataView(data)
    const decoder=new TextDecoder()
    let p=4
    for(let i=0;i<v.getUint32(0,true);i++){
      const code=decoder.decode(new Uint8Array(data,p,12)).replace(/\0/g,'')
      const count=v.getUint32(p+12,true), length=v.getUint32(p+16,true)
      const pos=new Float32Array(count*3),normal=new Float32Array(count*3)
      p+=20
      for(let j=0;j<count;j++){
        for(let k=0;k<3;k++){
          const sign=k===0?1:-1
          pos[j*3+k]=v.getInt16(p+k*2,true)*sign/2000
          normal[j*3+k]=v.getInt8(p+6+k)*sign/127
        }
        p+=10
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.BufferAttribute(pos,3))
      g.setAttribute('normal',new T.BufferAttribute(normal,3))
      g.setIndex(new T.BufferAttribute(new Uint16Array(data,p,length),1))
      p+=length*2
      g.computeBoundingBox()
      g.computeBoundingSphere()
      this.assets.set(code,g)
    }
    return this
  }
  raw(ref:string){
    const g=this.assets.get(ref==='32064a'?'32064c':ref)
    if(!g)throw Error('Missing geometry for '+ref)
    return g
  }
  body(i:Item) {
    const found=this.bodies.get(i.code)
    if(found)return found
    let shape:T.BufferGeometry
    if(i.kind==='brick'||i.kind==='plate'||i.kind==='tile') {
      const t=i.h*pitch
      const gap=i.kind==='tile'?.022:.017
      shape=new RoundedBoxGeometry(i.w-gap,t-.004,i.d-gap,1,i.kind==='tile'?.034:.029)
      shape.translate(0,t/2,0)
    }else{
      shape=this.raw(i.code).clone()
      const box=shape.boundingBox!,mid=box.getCenter(new T.Vector3())
      if(i.kind==='crown')shape.translate(0,pitch,-.5)
      else if(i.kind==='leaf')shape.translate(-.5,pitch,-.5)
      else if(i.kind==='branch')shape.translate(0,pitch,-1.5)
      else if(i.code==='24299'||i.code==='24307')shape.translate(0,pitch,0)
      else shape.translate(-mid.x,-box.min.y,-mid.z)
      // A tiny reveal below every brick keeps courses legible at table scale.
      if(['special','corner','arch','slope','hip','quarter'].includes(i.kind)) {
        const reveal=i.kind==='quarter'?.026:.014
        shape.scale((i.w-reveal)/i.w,1-.004/(i.h*pitch),(i.d-reveal)/i.d)
        shape.translate(0,.002,0)
      }
    }
    this.bodies.set(i.code,shape)
    return shape
  }
}
function stud(){
  const profile=[[0,0],[.297,0],[.298,.146],[.295,.162],[.281,.178],[.26,.184],[0,.184]]
  return new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),16)
}
