import { Board } from '../build/board.ts'
import { carried } from '../build/connectivity.ts'
import { paintable } from '../build/palette.ts'
import { collect,position,preview,restingOn,rotated,rotateInPlace,standalone,type Selection } from '../build/selection.ts'
import { item,shade,size,type Item } from '../catalog/parts.ts'
import { turn,type Piece } from '../project/format.ts'
import { Draft,area } from '../project/draft.ts'
import type { Stage } from '../render/stage.ts'
import { $ } from './controls.ts'
import type { Library } from './library.ts'
import { inspect } from './inspector.ts'

export const tools=['select','pan','erase','paint','pick'] as const
export type Tool=typeof tools[number]|'place'|'move'
export function isTool(s:string):s is (typeof tools)[number]{return tools.some(t=>t===s)}
export class Builder {
  draft:Draft
  stage:Stage
  private library:Library
  private notify:(text:string)=>void
  private refresh:()=>void
  private surface=$<HTMLCanvasElement>('#workbench')
  private start?:{x:number;y:number;id:number;time:number;drag?:Piece;swipe?:boolean}
  private rootBoard?:Board
  private old?:Piece
  rotation=0
  pending?:Item
  pendingLight?:boolean
  private lastPoint?:[number,number]
  private dropActive=false
  private dragged?:Item
  private members=new Set<number>()
  adding=false
  group?:Selection
  clipboard?:Selection
  selection=0
  color=4
  tool:Tool='select'
  disabled=false
  layer=Infinity
  constructor(model:Draft,stage:Stage,library:Library,notify:(message:string)=>void,refresh:()=>void){
    this.draft=model
    this.stage=stage
    this.library=library
    this.notify=notify
    this.refresh=refresh
    this.bind()
  }
  get active(){return this.selection?this.draft.find(this.selection):undefined}
  get visible(){
    const parts=this.draft.model.pieces
    return this.layer===Infinity?parts:parts.filter(p=>p.y<=this.layer)
  }
  get selected(){
    return this.members.size?this.draft.model.pieces.filter(p=>this.members.has(p.id)):[]
  }
  get multiple(){return this.members.size>1}
  choose(t:Tool='select',p?:Piece,shape?:Item,r=0) {
    this.rootBoard=undefined
    this.old=t==='move'?p:undefined
    this.adding=false
    this.group=undefined
    this.members=new Set(p?[p.id]:[])
    this.rotation=r
    this.selection=p?.id??0
    this.pending=shape
    this.pendingLight=p?.lit
    if(this.old)this.rootBoard=new Board(this.draft.model.pieces,this.old.id)
    this.tool=t
    this.stage.ghost()
    this.stage.hover(0)
    this.stage.select(this.selection)
    this.stage.nav.pan(t==='pan')
    this.library.active(shape?.id??'')
    this.surface.dataset.cursor=t
    $('#placement').hidden=true
    this.inspect()
  }
  part(id:string,r=0,lit?:boolean){
    this.choose('place',undefined,item(id),r)
    if(lit!==undefined){this.pendingLight=lit;this.inspect()}
  }
  illuminate(lit:boolean){
    if(this.pending){this.pendingLight=lit;this.inspect()}
    else if(this.active){
      const error=this.draft.replace({...this.active,lit})
      if(error)this.notify(error)
    }
  }
  private select(ids:Set<number>){
    if(!ids.size){this.choose();return}
    this.members=ids
    this.selection=[...ids].at(-1)!
    this.stage.hover(0)
    this.stage.select(ids)
    this.inspect()
  }
  selectAll(){
    this.choose()
    this.select(new Set(this.visible.map(p=>p.id)))
  }
  highlight(ids:Set<number>){
    this.choose()
    this.select(ids)
    this.stage.nav.fit(this.selected,'current',true)
  }
  above(){
    if(!this.active||this.tool!=='select')return
    const ids=carried(this.draft.model.pieces,this.members)
    if(ids.size===this.members.size){this.notify('No other parts depend on this selection.');return}
    if(this.draft.model.pieces.some(p=>ids.has(p.id)&&p.y>this.layer)){
      this.notify('Show all layers to select the parts above.');return
    }
    this.select(ids)
  }
  private toggle(p:Piece){
    const ids=new Set(this.members)
    if(!ids.delete(p.id))ids.add(p.id)
    this.select(ids)
  }
  collect(){
    const selected=this.selected
    if(!selected.length)return
    const block=collect(selected)
    if(!standalone(block)){this.notify('Select the supports under these pieces too.');return}
    return block
  }
  copy(){
    const g=this.collect()
    if(!g)return
    this.clipboard=g
    this.notify(`Copied ${g.count} ${g.count===1?'piece':'pieces'}. Paste into any set.`)
  }
  paste(g=this.clipboard,moving=false) {
    if(!g)return
    if(!moving){
      const error=this.draft.limitError(g.count,area(g.parts))
      if(error){this.notify(error);return}
    }
    this.choose(moving?'move':'place')
    this.group=g
    if(moving){
      this.rootBoard=new Board(this.draft.model.pieces.filter(p=>!g.ids.has(p.id)))
      this.stage.select(g.ids)
    }
    this.inspect()
  }
  duplicate(){
    if(!this.active)return
    if(!this.multiple){this.part(this.active.item,this.active.r,this.active.lit);return}
    const g=this.collect()
    if(g)this.paste(g)
  }
  startMove(p:Piece) {
    if(!this.multiple){this.choose('move',p,item(p.item),p.r);return}
    const g=this.collect()
    if(g)this.paste(g,true)
  }
  inspect(){inspect(this);this.refresh()}
  change(id:string){
    const p=this.active
    if(this.pending){
      this.pending=item(id)
      this.library.active(id)
      this.stage.ghost()
      this.inspect()
    }else if(p){
      const err=this.draft.recolor(p,id)
      if(err)this.notify(err)
    }
  }
  rotate(){
    if(this.pending||this.group){
      this.rotation=turn(this.rotation+1)
      if(this.group)this.group=rotated(this.group,1)
      if(this.lastPoint)this.preview(...this.lastPoint)
      this.inspect()
    }else if(this.multiple){
      const err=this.draft.group(rotateInPlace(collect(this.selected)),'move')
      if(err)this.notify(err)
    }else if(this.active){
      const err=this.draft.rotate(this.active)
      if(err)this.notify(err)
    }else this.notify('Pick a part first')
  }
  remove(p=this.active) {
    if(!p)return
    const err=this.multiple?this.draft.group(this.selected,'remove'):this.draft.remove(p.id)
    if(err)this.notify(err)
    else if(this.tool!=='erase')this.choose()
  }
  nudge(dx:number,dz:number) {
    if(!this.active)return
    const shifted=this.selected.map(p=>({...p,x:p.x+dx,z:p.z+dz}))
    const err=this.multiple?this.draft.group(shifted,'move'):this.draft.replace(shifted[0])
    if(err)this.notify(err)
  }
  customize(index:number,id:string) {
    const target=this.pending??(this.active?item(this.active.item):undefined)
    if(!target||target.kind!=='figure')return
    const parts=target.components.map(p=>p.id)
    if(index===3&&id==='none')parts.length=3
    else parts[index]=id
    this.change('person:'+parts.join(':'))
  }
  private proposal(x:number,y:number){
    const def=this.dragged??this.pending
    if(!def)return
    const old=this.dragged?undefined:this.old
    const hit=this.stage.hit(x,y,old?.id)
    if(!hit)return
    const rotation=this.dragged?0:this.rotation
    const {w,d}=size(def,rotation)
    const b=old?this.rootBoard!:this.draft.board
    const px=Math.round(hit.point.x-w/2),pz=Math.round(hit.point.z-d/2)
    const q=this.draft.make(def,px,pz,rotation,old,b,this.layer)
    if(!this.dragged&&this.pendingLight!==undefined)q.lit=this.pendingLight
    return {q,issue:this.explain(this.draft.check(q,old,b))}
  }
  private explain(message:string){
    return this.layer!==Infinity&&message.startsWith('Overlaps')?'Overlaps a part. Hidden layers still count.':message
  }
  private groupProposal(px:number,py:number,g:Selection){
    const hit=this.stage.hit(px,py,this.rootBoard?g.ids:0)
    if(!hit)return
    const x=Math.round(hit.point.x-g.width/2),z=Math.round(hit.point.z-g.depth/2)
    const board=this.rootBoard??this.draft.board
    const y=restingOn(g,board,x,z,this.layer)
    return {x,z,y,issue:this.explain(preview(g,board,x,z,y))}
  }
  private preview(x:number,y:number){
    if(this.group&&!this.dragged){
      const hit=this.groupProposal(x,y,this.group)
      if(!hit){this.hidePointer();return}
      this.stage.ghostGroup(this.group,hit.x,hit.z,hit.y,!!hit.issue)
      this.hint(x,y,hit,hit.issue)
    }else{
      const hit=this.proposal(x,y)
      if(!hit){this.hidePointer();return}
      this.stage.ghost(hit.q,!!hit.issue)
      this.hint(x,y,hit.q,hit.issue)
    }
  }
  private hint(x:number,y:number,q:{x:number;y:number;z:number},issue:string){
    const hint=$('#placement')
    hint.hidden=false
    hint.textContent=issue||`${q.x}, ${q.z} · ${q.y} ${q.y===1?'plate':'plates'} high`
    hint.classList.toggle('bad',!!issue)
    const dx=x+hint.offsetWidth+23<innerWidth?17:-hint.offsetWidth-12
    hint.style.transform=`translate(${x+dx}px,${Math.min(innerHeight-hint.offsetHeight-12,y+15)}px)`
  }
  private click(x:number,y:number,extend:boolean){
    if(this.group){
      const g=this.group
      const hit=this.groupProposal(x,y,g)
      if(!hit)return
      const moving=this.tool==='move'
      const error=hit.issue||this.draft.group(position(g,hit.x,hit.z,hit.y),moving?'move':'insert')
      if(error){this.notify(error);return}
      this.choose()
      this.select(moving?g.ids:new Set(this.draft.model.pieces.slice(-g.parts.length).map(p=>p.id)))
      return
    }
    if(this.pending){
      const hit=this.proposal(x,y)
      if(!hit)return
      const err=hit.issue||(this.old?this.draft.replace(hit.q):this.draft.add(hit.q))
      if(err){this.notify(err);return}
      if(this.old)this.choose('select',this.draft.find(hit.q.id))
      else this.hidePointer()
      return
    }
    const p=this.stage.hit(x,y)?.piece
    const t=this.tool
    if(t==='select'){
      if(p&&(this.adding||extend))this.toggle(p)
      else if(!extend)this.choose(t,p)
    }
    else if(p){
      if(t==='pick')this.part(p.item,p.r,p.lit)
      if(t==='erase')this.remove(p)
      if(t==='paint'){
        const current=item(p.item)
        const replacement=current.variants.find(v=>v.color===this.color)
        if(!replacement||!paintable(current)){
          this.notify(`${current.name} isn’t listed in ${shade(this.color)}.`)
          return
        }
        const err=this.draft.recolor(p,replacement.id)
        if(err)this.notify(err)
      }
    }
  }
  private hidePointer(){
    $('#placement').hidden=true
    this.lastPoint=undefined
    this.stage.ghost()
    this.stage.hover(0)
  }

