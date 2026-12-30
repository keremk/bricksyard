import * as T from 'three'
import { item,illuminates,size } from '../catalog/parts.ts'
import { boxOf } from '../build/board.ts'
import type { Selection } from '../build/selection.ts'
import { pitch, type Piece, type LightLevel } from '../project/format.ts'
import { Navigation, type View } from './navigation.ts'
import { lens, stillSamples } from './lens.ts'
import { lighting } from './light.ts'
import { darken, makeBatch,type Assembly } from './batch.ts'
import type { Molds } from './molds.ts'
import { windows } from './windows.ts'
import { workSurface } from './table.ts'
import { location } from './assembly.ts'
import { frameSelection,outlines } from './selection.ts'
import type { Ask, Layout } from '../live/design.ts'
import { massing } from './massing.ts'

export interface Hit {
  point:T.Vector3
  piece?:Piece
  normal:T.Vector3
}
const focusColor=new T.Color(0xff9b32)
const hoverColor=new T.Color(0xffdb9f)
const previousColor=new T.Color(0xacc7dd)
const focusFill=.39
const ghost=new T.MeshStandardMaterial({color:0x19bda0,roughness:.36,transparent:true,opacity:.65,depthWrite:false})
const plane=new T.Plane(new T.Vector3(0,1,0),0)
const maxLamps=24
export class Stage {
  renderer:T.WebGLRenderer
  molds:Molds
  scene=new T.Scene()
  nav:Navigation
  light:ReturnType<typeof lighting>
  private table=workSurface(this.scene)
  private shoot:ReturnType<typeof lens>
  private lamps={
    places:Array.from({length:maxLamps},()=>new T.Vector4(0,0,0,0)),
    colors:Array.from({length:maxLamps},()=>new T.Vector3(1,.48,.112))
  }
  private pieces:Piece[]=[]
  private sketch?:ReturnType<typeof massing>
  private parts=new Map<number,Piece>()
  private solid!:Assembly
  private movable?:Assembly
  private preview?:Assembly
  private panes?:T.InstancedMesh
  private previewItem:string|Selection=''
  private ray=new T.Raycaster()
  private selected=new Set<number>()
  private hovered=0
  private ghostBox=new T.Box3Helper(new T.Box3(),0xff7022)
  private lightLevel:LightLevel='day'
  private guide=false
  private frame=0
  private selectedElement?:string
  private fill=focusFill
  private repeatedFrames?:ReturnType<typeof outlines>
  private delay=0
  private settling=0
  private invalidate=true
  private animation=0
  private news:ReadonlySet<number>=new Set()
  private glowing=0
  private angle=0
  private still?:{done:(blob:Blob)=>void;fail:(err:Error)=>void}
  miniature=false
  guideRefit?:()=>void
  raised=false
  changed=()=>{}
  constructor(canvas:HTMLCanvasElement,molds:Molds){
    this.molds=molds
    const renderer=this.renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.info.autoReset=false
    this.nav=new Navigation(canvas,()=>{
      this.request(true)
      this.changed()
    })
    this.light=lighting(this.scene,renderer)
    this.lightAt('day')
    this.ghostBox.visible=false
    this.scene.add(this.ghostBox)
    this.shoot=lens(renderer,this.nav.camera,this.lamps)
    this.resize()
    new ResizeObserver(()=>this.resize()).observe(canvas)
    canvas.addEventListener('webglcontextrestored',()=>{
      this.renderer.shadowMap.needsUpdate=true
      this.request()
    })
  }
  private resize(){
    const canvas=this.renderer.domElement
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(devicePixelRatio,2,Math.sqrt(3300000/(w*h)))
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w,h,false)
    this.nav.camera.aspect=w/h
    this.nav.camera.updateProjectionMatrix()
    if(this.guide&&this.guideRefit)this.guideRefit()
    else if(!this.nav.touched||this.nav.showcase&&!this.nav.steady)this.fit()
    this.request()
  }
  // How large things are drawn, to compare one layout with the next.
  get size(){return this.renderer.domElement.clientHeight/this.nav.controls.getDistance()}
  fit(view:View|'current'='home'){
    this.nav.fit(this.pieces,view,false,this.sketch?.volumes)
  }
  // Sketch a new layout, on its own or over the set that it would change.
  propose(layout:Layout,over:Piece[]=[]){
    this.show(over)
    this.sketch=massing(layout,!!over.length)
    this.scene.add(this.sketch.group)
    const height=Math.max(...layout.blocks.map(v=>v.y+v.h))*pitch
    this.light.frame(new T.Vector3(layout.width/2,height/2,layout.depth/2),Math.hypot(layout.width,layout.depth,height)*.58)
    if(!over.length||!this.nav.touched)this.fit()
    this.request()
  }
  focus(p:Piece) {
    this.nav.fit([p],'current',true)
  }
  // Keep the original camera for the whole session, even after many part changes.
  inspectUses(pieces:Piece[]){
    const previous=this.nav.save('Before buying')
    const {homeDistance,touched}=this.nav
    // The whole set, from where the builder was looking.
    const overview=()=>{
      if(!touched)return this.fit()
      this.nav.go(previous)
      this.fit('current')
    }
    this.resize()
    overview()
    let hidden=new Set<number>()
    let element=''
    let ids=new Set<number>()
    let flash=0
    const display=(parts:Piece[])=>this.show(hidden.size?parts.filter(p=>!hidden.has(p.id)):parts)
    const reset=()=>{
      clearTimeout(flash)
      this.fill=focusFill
      this.select(0)
      if(this.pieces!==pieces)this.show(pieces)
      hidden.clear()
    }
    return {
      show:(id:string)=>{
        reset()
        element=id
        const hits=pieces.filter(p=>item(p.item).components.some(c=>c.id===element))
        ids=new Set(hits.map(p=>p.id))
        const boxes=this.select(ids,element)
        hidden=frameSelection(this.nav,pieces,hits,boxes)
        if(hidden.size){
          // A fully enclosed component needs a temporary cutaway. As with
          // layers, the draft and inventory still contain every placement.
          display(pieces)
        }
        // Light every use up to find it. Then show its own color in the frame.
        flash=window.setTimeout(()=>{
          this.fill=0
          this.select(ids,element)
        },1100)
        return !!hidden.size
      },
      // The original and all alternatives use the same camera and cutaway.
      // Remove the selection tint so the actual plastic and prints are visible.
      preview:(candidate=pieces)=>{
        clearTimeout(flash)
        this.fill=0
        this.select(0)
        if(candidate!==this.pieces||hidden.size)display(candidate)
      },
      cancel:()=>{
        if(this.pieces!==pieces)display(pieces)
        this.select(ids,element)
      },
      applied:(next:Piece[],id:string)=>{
        pieces=next
        element=id
        ids=new Set(next.filter(p=>item(p.item).components.some(c=>c.id===id)).map(p=>p.id))
        // The normal draft change listener already rendered the saved set.
        // Only a cutaway needs to hide the intervening pieces again.
        if(hidden.size||this.pieces!==pieces)display(pieces)
      },
      clear:(next=pieces)=>{
        pieces=next
        ids=new Set()
        reset()
        overview()
      },
      close:()=>{
        reset()
        this.resize()
        this.nav.homeDistance=homeDistance
        this.nav.go(previous)
        this.nav.touched=touched
      }
    }
  }
  grid(n:number){this.table.grid(n);this.request()}
  lightAt(level:LightLevel){
    this.lightLevel=level
    this.table.tint(this.light.set(level))
    darken(level==='dusk')
    if(this.panes)this.panes.visible=level==='dusk'
    this.request()
  }
  show(pieces:Piece[],step=-1){
    this.sketch?.dispose()
    this.sketch=undefined
    this.pieces=pieces
    this.guide=step>=0
    // Discard the old instance selection before toning the new step.
    if(this.guide)this.selected=new Set()
    this.parts=new Map(pieces.map(p=>[p.id,p]))
    this.solid?.dispose()
    this.solid=makeBatch(this.molds,pieces.filter(p=>item(p.item).kind!=='bridge'),0,undefined,undefined,step)
    this.scene.add(this.solid.group)
    this.panes?.removeFromParent()
    this.panes?.dispose()
    this.panes=windows(pieces)
    if(this.panes){
      this.panes.visible=this.lightLevel==='dusk'
      this.scene.add(this.panes)
    }
    this.bridgePose(this.angle)
    this.hovered=0
    if(this.guide)for(const p of pieces)if(p.stage<step)this.tint(p.id,previousColor,.8)
    let n=0
    for(const slot of this.lamps.places)slot.w=0
    for(const p of pieces){
      const shape=item(p.item)
      if(n===maxLamps)break
      if(shape.kind!=='glass'&&illuminates(shape,p.lit)){
        const {w,d}=size(shape,p.r)
        this.lamps.places[n++].set(p.x+w*.5,(p.y+shape.h)*pitch,p.z+d*.5,4.2)
      }
    }
    const box=boxOf(pieces)
    const center=new T.Vector3(box.x,box.h*pitch*.5,box.z)
    this.light.frame(center,Math.hypot(box.w,box.h*pitch,box.d)*.58)
    this.table.stamp(pieces,box.x,box.z)
    this.select(this.guide?0:this.selected,this.guide?undefined:this.selectedElement)
    this.request()
  }
  private bridgePose(angle:number) {
    this.angle=angle
    this.movable?.dispose()
    this.movable=undefined
    const joints=this.pieces.filter(p=>item(p.item).kind==='bridge')
    if(!joints.length)return
    this.movable=makeBatch(this.molds,joints,angle)
    this.scene.add(this.movable.group)
    for(const id of this.selected)this.movable.tint(id,focusColor,this.fill,this.selectedElement)
    this.renderer.shadowMap.needsUpdate=true
  }
  toggleBridge() {
    this.raised=!this.raised
    const goal=Number(this.raised)
    const start=this.angle
    cancelAnimationFrame(this.animation)
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      this.bridgePose(goal)
      this.request()
      return
    }
    const time=performance.now()
    const frame=(now:number)=>{
      const t=Math.min(1,(now-time)/700)
      this.bridgePose(start+(goal-start)*(.5-.5*Math.cos(t*Math.PI)))
      this.request(t!==1)
      if(t<1)this.animation=requestAnimationFrame(frame)
    }
    this.animation=requestAnimationFrame(frame)
  }
  resetBridge(){
    cancelAnimationFrame(this.animation)
    this.angle=0;this.raised=false
  }
  private tint(id:number,color?:T.Color,strength?:number,element?:string){
    this.solid?.tint(id,color,strength,element)
    this.movable?.tint(id,color,strength,element)
  }
  instructionPose(id:number,dy:number|null){
    if(!this.guide)return
    this.solid.height(id,dy)
    this.movable?.height(id,dy)
    this.renderer.shadowMap.needsUpdate=true
  }
  select(ids:number|ReadonlySet<number>,element?:string){
    this.selectedElement=element
    this.repeatedFrames?.removeFromParent()
    this.repeatedFrames?.geometry.dispose()
    this.repeatedFrames=undefined
    for(const id of this.selected)this.tint(id)
    const active:Piece[]=[]
    for(const id of typeof ids==='number'?[ids]:ids){
      const p=this.parts.get(id)
      if(p)active.push(p)
    }
    this.selected=new Set(active.map(p=>p.id))
    const boxes:T.Box3[]=[]
    if(element){
      for(const p of active){
        const batch=item(p.item).kind==='bridge'?this.movable:this.solid
        if(batch)boxes.push(...batch.componentBoxes(p.id,element))
      }
      for(const box of boxes)box.expandByScalar(.04)
      if(boxes.length){
        this.repeatedFrames=outlines(boxes)
        this.scene.add(this.repeatedFrames)
      }
    }else if(active.length){
      const {x,z,w,d,h}=boxOf(active)
      const y=active.reduce((lo,p)=>Math.min(lo,p.y),Infinity)
      const bb=this.ghostBox.box
      bb.min.set(x-w/2-.04,y*pitch-.04,z-d/2-.04)
      bb.max.set(x+w/2+.04,h*pitch+.17,z+d/2+.04)
    }
    this.ghostBox.visible=!element&&!!active.length
    if(!this.guide)for(const id of this.selected)this.tint(id,focusColor,this.fill,element)
    this.request()
    return boxes
  }
  // Light up what has just arrived, then let the real colors return.
  welcome(ids:ReadonlySet<number>){
    cancelAnimationFrame(this.glowing)
    this.news=ids
    if(!ids.size)return
    const still=matchMedia('(prefers-reduced-motion: reduce)').matches
    let start=0
    // A page in the background gets no frames, so this waits until someone looks.
    const frame=(now:number)=>{
      start||=now
      const t=Math.min(1,(now-start)/2200)
      if(t<1){
        const strength=still?.5:.72*(1-t)**1.6
        for(const id of ids)this.tint(id,focusColor,strength)
        this.glowing=requestAnimationFrame(frame)
      }else this.settle()
      this.request()
    }
    this.glowing=requestAnimationFrame(frame)
  }
  private settle(){
    for(const id of this.news)this.tint(id)
    this.news=new Set()
  }
  hover(id:number){
    if(id===this.hovered)return
    if(!this.selected.has(this.hovered))this.tint(this.hovered)
    this.hovered=id
    if(id&&!this.selected.has(id))this.tint(id,hoverColor,.24)
    this.request()
  }
  ghost(p?:Piece,error=false){
    if(!p){
      if(this.preview?.group.visible){
        this.preview.group.visible=false
        this.request()
      }
      return
    }
    if(!this.preview||p.item!==this.previewItem){
      this.preview?.dispose()
      this.previewItem=p.item
      this.preview=makeBatch(this.molds,[{...p,x:0,y:0,z:0,r:0}],0,ghost)
      this.scene.add(this.preview.group)
    }
    const local=this.preview.group
    local.visible=true
    const shape=item(p.item)
    local.matrixAutoUpdate=false
    local.matrix.copy(location(p)).multiply(new T.Matrix4().makeTranslation(-shape.w*.5,0,-shape.d*.5))
    local.matrixWorldNeedsUpdate=true
    ghost.color.set(error?0xf04736:0x16b994)
    this.request()
  }
  ghostGroup(g:Selection,x:number,z:number,y:number,error=false){
    if(!this.preview||g!==this.previewItem){
      this.preview?.dispose()
      this.previewItem=g
      this.preview=makeBatch(this.molds,g.parts,0,ghost)
      this.scene.add(this.preview.group)
    }
    const local=this.preview.group
    local.visible=true
    local.matrixAutoUpdate=false
    local.matrix.makeTranslation(x,y*pitch,z)
    local.matrixWorldNeedsUpdate=true
    ghost.color.set(error?0xf04736:0x16b994)
    this.request()
  }
  hit(clientX:number,clientY:number,skip:number|ReadonlySet<number>=0,tableOnly=false):Hit|undefined{
    const rect=this.renderer.domElement.getBoundingClientRect()
    const mouse=new T.Vector2((clientX-rect.x)*2/rect.width-1,1-(clientY-rect.y)*2/rect.height)
    this.nav.camera.updateMatrixWorld()
    this.ray.setFromCamera(mouse,this.nav.camera)
    if(!tableOnly) {
      const meshes=this.movable?[...this.solid.meshes,...this.movable.meshes]:this.solid.meshes
      const hits=this.ray.intersectObjects(meshes,false)
      for(const h of hits) {
        const owner=h.object.userData.owners[h.instanceId!]
        if(typeof skip==='number'?owner===skip:skip.has(owner))continue
        const matrix=new T.Matrix4()
        ;(h.object as T.InstancedMesh).getMatrixAt(h.instanceId!,matrix)
        const normal=h.face!.normal.clone().transformDirection(matrix)
        return {piece:this.parts.get(owner),point:h.point,normal}
      }
    }
    const point=this.ray.ray.intersectPlane(plane,new T.Vector3())
    if(point)return {point,normal:new T.Vector3(0,1,0)}
  }
  // Only pixels from this model's canvas can leave a live page. Draw synchronously
  // to make the view available even when animation frames in a background tab pause.
  // With "part", photograph only those pieces. The owner keeps seeing the whole model.
  inspectModel(ask:Extract<Ask,{kind:'look'}>,part?:Piece[]){
    const whole=this.pieces
    const original=this.nav.save('Owner'),touched=this.nav.touched,distance=this.nav.homeDistance,level=this.lightLevel
    // The agent gets the whole picture in the real colors, wherever the owner sees the set.
    const {showcase,camera}=this.nav,aside=camera.view?.enabled?{...camera.view}:undefined
    this.nav.showcase=undefined
    camera.clearViewOffset()
    for(const id of this.news)this.tint(id)
    const draw=()=>{
      const dist=this.nav.controls.getDistance()
      this.light.workDistance(dist)
      this.shoot(this.scene,dist,0,this.lightLevel,-1,true)
    }
    try{
      if(part)this.show(part)
      if(ask.center&&ask.offset)this.nav.go({name:'Detail',center:ask.center,offset:ask.offset})
      else if(ask.view!=='current')this.fit(ask.view)
      // The owner's theme must not decide how an agent sees the colors.
      const look=ask.light==='dusk'?'dusk':'day'
      if(look!==level)this.lightAt(look)
      draw()
      const source=this.renderer.domElement
      const canvas=document.createElement('canvas'),scale=Math.min(1,1280/source.width,960/source.height)
      canvas.width=Math.round(source.width*scale)
      canvas.height=Math.round(source.height*scale)
      canvas.getContext('2d')!.drawImage(source,0,0,canvas.width,canvas.height)
      let data=canvas.toDataURL('image/jpeg',.91)
      if(data.length>1_390_000)data=canvas.toDataURL('image/jpeg',.72)
      return data.split(',')[1]
    }finally{
      if(part)this.show(whole)
      if(level!==this.lightLevel)this.lightAt(level)
      this.nav.showcase=showcase
      if(aside)camera.setViewOffset(aside.fullWidth,aside.fullHeight,aside.offsetX,aside.offsetY,aside.width,aside.height)
      this.nav.go(original)
      this.nav.touched=touched
      this.nav.homeDistance=distance
      draw()
      this.request()
    }
  }
  photograph(){
    return new Promise<Blob>((done,fail)=>{
      if(this.still){fail(Error('Finishing the current photo.'));return}
      this.still={done,fail}
      this.request()
    })
  }
  request(motion=false){
    if(this.renderer.domElement.dataset.ready==='true')this.renderer.domElement.dataset.ready='false'
    this.invalidate ||= !motion
    this.settling=-1
    clearTimeout(this.delay)
    if(!this.frame)this.frame=requestAnimationFrame(this.draw)
  }
  private draw=()=>{
    this.frame=0
    const dist=this.nav.controls.getDistance()
    this.light.workDistance(dist)
    this.renderer.info.reset()
    const refined=this.shoot(this.scene,dist,this.miniature&&!this.guide?1.35:0,this.lightLevel,this.settling,this.invalidate)
    this.invalidate=false
    if(this.settling===-1){
      this.delay=window.setTimeout(()=>{
        this.settling=0
        if(!this.frame)this.frame=requestAnimationFrame(this.draw)
      },175)
    }else if(refined&&++this.settling<stillSamples){
      this.frame=requestAnimationFrame(this.draw)
    }else{
      this.renderer.domElement.dataset.ready='true'
      const photo=this.still
      if(photo){
        this.still=undefined
        this.renderer.domElement.toBlob(blob=>{
          if(blob)photo.done(blob)
          else photo.fail(Error('Could not render this photo.'))
        })
      }
    }
  }
}
