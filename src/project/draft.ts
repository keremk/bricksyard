import { Board,cells,review } from '../build/board.ts'
import { replaceColor,type Replacement } from '../build/palette.ts'
import type { StageOrder } from '../build/stages.ts'
import { item, size, choices, canLight, type Item } from '../catalog/parts.ts'
import { maximum, maximumArea, turn, type Piece, type Project,type Shot } from './format.ts'

// Projects and history are immutable snapshots. A move shares all the other
// placements with the previous snapshot, even on a large layout.
export class Draft {
  model:Project
  board:Board
  count:number
  private area:number
  private sequence:number
  private past:Project[]=[]
  private future:Project[]=[]
  private changed:(model:Project)=>void
  constructor(model:Project,change:(model:Project)=>void=()=>{}){
    this.model=model
    this.board=new Board(model.pieces)
    this.sequence=model.pieces.reduce((n,p)=>Math.max(n,p.id),0)+1
    this.count=quantity(model)
    this.area=area(model.pieces)
    this.changed=change
  }
  // The state that undo leads back to
  get original(){return this.past[0]??this.model}
  // Continue as another project. The history comes along, so undo stays in the
  // copy too. A name that the owner has just chosen stays.
  adopt(id:string,name:string){
    const before=this.original.name
    const move=(p:Project)=>({...p,id,name:p.name===before?name:p.name})
    this.model=move(this.model)
    this.past=this.past.map(move)
    this.future=this.future.map(move)
  }
  // The set before the latest edit
  get previous(){return this.past.at(-1)}
  get undoable(){return !!this.past.length}
  get redoable(){return !!this.future.length}
  find(id:number){return this.model.pieces.find(p=>p.id===id)}
  private activate(next:Project){
    this.model={...next,revision:this.model.revision+1}
    this.count=quantity(next)
    this.area=area(next.pieces)
    this.board=new Board(next.pieces)
    this.changed(this.model)
  }
  private commit(patch:Partial<Project>){
    this.past.push(this.model)
    if(this.past.length>90)this.past.shift()
    this.future=[]
    this.activate({...this.model,...patch})
  }
  undo(){
    const prev=this.past.pop()
    if(prev){this.future.push(this.model);this.activate(prev)}
  }
  redo(){
    const next=this.future.pop()
    if(next){this.past.push(this.model);this.activate(next)}
  }
  bookmarks(shots:Shot[]){
    if(shots.length<=15)this.commit({shots})
  }
  arrange(order:StageOrder){
    if(order.model!==this.model)return 'This set changed. Reopen Build stages.'
    const next=order.proposal()
    const error=order.check(next)
    if(error)return error
    const {stages,pieces}=this.model
    if(next.stages.length!==stages.length||next.stages.some((s,n)=>s!==stages[n])||next.pieces.some((p,n)=>p!==pieces[n]))
      this.commit(next)
    return ''
  }
  settings(name:string,target:number,limit:boolean){
    name=name.trim().slice(0,80)
    if(!name)return 'Give this set a name'
    if(!Number.isInteger(target)||target<1||target>maximum)return 'Choose a target from 1 to 10,000'
    if(limit&&target<this.count)return 'Raise the limit or remove some parts first'
    if(name!==this.model.name||limit!==this.model.limit||target!==this.model.target)
      this.commit({name,target,limit})
    return ''
  }
  make(i:Item,x:number,z:number,r=0,from?:Piece,board=this.board,layer=Infinity):Piece{
    return {
      id:from?.id??this.sequence,item:i.id,x,z,r:turn(r),
      y:board.floor(i,turn(r),x,z,layer),
      stage:from?.stage??this.model.stages.length-1,
      ...(from?.lit===undefined?{}:{lit:from.lit}),
    }
  }
  check(p:Piece,prior?:Piece,board=this.board) {
    return this.limitError(item(p.item).components.length-(prior?item(prior.item).components.length:0),
      area([p])-(prior?area([prior]):0))||board.inspect(p).error
  }
  limitError(delta:number,increase=0) {
    const next=this.count+delta
    if(next>maximum)return 'A set can hold up to 10,000 pieces'
    if(this.area+increase>maximumArea)return 'This exceeds 500,000 stud positions. Try a smaller plate.'
    if(this.model.limit&&next>this.model.target)return 'Piece limit reached. Adjust it in Set details.'
    return ''
  }
  add(p:Piece){
    const proposal={...p,id:this.sequence}
    const err=this.check(proposal)
    if(err)return err
    // A lower-level insertion can introduce new dependencies for an older
    // roof. Update its stage before saving so the file reopens in order.
    const pieces=[...this.model.pieces,proposal]
    if(cells(item(p.item),p.r).some(c=>c.stud&&this.board.covered(p.x+c.x,p.z+c.z,p.y+c.hi))){
      const error=this.validate(pieces,new Set([proposal.id]))
      if(error)return error
    }else this.commit({pieces})
    this.sequence++
    return ''
  }
  replace(p:Piece){
    const old=this.find(p.id)
    if(!old)return 'This part is no longer in the set'
    const err=this.check(p,old)
    if(err)return err
    if(p.x===old.x&&p.z===old.z&&p.y===old.y&&p.r===old.r&&p.item===old.item&&p.lit===old.lit)return ''
    return this.update(p.id,p)
  }
  recolor(p:Piece,id:string){
    const prev=item(p.item),next=item(id)
    if(next.code!==prev.code&&!(prev.kind==='figure'&&next.kind==='figure'))
      return 'Choose a color available for this shape'
    return this.replace({...p,item:id})
  }
  // Replacement applies to every occurrence or none. Never dismantle a
  // window, bridge or other fixed assembly to swap a loose component.
  // Name the pieces to change only some uses, such as those of an earlier swap.
  previewElement(from:string,to:string,only?:ReadonlySet<number>){
    const changed=new Set<number>()
    const copies=this.model.pieces.map(p=>{
      if(only&&!only.has(p.id))return p
      const src=item(p.item)
      const slot=src.components.findIndex(c=>c.id===from)
      if(slot<0)return p
      const next=src.kind==='figure'&&choices[slot]?.some(c=>c.id===to)?
        item('person:'+src.components.map(c=>c.id===from?to:c.id).join(':')):
        src.components.length===1?src.variants.find(v=>v.components.length===1&&v.components[0].id===to):undefined
      if(!next)return
      const piece={...p,item:next.id}
      if(!canLight(next))delete piece.lit
      changed.add(p.id)
      return piece
    })
    if(from===to||!changed.size||copies.some(p=>!p))return 'This part belongs to a fixed assembly or has no compatible replacement.'
    return {pieces:copies as Piece[],changed}
  }
  replaceElement(from:string,to:string,only?:ReadonlySet<number>){
    const preview=this.previewElement(from,to,only)
    if(typeof preview==='string')return preview
    return this.validate(preview.pieces,preview.changed)
  }
  // Removal is a real, undoable build edit. Never delete a parent assembly
  // implicitly or edit an arbitrary subset of indistinguishable occurrences.
  removal(id:string){
    const model=this.model
    const hits=model.pieces.filter(p=>item(p.item).components.some(c=>c.id===id))
    if(!hits.length)return
    const defs=hits.map(p=>item(p.item))
    const headwear=defs.every(d=>d.kind==='figure'&&d.components[3]?.id===id)
    const figures=!headwear&&defs.every(d=>d.kind==='figure')
    if(!headwear&&!figures&&defs.some(d=>d.components.length!==1))return
    const count=hits.length
    const pieces=headwear?count:quantity({pieces:hits})
    const label=figures?'Remove '+count+(count===1?' figure':' figures'):
      headwear?'Remove headwear':count===1?'Remove piece':'Remove all '+count
    const detail=figures?'This removes the entire '+(count===1?'figure':'group of '+count+' figures')+' ('+pieces+' pieces).':
      headwear?'Remove headwear from '+count+(count===1?' figure':' figures')+' and keep the rest of each figure.':
      'Remove '+(count===1?'this piece':'all '+count+' uses of this piece')+' from the build.'
    return {label,detail,apply:()=>{
      if(this.model!==model)return 'The build changed. Reopen Buy bricks.'
      if(!headwear)return this.group(hits,'remove')
      const changed=new Set(hits.map(p=>p.id))
      return this.validate(model.pieces.map(p=>changed.has(p.id)?
        {...p,item:'person:'+item(p.item).components.slice(0,3).map(c=>c.id).join(':')}:p),changed)
    }}
  }
  repaint(choice:Replacement){
    const {changed,pieces}=replaceColor(this.model.pieces,choice)
    if(!changed)return 'Choose a color available for these parts.'
    this.commit({pieces})
    return ''
  }
  rotate(p:Piece){
    const def=item(p.item),before=size(def,p.r)
    const r=turn(p.r+1),after=size(def,r)
    const dx=Math.trunc((before.w-after.w)/2),dz=Math.trunc((before.d-after.d)/2)
    return this.replace({...p,r,x:p.x+dx,z:p.z+dz})
  }
  remove(id:number){
    if(!this.find(id))return 'No part selected'
    return this.update(id)
  }
  private update(id:number,replace?:Piece) {
    const pieces=replace?this.model.pieces.map(p=>p.id===id?replace:p):this.model.pieces.filter(p=>p.id!==id)
    return this.validate(pieces)
  }
  group(pieces:Piece[],operation:'remove'|'insert'|'move'){
    const ids=new Set(pieces.map(p=>p.id))
    if(!pieces.length||ids.size!==pieces.length)return 'Choose a group of parts'
    const old=this.model.pieces
    if(operation==='insert'){
      const limit=this.limitError(quantity({pieces}),area(pieces))
      if(limit)return limit
      const additions=pieces.map((p,i)=>({...p,id:this.sequence+i,stage:this.model.stages.length-1}))
      const err=this.validate([...old,...additions],new Set(additions.map(p=>p.id)))
      if(!err)this.sequence+=additions.length
      return err
    }
    const before=old.filter(p=>ids.has(p.id))
    if(before.length!==pieces.length)return 'The selection has changed'
    if(operation==='remove')return this.validate(old.filter(p=>!ids.has(p.id)))
    const changed=new Map(pieces.map(p=>[p.id,p]))
    if(before.some(p=>changed.get(p.id)!.item!==p.item))return 'The selection has changed'
    return this.validate(old.map(p=>changed.get(p.id)??p),ids)
  }
  private validate(pieces:Piece[],edited=new Set<number>()) {
    const audit=review({pieces})
    if(audit.issues.length){
      if(edited.has(audit.issues[0].id))return audit.issues[0].message
      const hanging=pieces.find(p=>p.id===audit.issues[0].id)!
      return `This supports ${item(hanging.item).name}. Move the upper part first.`
    }
    // A replacement may have moved onto a later stage. Recompute the earliest
    // valid stage without changing the order of unrelated pieces.
    const stages=new Map<number,number>()
    for(const p of [...pieces].sort((a,b)=>a.y-b.y)){
      let stage=p.stage
      for(const lower of audit.supportedBy.get(p.id)??[])stage=Math.max(stage,stages.get(lower)??0)
      stages.set(p.id,stage)
    }
    this.commit({pieces:pieces.map(p=>p.stage===stages.get(p.id)?p:{...p,stage:stages.get(p.id)!})})
    return ''
  }
}
export function quantity(model:Pick<Project,'pieces'>){
  return model.pieces.reduce((n,p)=>n+item(p.item).components.length,0)
}
export function area(pieces:Piece[]){
  return pieces.reduce((n,p)=>{const def=item(p.item);return n+def.w*def.d},0)
}
