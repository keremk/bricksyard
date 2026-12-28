import * as T from 'three'
import { makeBatch } from './batch.ts'
import { item,size } from '../catalog/parts.ts'
import { makeWorkshopReflections } from './light.ts'
import { Molds } from './molds.ts'
import type { Piece } from '../project/format.ts'
import { boxOf } from '../build/board.ts'
import { pitch } from '../project/format.ts'
import { sheets,componentCards,columns,pageSize } from '../catalog/pictures.ts'

const w=216,h=160
// The atlas contains the preset figures. Photograph a new combination only
// when needed, and avoid constructing another renderer per thumbnail.
const studios=new WeakMap<Molds,Photographer>()
export function studio(molds:Molds) {
  let photo=studios.get(molds)
  if(!photo){photo=new Photographer(molds);studios.set(molds,photo)}
  return photo
}
export function portraits(molds:Molds){
  const recent=new Map<string,string>()
  return (id:string)=>{
    const old=recent.get(id)
    if(old)return old
    const url=studio(molds).shoot(id).toDataURL('image/webp',.94)
    if(recent.size>=64)recent.delete(recent.keys().next().value!)
    recent.set(id,url)
    return url
  }
}
export class Photographer {
  readonly scene=new T.Scene()
  private eye=new T.OrthographicCamera(-1,1,1,-1,.1,240)
  readonly renderer:T.WebGLRenderer
  private molds:Molds
  constructor(molds:Molds) {
    this.molds=molds
    const render=this.renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    render.setSize(w,h)
    render.toneMapping=T.ACESFilmicToneMapping
    render.toneMappingExposure=1.02
    render.shadowMap.enabled=true
    render.shadowMap.type=T.PCFSoftShadowMap
    const s=this.scene
    s.environment=makeWorkshopReflections(render)
    s.environmentRotation.y=.88
    s.environmentIntensity=.47
    const key=new T.DirectionalLight(0xfff0db,3.54)
    key.position.set(-5,9,3)
    const rim=new T.DirectionalLight(0xdfe9ff,1.4)
    rim.position.set(6,4,-6)
    s.add(key,rim,new T.HemisphereLight(0xfffeff,0xd3c0ad,.92))
  }
  shoot(id:string){
    if(this.renderer.domElement.width!==w||this.renderer.domElement.height!==h)
      this.renderer.setSize(w,h,false)
    const component=componentCards.get(id)
    const def=item(component?.owner??id)
    const obj=makeBatch(this.molds,[{item:def.id,id:1,x:0,y:0,z:0,r:0,stage:0}],0,undefined,
      component?n=>n===component.index:undefined)
    const center=new T.Vector3(def.w/2,def.h*.2+.07,def.d/2)
    const eye=this.eye
    const vertical=def.h*.4>def.w*.95
    const dir=def.kind==='figure'?[.28,.25,1]:[.83,vertical?.54:.92,1.38]
    const normal=new T.Vector3(...dir).normalize()
    eye.position.copy(center).addScaledVector(normal,100)
    eye.lookAt(center)
    eye.updateMatrixWorld()
    const limits=new T.Box3()
    const camera=eye.matrixWorldInverse
    const tmp=new T.Matrix4(),point=new T.Vector3()
    for(const mesh of obj.meshes){
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,tmp)
        tmp.premultiply(camera)
        const pos=mesh.geometry.attributes.position
        for(let i=0;i<pos.count;i++) {
          point.fromBufferAttribute(pos,i).applyMatrix4(tmp)
          limits.expandByPoint(point)
        }
      }
    }
    const mid=limits.getCenter(new T.Vector3())
    const span=limits.getSize(new T.Vector3())
    const padding=def.w*def.d===1&&def.h<=3?.83:1
    const scale=Math.max(span.x/w,span.y/h)/(padding*.86)
    Object.assign(eye,{left:mid.x-w*scale*.5,right:mid.x+w*scale*.5,top:mid.y+h*scale*.5,bottom:mid.y-h*scale*.5})
    eye.updateProjectionMatrix()
    this.scene.add(obj.group)
    this.renderer.render(this.scene,this.eye)
    obj.dispose()
    return this.renderer.domElement
  }
  group(pieces:Piece[],spread=0){
    this.renderer.setSize(w,h)
    const box=boxOf(pieces)
    // Separate parts on the instruction card only, keeping the stud grid
    // and the physical placement coordinates intact on the workbench.
    const obj=makeBatch(this.molds,spread?pieces.map(p=>{
      const {w,d}=size(item(p.item),p.r)
      return {...p,x:p.x+(p.x+w/2-box.x)*spread,z:p.z+(p.z+d/2-box.z)*spread}
    }):pieces)
    const min=pieces.reduce((v,p)=>Math.min(v,p.y),Infinity)
    const center=new T.Vector3(box.x,(box.h+min)*pitch*.5,box.z)
    const eye=new T.OrthographicCamera(-1,1,1,-1,.1,2400)
    const dir=new T.Vector3(.65,.94,1.25).normalize()
    eye.position.copy(center).addScaledVector(dir,1100)
    eye.lookAt(center)
    eye.updateMatrixWorld()
    const span=new T.Box3(),part=new T.Box3(),matrix=new T.Matrix4()
    for(const mesh of obj.meshes){
      const shape=mesh.geometry
      if(!shape.boundingBox)shape.computeBoundingBox()
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix)
        matrix.premultiply(eye.matrixWorldInverse)
        part.copy(shape.boundingBox!).applyMatrix4(matrix)
        span.union(part)
      }
    }
    const bounds=span.getSize(new T.Vector3()),mid=span.getCenter(new T.Vector3())
    const scale=Math.max(bounds.x/w,bounds.y/h)*.535
    Object.assign(eye,{left:mid.x-w*scale,right:mid.x+w*scale,top:mid.y+h*scale,bottom:mid.y-h*scale})
    eye.updateProjectionMatrix()
    this.scene.add(obj.group)
    try{
      this.renderer.render(this.scene,eye)
      return this.renderer.domElement.toDataURL('image/webp',.94)
    }finally{obj.dispose()}
  }
  atlas(index:number) {
    const canvas=document.createElement('canvas')
    canvas.width=w*columns;canvas.height=h*columns
    const ctx=canvas.getContext('2d')!
    const start=index*pageSize
    for(const [j,id] of sheets.slice(start,start+pageSize).entries()){
      const card=this.shoot(id)
      ctx.drawImage(card,w*(j%columns),h*Math.floor(j/columns))
    }
    return canvas.toDataURL('image/webp',.94).split(',')[1]
  }
}
