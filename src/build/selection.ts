import { Board,boxOf,review } from './board.ts'
import { item, size } from '../catalog/parts.ts'
import { turn,type Piece } from '../project/format.ts'

export interface Selection {
  parts:Piece[]
  ids:Set<number>
  name:string
  width:number
  depth:number
  height:number
  count:number
  x:number
  z:number
  y:number
}
export function collect(pieces:Piece[],name='Selection'):Selection {
  if(!pieces.length)throw Error('Select one or more bricks.')
  const {w,d,x:cx,z:cz,h}=boxOf(pieces)
  const x=cx-w*.5,z=cz-d*.5
  const y=pieces.reduce((v,p)=>Math.min(v,p.y),Infinity)
  const count=pieces.reduce((n,p)=>n+item(p.item).components.length,0)
  return {x,z,y,name,width:w,depth:d,height:h-y,count,
    ids:new Set(pieces.map(p=>p.id)),
    parts:pieces.map(p=>({...p,x:p.x-x,y:p.y-y,z:p.z-z}))}
}
export function rotated(group:Selection,r:number){
  r=turn(r)
  if(!r)return group
  const {width:w,depth:d}=group
  const parts=group.parts.map(p=>{
    const dim=size(item(p.item),p.r)
    const a=w-p.x-dim.w,b=d-p.z-dim.d
    const [x,z]=r===1?[b,p.x]:r===2?[a,b]:[p.z,a]
    return {...p,r:turn(p.r+r),x,z}
  })
  return {...group,parts,width:r%2?d:w,depth:r%2?w:d}
}
export function position(group:Selection,x:number,z:number,y:number) {
  return group.parts.map(p=>({...p,x:p.x+x,z:p.z+z,y:p.y+y}))
}
export function rotateInPlace(g:Selection) {
  const b=rotated(g,1)
  return position(b,g.x+Math.trunc((g.width-b.width)*.5),g.z+Math.trunc((g.depth-b.depth)*.5),g.y)
}
export function restingOn(g:Selection,board:Board,x:number,z:number,layer=Infinity){
  let y=0
  for(const p of g.parts)y=Math.max(y,board.floor(item(p.item),p.r,p.x+x,p.z+z,layer)-p.y)
  return y
}
export function standalone(g:Selection){
  return review({pieces:g.parts}).issues.length===0
}
// A copied group carries complete internal connections. Recheck the contacts
// at its base and all external intrusions at each preview, then revalidate
// the entire set in the edit transaction.
export function preview(g:Selection,board:Board,x:number,z:number,y:number){
  for(const p of position(g,x,z,y)){
    const c=board.inspect({...p,id:-p.id})
    if(!c.error||p.y!==y&&c.error.startsWith('Needs'))continue
    return c.error
  }
  return ''
}
