import * as T from 'three'
import { pitch,type Piece } from '../project/format.ts'
import type { Board } from '../build/board.ts'
import type { Stage } from './stage.ts'

// One draw for the illuminated connections on a landing surface. The outline
// sits just above the studs, or directly on the table for the first layer.
export function landing(stage:Stage,board:Board,pieces:Piece[]){
  const points=pieces.map(p=>board.anchors(p))
  const ring=new T.RingGeometry(.265,.41,32)
  ring.rotateX(-Math.PI/2)
  const ink=new T.MeshBasicMaterial({color:0xff570e,side:T.DoubleSide,toneMapped:false})
  const marks=new T.InstancedMesh(ring,ink,Math.max(...points.map(a=>a.length),1))
  const tmp=new T.Matrix4()
  marks.visible=false
  stage.scene.add(marks)
  let current=-1
  function pose(index:number,height:number){
    if(index!==current){
      for(const [j,p] of pieces.entries())stage.instructionPose(p.id,j<=index?0:null)
      current=index
      marks.count=points[index]?.length??0
      for(const [i,p] of (points[index]??[]).entries())
        marks.setMatrixAt(i,tmp.makeTranslation(p.x,p.y*pitch+(p.y?.212:.018),p.z))
      marks.instanceMatrix.needsUpdate=true
      marks.boundingSphere=null
    }
    const next=pieces[index]
    marks.visible=!!next&&height>.21
    if(next)stage.instructionPose(next.id,height)
    stage.request(height>0)
  }
  return {
    pose,
    dispose:()=>{
      marks.removeFromParent()
      ring.dispose()
      ink.dispose()
      marks.dispose()
      for(const p of pieces)stage.instructionPose(p.id,0)
      stage.request()
    }
  }
}
