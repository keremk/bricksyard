import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makeBatch,type Assembly } from './batch.ts'
import type { Molds } from './molds.ts'
import { studio } from './photographer.ts'
import { kitStep } from '../build/kits.ts'
import type { Item } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'

// A separate scene shares the catalog camera's light cards and WebGL context.
// This keeps detailed undersides and joints out of the main instanced model.
export function turntable(molds:Molds,i:Item,host:HTMLElement) {
  const booth=studio(molds),renderer=booth.renderer
  const scene=new T.Scene()
  scene.environment=booth.scene.environment
  scene.environmentIntensity=.58
  scene.environmentRotation.y=1.2
  for(const light of booth.scene.children)if(light instanceof T.Light)scene.add(light.clone())
  const low=new T.DirectionalLight(0xfff3e5,1.7)
  low.position.set(-4,-9,4)
  scene.add(low)
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,2600)
  const canvas=renderer.domElement
  canvas.setAttribute('aria-label','Part view. Drag to turn or scroll to zoom.')
  host.replaceChildren(canvas)
  const orbit=new OrbitControls(camera,canvas)
  orbit.enablePan=false
  orbit.rotateSpeed=.82
  orbit.minZoom=.42
  orbit.maxZoom=3
  const blue=new T.Color(0xafc3d6)
  const parts=[{item:i.id,id:1,x:0,y:0,z:0,r:0,stage:0}]
  let active:Assembly|undefined,prior:Assembly|undefined
  let scale=1,under=false,side=false,multiple=false
  const draw=()=>renderer.render(scene,camera)
  const size=()=>{
    if(!host.clientWidth||!host.clientHeight)return
    const ratio=host.clientWidth/host.clientHeight
    const pixel=Math.min(2,Math.max(1.5,devicePixelRatio))
    renderer.setSize(Math.floor(host.clientWidth*pixel),Math.floor(host.clientHeight*pixel),false)
    const v=scale/Math.min(1,ratio)
    Object.assign(camera,{top:v,bottom:-v,left:-v*ratio,right:v*ratio})
    camera.updateProjectionMatrix()
    draw()
  }
  const resize=new ResizeObserver(size)
  resize.observe(host)
  const reset=()=>{
    const dir=multiple?[.85,1.1,1.5]:i.kind==='figure'?[.36,.32,1]:side?[1.85,1.14,1.2]:i.kind==='bridge'?[.78,under?-1.5:1.75,1.57]:[.86,.74,1.4]
    camera.position.copy(orbit.target).addScaledVector(new T.Vector3(...dir).normalize(),multiple?1100:80)
    camera.zoom=1
    orbit.update()
    size()
  }
  const show=(index:number,lift=0,frame=true)=>{
    multiple=false
    active?.dispose()
    prior?.dispose()
    const info=index>=0?kitStep(i,index):undefined
    under=!!info?.underside
    side=i.kind==='bridge'&&!!info?.added.has(37)
    active=makeBatch(molds,parts,lift,undefined,n=>!info||info.added.has(n))
    scene.add(active.group)
    const box=new T.Box3().setFromObject(active.group)
    if(info?.previous.size){
      prior=makeBatch(molds,parts,lift,undefined,n=>info.previous.has(n))
      prior.tint(1,blue,side?.18:.36)
      scene.add(prior.group)
      box.expandByObject(prior.group)
    }else prior=undefined
    if(!frame){draw();return}
    const span=box.getSize(new T.Vector3())
    box.getCenter(orbit.target)
    scale=span.length()*(i.kind==='figure'?.55:i.kind==='bridge'?.545:.56)
    reset()
  }
  const array=(pieces:Piece[])=>{
    const direction=camera.position.clone().sub(orbit.target).normalize()
    active?.dispose()
    prior?.dispose()
    prior=undefined
    active=makeBatch(molds,pieces)
    scene.add(active.group)
    const box=new T.Box3().setFromObject(active.group)
    box.getCenter(orbit.target)
    scale=box.getSize(new T.Vector3()).length()*.547
    if(!multiple){
      multiple=true
      reset()
    }else{
      camera.position.copy(orbit.target).addScaledVector(direction,1100)
      orbit.update()
      size()
    }
  }
  orbit.addEventListener('change',draw)
  const dispose=()=>{
    orbit.removeEventListener('change',draw)
    orbit.dispose()
    resize.disconnect()
    active?.dispose()
    prior?.dispose()
    canvas.remove()
  }
  return {show,array,reset,dispose}
}
