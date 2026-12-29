import * as T from 'three'
import { hinge,item,partById,size,type Item } from '../catalog/parts.ts'
import { pitch,type Piece } from '../project/format.ts'
import type { Molds } from './molds.ts'
import { prints,type Stamp } from './people.ts'
import { layout } from '../parts/layout.ts'

export function transform(x:number,y:number,z:number,r=0) {
  return new T.Matrix4().makeRotationY(-r*Math.PI/2).setPosition(x,y,z)
}
export function location(p:Piece) {
  const {w,d}=size(item(p.item),p.r)
  return transform(p.x+w*.5,p.y*pitch,p.z+d*.5,p.r)
}
export type Hidden=(x:number,y:number,z:number)=>boolean
export type ComponentFilter=(index:number)=>boolean
export function assemble(m:Molds,i:Item,emit:Stamp,lift=0,hidden?:Hidden,filter?:ComponentFilter) {
  if(['figure','glass','door','flag'].includes(i.kind)) {
    for(const {part,ref,color,offset:[x,y,z],matrix:a} of layout(i)){
      const component=i.components.indexOf(part)
      if(filter&&!filter(component))continue
      // The LDraw coordinate system has inverted Y and Z axes.
      emit(m.raw(ref),color,new T.Matrix4().set(
        a[0],-a[1],-a[2],x/20, -a[3],a[4],a[5],-y/20,
        -a[6],a[7],a[8],-z/20, 0,0,0,1),undefined,component)
    }
    if(i.kind==='figure')prints(i,emit,filter)
  }else if(i.kind==='bridge'){
    const around=transform(0,5.75*pitch,-3)
      .multiply(new T.Matrix4().makeRotationX(-lift*Math.PI/2))
      .multiply(transform(0,-5.75*pitch,3))
    for(const [index,piece] of hinge.entries()) {
      if(filter&&!filter(index))continue
      const t=transform(piece.x-4,piece.y*pitch,piece.z-6,piece.r)
      if(piece.moving)t.premultiply(around)
      if(partById(piece.id).ref==='3707')emit(m.raw('3707'),0,t,undefined,index)
      else assemble(m,item(piece.id),(g,c,a)=>emit(g,c,new T.Matrix4().multiplyMatrices(t,a),undefined,index),0,undefined,filter)
    }
  }else{
    if(filter&&['brick','plate','tile'].includes(i.kind)) {
      emit(m.raw(i.code),i.color,transform(0,i.h*pitch,0))
      return
    }
    emit(m.body(i),i.color,new T.Matrix4())
    if(i.kind==='plate'||i.kind==='brick'){
      for(let x=0;x<i.w;x++)for(let z=0;z<i.d;z++){
        const dx=x-i.w*.5+.5, dz=z-i.d*.5+.5
        if(!hidden?.(dx,i.h,dz))emit(m.stud,i.color,transform(dx,i.h*pitch-.009,dz))
      }
    }
  }
}
