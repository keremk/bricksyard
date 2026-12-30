import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { boxOf } from '../build/board.ts'
import { bounds } from '../catalog/parts.ts'
import { clamp } from '../math.ts'
import { pitch,type Piece,type Shot } from '../project/format.ts'

export const views={
  home:[32,30], build:[24,62], top:[0,89.999], front:[0,9], right:[90,11], left:[-90,11], back:[180,11],
} as const
export type View=keyof typeof views
type Angle=View|'current'|[number,number]
type Volume={x:number;z:number;y:number;w:number;d:number;h:number}
const rad=Math.PI/180
export class Navigation {
  camera=new T.PerspectiveCamera(26,1,.1,2200)
  controls:OrbitControls
  homeDistance=80
  showcase?:HTMLElement
  // Whether a view someone chose also survives a new window size
  steady=false
  touched=false
  private framed=false
  private onChange:()=>void
  constructor(canvas:HTMLCanvasElement,onChange:()=>void){
    this.onChange=onChange
    const cam=this.camera
    cam.position.set(1,1,1)
    const control=this.controls=new OrbitControls(cam,canvas)
    control.enableDamping=false
    control.minDistance=4
    control.maxDistance=5500
    control.maxPolarAngle=Math.PI*.48
    control.rotateSpeed=.75
    control.panSpeed=1
    control.zoomSpeed=1.1
    control.zoomToCursor=true
    control.addEventListener('change',()=>{
      if(!this.framed)this.touched=true
      cam.near=clamp(control.getDistance()*.017,.055,12)
      cam.far=Math.max(1600,control.getDistance()*3)
      cam.updateProjectionMatrix()
      this.onChange()
    })
  }
  get zoom(){return Math.round(100*this.homeDistance/this.controls.getDistance())}
  go(shot:Shot) {
    this.controls.target.set(...shot.center)
    this.camera.position.set(...shot.offset).add(this.controls.target)
    this.controls.update()
  }
  save(name:string):Shot {
    const center=this.controls.target
    return {name,center:center.toArray(),offset:this.camera.position.clone().sub(center).toArray()}
  }
  magnify(factor:number){
    const c=this.controls
    this.camera.position.sub(c.target).multiplyScalar(1/factor).add(c.target)
    c.update()
  }
  pan(on:boolean){
    this.controls.mouseButtons.LEFT=on?T.MOUSE.PAN:T.MOUSE.ROTATE
    this.controls.touches.ONE=on?T.TOUCH.PAN:T.TOUCH.ROTATE
  }
  fit(pieces:Piece[],view:Angle='home',close:boolean|number=false,volumes?:Volume[]){
    const {target,eye,distance,frame,width,height}=this.frame(pieces,view,close,volumes)
    if(frame&&width&&height){
      this.camera.setViewOffset(width,height,(width-frame.width)/2-frame.x,(height-frame.height)/2-frame.y,width,height)
    }else if(this.camera.view?.enabled)this.camera.clearViewOffset()
    this.controls.target.copy(target)
    this.camera.position.copy(eye)
    this.framed=true
    if(!close)this.homeDistance=distance
    this.touched=!!close||view!=='home'
    this.controls.update()
    this.framed=false
    this.onChange()
  }
  // Score candidate views without moving the orbit controls or redrawing the desk.
  // A number is the nearest a close view may get, to keep the surroundings in it.
  frame(pieces:Piece[],view:Angle,close:boolean|number,volumes?:Volume[]){
    const [az,elev]=Array.isArray(view)?view:view==='current'?[this.controls.getAzimuthalAngle()/rad,90-this.controls.getPolarAngle()/rad]:views[view]
    const b=boxOf(pieces)
    const bottom=pieces.length?pieces.reduce((lo,p)=>Math.min(lo,p.y),Infinity):0
    const target=new T.Vector3(b.x,(bottom+b.h)*pitch*.5,b.z)
    const dir=new T.Vector3().setFromSphericalCoords(1,(90-elev)*rad,az*rad)
    const right=new T.Vector3(Math.cos(az*rad),0,-Math.sin(az*rad))
    const up=new T.Vector3().crossVectors(dir,right)
    const points:T.Vector3[]=[]
    function add(x:number,y:number,z:number,w:number,h:number,d:number){
      const offset=new T.Vector3()
      for(const i of [x,x+w])for(const j of [y,y+h])for(const k of [z,z+d]){
        offset.set(i,j,k).sub(target)
        points.push(new T.Vector3(right.dot(offset),up.dot(offset),dir.dot(offset)))
      }
    }
    for(const piece of pieces){
      const {w,d,h}=bounds(piece)
      add(piece.x,piece.y*pitch,piece.z,w,h*pitch+.16,d)
    }
    for(const v of volumes??[])add(v.x,v.y*pitch,v.z,v.w,v.h*pitch,v.d)
    if(!points.length)add(-12,0,-12,24,1,24)
    const camera=this.camera
    // Leave room for the tool strip and the pieces readout on short screens.
    const height=this.controls.domElement!.clientHeight,width=this.controls.domElement!.clientWidth
    // The full-size camera still draws the same table and shadows behind the
    // start page. Aim the composition at the free area beside or below the copy.
    const frame=this.showcase?.getBoundingClientRect()
    if(frame){
      const canvas=this.controls.domElement!.getBoundingClientRect()
      frame.x-=canvas.x
      frame.y-=canvas.y
    }
    const vertical=frame?Math.max(.15,frame.height/height):clamp(1-158/Math.max(1,height),.54,.816)
    const ky=Math.tan(camera.fov*rad/2)*(close?.62:vertical)
    const kx=Math.tan(camera.fov*rad/2)*camera.aspect*(frame?Math.max(.15,frame.width/width):close?.66:.88)
    let dx=0,dy=0,distance=1
    // Include perspective and the silhouette of the actual set. Tall spires can
    // be off center, and using a single bounding box would waste the foreground.
    for(let i=0;i<8;i++){
      distance=view==='build'?33:close?Number(close===true?10:close):view==='home'?28:4
      for(const p of points)distance=Math.max(distance,p.z+Math.max(Math.abs(p.x-dx)/kx,Math.abs(p.y-dy)/ky))
      let l=Infinity,r=-Infinity,t=-Infinity,bt=Infinity
      for(const p of points){
        const scale=distance/Math.max(.5,distance-p.z)
        const x=(p.x-dx)*scale,y=(p.y-dy)*scale
        l=Math.min(l,x);r=Math.max(r,x);t=Math.max(t,y);bt=Math.min(bt,y)
      }
      dx+=(r+l)*.43
      dy+=(t+bt)*.43
    }
    target.addScaledVector(right,dx).addScaledVector(up,dy)
    return {target,eye:target.clone().addScaledVector(dir,distance),distance,frame,width,height}
  }
}
