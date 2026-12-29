import * as T from 'three'
import { Board } from '../build/board.ts'
import { item, finish, isClear, illuminates } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'
import { assemble, location,type ComponentFilter } from './assembly.ts'
import { coating } from './finishes.ts'
import type { Molds } from './molds.ts'

const solid=coating(.315,.045)
const course=coating(.285,.04,true)
const metal=coating(.268,.49)
const glass=coating(.154,.06)
glass.transparent=true
glass.opacity=.69
// A single clear pane admits more light than a stack of molded transparent
// bricks. Preserve the visibility of the interior and the evening light field.
const pane=coating(.13,.04)
pane.transparent=true
pane.opacity=.23
pane.color.setHex(0xb9cfd9)
const glow=coating(.18,.05)
glow.transparent=true
glow.opacity=.78
glow.emissive.set(0xff9827)
glow.emissiveIntensity=.08
const tints=new Map<number,T.Color>()
export function plastic(c:number) {
  let color=tints.get(c)
  if(!color){
    color=new T.Color(finish(c))
    tints.set(c,color)
  }
  return color
}
export function darken(dusk:boolean){
  glow.emissiveIntensity=dusk?2.45:.08
}
interface Entry {
  owner:number
  component:number
  element:string
  matrix:T.Matrix4
  color:T.Color
}
interface Batch {
  g:T.BufferGeometry
  material:T.Material
  entries:Entry[]
}
interface Instance extends Entry {
  mesh:T.InstancedMesh
  index:number
}
function material(c:number,lit:boolean){
  return lit?glow:isClear(c)?glass:[80,179,297].includes(c)?metal:solid
}
export function makeBatch(molds:Molds,pieces:Piece[],lift=0,override?:T.Material,filter?:ComponentFilter,step=-1) {
  const batches=new Map<string,Batch>()
  // The current step can temporarily be lifted off the previous one.
  const board=pieces.length>1?new Board(step>0?pieces.filter(p=>p.stage<step):pieces):null
  const pnt=new T.Vector3()
  for(const p of pieces) {
    const base=location(p)
    const def=item(p.item)
    const lit=!filter&&def.kind!=='glass'&&illuminates(def,p.lit)
    const hidden=board?(x:number,h:number,z:number)=>{
      pnt.set(x,0,z).applyMatrix4(base)
      return board.covered(Math.floor(pnt.x),Math.floor(pnt.z),p.y+h)
    }:undefined
    assemble(molds,def,(g,c,t,mat,component=0)=>{
      const m=override??mat??(def.kind==='quarter'?course:def.kind==='glass'&&c===47?pane:material(c,lit))
      const key=g.id+'/'+m.uuid
      let batch=batches.get(key)
      if(!batch)batches.set(key,batch={g,material:m,entries:[]})
      const matrix=new T.Matrix4().multiplyMatrices(base,t)
      const color=plastic(override?15:c)
      const variation=!override&&(c===71||c===72)&&!mat
      const light=variation?color.clone().multiplyScalar(1+Math.sin(p.id*4.538)*.057):color
      batch.entries.push({owner:p.id,component,element:def.components[component].id,matrix,color:light})
    },lift,hidden,filter)
  }
  const group=new T.Group()
  const lookup=new Map<number,Instance[]>()
  const meshes:T.InstancedMesh[]=[]
  for(const {g,material,entries} of batches.values()) {
    const mesh=new T.InstancedMesh(g,material,entries.length)
    mesh.userData.owners=entries.map(e=>e.owner)
    mesh.castShadow=mesh.receiveShadow=!override
    for(const [index,entry] of entries.entries()) {
      mesh.setMatrixAt(index,entry.matrix)
      mesh.setColorAt(index,entry.color)
      let refs=lookup.get(entry.owner)
      if(!refs)lookup.set(entry.owner,refs=[])
      refs.push({...entry,mesh,index})
    }
    meshes.push(mesh)
    group.add(mesh)
  }
  function tint(id:number,color?:T.Color,strength=.5,element?:string) {
    for(const inst of lookup.get(id)??[]){
      if(element&&inst.element!==element)continue
      const c=color?inst.color.clone().lerp(color,strength):inst.color
      inst.mesh.setColorAt(inst.index,c)
      inst.mesh.instanceColor!.needsUpdate=true
    }
  }
  // Use the very same instances as picking and tinting. A torso has several
  // meshes, whereas two identical plates in a drawbridge are separate uses.
  function componentBoxes(id:number,element:string){
    const boxes=new Map<number,T.Box3>()
    const transformed=new T.Box3()
    for(const inst of lookup.get(id)??[]){
      if(inst.element!==element)continue
      const geometry=inst.mesh.geometry
      if(!geometry.boundingBox)geometry.computeBoundingBox()
      let box=boxes.get(inst.component)
      if(!box)boxes.set(inst.component,box=new T.Box3())
      box.union(transformed.copy(geometry.boundingBox!).applyMatrix4(inst.matrix))
    }
    return [...boxes.values()]
  }
  const moved=new T.Matrix4(),hidden=new T.Matrix4().makeScale(0,0,0)
  function height(id:number,dy:number|null){
    for(const {matrix,mesh,index} of lookup.get(id)??[]){
      moved.copy(matrix)
      if(dy)moved.elements[13]+=dy
      mesh.setMatrixAt(index,dy===null?hidden:moved)
      mesh.instanceMatrix.needsUpdate=true
      mesh.boundingSphere=null
    }
  }
  function dispose() {
    group.removeFromParent()
    for(const mesh of meshes)mesh.dispose()
  }
  return {group,meshes,dispose,tint,height,componentBoxes}
}
export type Assembly=ReturnType<typeof makeBatch>
