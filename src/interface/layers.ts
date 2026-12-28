import { $,number } from './controls.ts'
import type { Builder } from './builder.ts'
import { quantity } from '../project/draft.ts'

// The cut is a view, never a project edit. A part remains whole, including
// any geometry above its base. The draft always checks against all layers.
export class Layers {
  private editor:Builder
  private levels:number[]=[]
  private prior?:Map<number,number>
  private panel=$('#slice')
  private slider=$<HTMLInputElement>('#layer')
  private button=$<HTMLButtonElement>('#tools [data-action=layers]')
  private queued=0
  changed=()=>{}
  constructor(b:Builder){
    this.editor=b
    this.button.setAttribute('aria-pressed','false')
    this.slider.oninput=()=>{
      if(!this.queued)this.queued=requestAnimationFrame(()=>{
        this.queued=0
        this.change(Number(this.slider.value))
      })
    }
  }
  get active(){return !this.panel.hidden}
  close(redraw=true){
    if(!this.active)return
    cancelAnimationFrame(this.queued)
    this.queued=0
    this.panel.hidden=true
    this.prior=undefined
    this.button.setAttribute('aria-pressed','false')
    this.editor.layer=Infinity
    if(redraw)this.editor.stage.show(this.editor.visible)
  }
  toggle(){
    if(this.active){this.close();return}
    if(this.button.disabled)return
    this.panel.hidden=false
    this.button.setAttribute('aria-pressed','true')
    this.reconcile()
    const chosen=this.editor.active
    this.change(chosen?this.levels.indexOf(chosen.y):Math.floor((this.levels.length-1)/2))
  }
  shift(delta:number){
    if(!this.active){
      if(this.button.disabled)return
      this.panel.hidden=false
      this.button.setAttribute('aria-pressed','true')
      this.reconcile()
    }
    this.change(Number(this.slider.value)+delta)
  }
  reconcile(){
    const b=this.editor,pieces=b.draft.model.pieces
    this.levels=[...new Set(pieces.map(p=>p.y))].sort((a,b)=>a-b)
    this.button.disabled=this.levels.length<=1
    if(!this.active)return
    if(this.button.disabled){this.close(false);return}
    // Keep a newly placed part in view even if it starts one course higher.
    if(this.prior&&b.layer!==Infinity){
      for(const p of pieces)if(this.prior.get(p.id)!==p.y)b.layer=Math.max(b.layer,p.y)
    }
    this.prior=new Map(pieces.map(p=>[p.id,p.y]))
    const index=this.levels.findLastIndex(y=>y<=b.layer)
    this.level(Math.max(index,0))
  }
  private level(index:number){
    const b=this.editor,max=this.levels.length-1
    index=Math.max(0,Math.min(index,max))
    const y=this.levels[index]
    b.layer=index===max?Infinity:y
    const hide=b.draft.count-quantity({pieces:b.visible})
    this.slider.max=String(max)
    this.slider.value=String(index)
    this.slider.setAttribute('aria-valuetext',y+' plates')
    $('#level').textContent=hide?(y===0?'Table layer':`Base ≤ ${y} ${y===1?'plate':'plates'}`):'All layers'
    $('#hidden-count').textContent=hide?number(hide)+' hidden':''
    $<HTMLButtonElement>('[data-action=layer-down]').disabled=index===0
    $<HTMLButtonElement>('[data-action=layer-up]').disabled=index===max
  }
  private change(index:number){
    if(!this.active)return
    const b=this.editor
    this.level(index)
    if(b.tool==='move'||b.selected.some(p=>p.y>b.layer))b.choose()
    b.stage.show(b.visible)
    b.stage.ghost()
    $('#placement').hidden=true
    this.changed()
  }
}
