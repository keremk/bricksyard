import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Block,Layout } from '../live/design.ts'
import { pitch } from '../project/format.ts'

// These are intentionally plain volumes. No bill of materials, purchase action or
// instructions exist until the individual catalog placements have been checked.
// Over an existing set they are see-through, so that it stays recognizable.
export function massing(layout:Layout,over=false){
  const group=new T.Group()
  const pieces:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
  const volumes:Block[]=[]
  function add(v:Block){
    const {w,d,x,z,y,color}=v,h=v.h*pitch
    volumes.push(v)
    const mesh=(g:T.BufferGeometry,c:string,yOffset:number)=>{
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.52,...(over?{transparent:true,opacity:.42,depthWrite:false}:{})}))
      m.castShadow=m.receiveShadow=!over
      m.position.set(x+w/2,y*pitch+yOffset,z+d/2)
      pieces.push(m);group.add(m)
    }
    const r=Math.min(w,d,h)*.08
    if(v.shape==='round'){
      const geo=new T.CylinderGeometry(.495,.495,h,48)
      geo.scale(w,1,d)
      mesh(geo,color,h/2)
    }else if(v.shape==='gable'){
      const rise=Math.min(d*.34,h*.38)
      const roof=new T.Shape()
      roof.moveTo(-d/2,0);roof.lineTo(d/2,0);roof.lineTo(0,rise);roof.closePath()
      const g=new T.ExtrudeGeometry(roof,{depth:w+.2,bevelEnabled:false})
      g.translate(0,0,-w/2-.1);g.rotateY(Math.PI/2)
      mesh(new RoundedBoxGeometry(w-.04,h-rise,d-.04,2,Math.min(.18,r)),color,(h-rise)/2)
      mesh(g,'#ad4830',h-rise)
    }else mesh(new RoundedBoxGeometry(w-.03,h,d-.03,2,Math.min(.2,r)),color,h/2)
  }
  for(const block of layout.blocks)add(block)
  return {volumes,group,dispose(){
    group.removeFromParent()
    for(const m of pieces){m.geometry.dispose();m.material.dispose()}
  }}
}
