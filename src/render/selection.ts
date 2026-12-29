import * as T from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { bounds,item } from '../catalog/parts.ts'
import { pitch,type Piece } from '../project/format.ts'
import type { Navigation } from './navigation.ts'

// Frame each use of an element. The part keeps its own color, so the frame
// has to stand out by itself. One draw covers thousands of uses.
const frame=new LineMaterial({color:0xff6a13,linewidth:2.6})
export function outlines(boxes:T.Box3[]){
  const edges=new T.Box3Helper(new T.Box3()).geometry
  const index=edges.index!,vertices=edges.getAttribute('position')
  const positions=new Float32Array(boxes.length*index.count*3)
  let n=0
  for(const {min,max} of boxes)for(let k=0;k<index.count;k++){
    const i=index.getX(k)
    positions[n++]=vertices.getX(i)<0?min.x:max.x
    positions[n++]=vertices.getY(i)<0?min.y:max.y
    positions[n++]=vertices.getZ(i)<0?min.z:max.z
  }
  edges.dispose()
  return new LineSegments2(new LineSegmentsGeometry().setPositions(positions),frame)
}

type Obstacle={id:number;box:T.Box3}
type Probe=(ray:T.Ray,distanceSq:number,blocked:Set<number>)=>void

// For repeated parts, skip whole regions outside the line of sight instead
// of checking every brick against every selected copy.
function sightLines(blocks:Obstacle[]):Probe{
  const point=new T.Vector3()
  function crosses(box:T.Box3,ray:T.Ray,distanceSq:number){
    return box.containsPoint(ray.origin)||!!ray.intersectBox(box,point)&&point.distanceToSquared(ray.origin)<distanceSq
  }
  if(blocks.length<=16)return (ray,distance,blocked)=>{
    for(const {box,id} of blocks)if(crosses(box,ray,distance))blocked.add(id)
  }
  const region=new T.Box3()
  for(const block of blocks)region.union(block.box)
  const {x,y,z}=region.getSize(point)
  const axis=x>=y&&x>=z?'x':y>=z?'y':'z'
  blocks.sort((a,b)=>a.box.min[axis]-b.box.min[axis])
  const middle=Math.floor(blocks.length/2)
  const left=sightLines(blocks.slice(0,middle)),right=sightLines(blocks.slice(middle))
  return (ray,distance,blocked)=>{
    if(!crosses(region,ray,distance))return
    left(ray,distance,blocked)
    right(ray,distance,blocked)
  }
}

// Start a figure from its front. If a wall or roof intervenes, try looking
// from higher up or another side before cutting away obstructing pieces.
// Close enough to see one tile, far enough to tell where in the set it is.
const nearest=40
export function frameSelection(nav:Navigation,pieces:Piece[],hits:Piece[],boxes:T.Box3[]){
  const owners=new Set(hits.map(p=>p.id))
  const obstacles=pieces.filter(p=>!owners.has(p.id)).map(p=>{
    const {w,d,h}=bounds(p)
    const box=new T.Box3(new T.Vector3(p.x,p.y*pitch,p.z),new T.Vector3(p.x+w,(p.y+h)*pitch+.16,p.z+d))
    return {box,id:p.id}
  })
  const probe=sightLines(obstacles)
  const centers=boxes.map(box=>box.getCenter(new T.Vector3()))
  const ray=new T.Ray()
  const figure=hits.length===1&&item(hits[0].item).kind==='figure'
  const front=figure?-90*hits[0].r:nav.controls.getAzimuthalAngle()*180/Math.PI
  const views:('current'|[number,number])[]=figure?[[front+20,22],[front-20,28]]:['current']
  for(const angle of [42,62])for(const offset of [0,45,-45,90,-90,180])views.push([front+offset,angle])
  views.push([front,82])
  let hidden:Set<number>|undefined
  let chosen=views[0]
  for(const view of views){
    ray.origin.copy(nav.frame(hits,view,nearest).eye)
    const blocked=new Set<number>()
    for(const center of centers){
      ray.lookAt(center)
      probe(ray,ray.origin.distanceToSquared(center),blocked)
      if(hidden&&blocked.size>=hidden.size)break
    }
    if(!hidden||blocked.size<hidden.size){
      chosen=view
      hidden=blocked
    }
    if(!blocked.size)break
  }
  nav.fit(hits,chosen,nearest)
  return hidden!
}
