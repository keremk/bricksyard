import type { Piece,Project } from '../project/format.ts'
import { boxOf } from './board.ts'
import { item,shade,size } from '../catalog/parts.ts'
import { plan } from './guide.ts'

// The printed plan and the small guide diagram use the same local datum.
// Translation on the workbench never changes a builder's row numbers.
export function grid(model:Pick<Project,'pieces'>){
  const b=boxOf(model.pieces)
  const left=b.x-b.w*.5,back=b.z-b.d*.5
  const locate=(p:Piece)=>{
    const {w,d}=size(item(p.item),p.r)
    return {col:p.x-left+1,row:p.z-back+1,w,d,plates:p.y,degrees:p.r*90}
  }
  return {left,back,width:b.w,depth:b.d,locate}
}
export type Grid=ReturnType<typeof grid>

const field=(s:string)=>{
  const value=s.replace(/[\x00-\x1f]/g,' ')
  const prefix=/^\s*[=+@-]/.test(value)?"'":''
  return '"'+prefix+value.replaceAll('"','""')+'"'
}
export function placementList(model:Project){
  const lines=['Stage,Step,In step,Placement ID,Part,Color,Column,Row,Base in plates,Width in studs,Depth in studs,Clockwise degrees,Pieces,Element IDs']
  const world=grid(model)
  for(const [j,step] of plan(model).steps.entries())for(const [k,p] of step.pieces.entries()){
    const def=item(p.item)
    const {col,row,plates,w,d,degrees}=world.locate(p)
    const ids=def.components.map(c=>c.id)
    lines.push([field(step.name),j+1,k+1,p.id,field(def.name),field(ids.length>1?'Multiple':shade(def.color)),
      col,row,plates,w,d,degrees,ids.length,field(ids.join(' '))].join(','))
  }
  return lines.join('\r\n')+'\r\n'
}
