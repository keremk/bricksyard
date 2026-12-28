import * as T from 'three'
import { studio } from '../render/photographer.ts'
import { makeBatch,type Assembly } from '../render/batch.ts'
import type { Molds } from '../render/molds.ts'
import { item, type Item } from '../catalog/parts.ts'
import { kitStep } from '../build/kits.ts'
import type { Piece } from '../project/format.ts'

// Reuse the catalog lighting and offscreen WebGL context. Only the parts
// receiving these pieces appear in gray. Omitting other geometry prevents
// a finished tower from blocking a step inside its courtyard.
export function illustrator(molds:Molds){
  const photo=studio(molds)
  const {scene,renderer}=photo
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,3500)
  const lightGray=new T.Color('#a7d2ef')
  const sheet=document.createElement('canvas')
  const context=sheet.getContext('2d')!
  const crop=new T.Box3()
  const transform=new T.Matrix4(),bounds=new T.Box3()
  function frame(active:Assembly,old:Assembly|undefined,dir:number[],w:number,h:number,all=false,small=false){
    try{
      scene.add(active.group)
      if(old){scene.add(old.group)}
      renderer.setSize(w,h,false)
      camera.position.set(...dir as [number,number,number]).normalize().multiplyScalar(1450)
      camera.lookAt(0,0,0)
      camera.updateMatrixWorld()
      crop.makeEmpty()
      for(const model of all&&old?[active,old]:[active]){
        for(const mesh of model.meshes){
          const geometry=mesh.geometry
          if(!geometry.boundingBox)geometry.computeBoundingBox()
          for(let index=0;index<mesh.count;index++){
            mesh.getMatrixAt(index,transform)
            transform.premultiply(camera.matrixWorldInverse)
            bounds.copy(geometry.boundingBox!).applyMatrix4(transform)
            crop.union(bounds)
          }
        }
      }
      const center=crop.getCenter(new T.Vector3())
      const span=crop.getSize(new T.Vector3())
      const scale=Math.max(span.x/w,span.y/h)*(old&&!all?1.29:1.07)*.5
      Object.assign(camera,{left:center.x-w*scale,right:center.x+w*scale,top:center.y+h*scale,bottom:center.y-h*scale})
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      if(small)return renderer.domElement.toDataURL('image/webp',.94)
      // Opaque photos embed directly in a PDF without a second alpha image.
      sheet.width=w;sheet.height=h
      context.fillStyle=all?'#ffffff':'#f3f6f8'
      context.fillRect(0,0,w,h)
      context.drawImage(renderer.domElement,0,0)
      return sheet.toDataURL('image/jpeg',.945)
    }finally{
      active.dispose()
      old?.dispose()
    }
  }
  const cover=(pieces:Piece[])=>frame(makeBatch(molds,pieces),undefined,[.68,.78,1.22],1460,972)
  function step(now:Piece[],previous:Piece[]){
    const active=makeBatch(molds,now)
    const old=previous.length?makeBatch(molds,previous):undefined
    if(old)for(const p of previous)old.tint(p.id,lightGray,.91)
    return frame(active,old,[.57,1.6,1],1040,597)
  }
  function kit(part:Item,index:number){
    const stage=kitStep(part,index)
    const p={id:1,item:part.id,x:0,z:0,y:0,r:0,stage:0}
    const active=makeBatch(molds,[p],0,undefined,n=>stage.added.has(n))
    const old=stage.previous.size?makeBatch(molds,[p],0,undefined,n=>stage.previous.has(n)):undefined
    old?.tint(1,lightGray,.62)
    const dir=part.kind==='figure'?[.36,.32,1]:part.kind==='bridge'?
      (stage.added.has(37)?[1.9,.95,1]:[.86,stage.underside?-1.5:1.75,1.25]):[.8,.74,1.4]
    return frame(active,old,dir,755,620,true)
  }
  function thumbnail(p:Piece) {
    // All icons share a fixed camera. Show the actual orientation in the
    // building plan so an asymmetric left wedge cannot be mistaken for a right.
    const def=item(p.item)
    const dir=def.kind==='figure'?[.2,.38,1]:[.44,.95,1.32]
    return frame(makeBatch(molds,[{...p,x:0,z:0,y:0}]),undefined,dir,136,100,false,true)
  }
  return {cover,step,kit,thumbnail}
}