  private bind(){
    const canvas=this.surface
    let pointers=0
    canvas.addEventListener('pointerdown',e=>{
      if(this.disabled||e.button!==0)return
      if(++pointers>1) {
        this.start=undefined
        this.stage.nav.controls.enabled=true
        return
      }
      const p=this.tool==='select'&&this.active&&this.stage.hit(e.clientX,e.clientY)?.piece
      const drag=p&&!this.multiple&&!e.shiftKey&&!this.adding&&this.active?.id===p.id?p:undefined
      if(drag){
        this.stage.nav.controls.enabled=false
        canvas.setPointerCapture(e.pointerId)
      }
      this.start={x:e.clientX,y:e.clientY,id:e.pointerId,time:e.timeStamp,drag}
    },true)
    canvas.addEventListener('pointermove',e=>{
      if(this.disabled||pointers>1)return
      const {clientX:x,clientY:y}=e
      const down=this.start
      if(down) {
        if(Math.hypot(x-down.x,y-down.y)>5){
          down.swipe=true
          if(down.drag&&!this.old)this.startMove(down.drag)
        }
        if(!this.old){this.hidePointer();return}
      }
      if(e.buttons===2||e.buttons===4){this.hidePointer();return}
      this.lastPoint=[x,y]
      if(this.pending||this.group)this.preview(x,y)
      else if(this.tool!=='pan'&&e.pointerType!=='touch'){
        const p=this.stage.hit(x,y)?.piece
        this.stage.hover(p?.id??0)
        canvas.dataset.cursor=this.tool==='select'&&!p?'':this.tool
      }
    })
    window.addEventListener('pointerup',e=>{
      if(e.button===0)pointers=Math.max(0,pointers-1)
      if(!this.start||e.pointerId!==this.start.id)return
      const down=this.start
      this.start=undefined
      this.stage.nav.controls.enabled=true
      if(this.disabled||e.target!==canvas)return
      const rect=canvas.getBoundingClientRect()
      if(e.clientX<rect.left||e.clientY<rect.top||e.clientX>rect.right||e.clientY>rect.bottom)return
      if(!down.swipe||(down.drag&&this.old))this.click(e.clientX,e.clientY,e.shiftKey)
      if(e.pointerType==='touch')this.hidePointer()
    },true)
    const reset=()=>{
      this.start=undefined
      pointers=0
      this.stage.nav.controls.enabled=true
      this.hidePointer()
    }
    canvas.addEventListener('pointercancel',reset)
    window.addEventListener('blur',reset)
    canvas.addEventListener('pointerleave',()=>this.hidePointer())
    canvas.addEventListener('dblclick',e=>{
      if(this.disabled||this.tool!=='select')return
      const p=this.stage.hit(e.clientX,e.clientY)?.piece
      if(p)this.stage.focus(p)
    })
    $('#catalog').addEventListener('dragstart',e=>{
      const el=(e.target as Element).closest<HTMLElement>('[data-id]')
      if(this.disabled||!el||!e.dataTransfer)return
      e.dataTransfer.effectAllowed='copy'
      e.dataTransfer.setData('text/plain',el.dataset.id!)
      this.dropActive=true
      this.dragged=item(el.dataset.id!)
    })
    canvas.addEventListener('dragover',e=>{
      if(!this.dropActive)return
      e.preventDefault()
      this.preview(e.clientX,e.clientY)
    })
    canvas.addEventListener('dragleave',()=>this.hidePointer())
    canvas.addEventListener('drop',e=>{
      if(!this.dropActive)return
      e.preventDefault()
      this.dropActive=false
      const hit=this.proposal(e.clientX,e.clientY)
      this.dragged=undefined
      this.hidePointer()
      if(!hit){this.choose();return}
      const err=hit.issue||this.draft.add(hit.q)
      this.choose('select',err?undefined:this.draft.find(hit.q.id))
      if(err)this.notify(err)
    })
    document.addEventListener('dragend',()=>{
      if(!this.dropActive)return
      this.dropActive=false
      this.hidePointer()
      this.dragged=undefined
    })
  }
}
