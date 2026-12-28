import { item } from '../catalog/parts.ts'
import { maximum,type Project,type Piece } from '../project/format.ts'
import { review } from './board.ts'

interface Section {name:string}
export type Staging=Pick<Project,'pieces'|'stages'>

// A stage has its own identity so reordering or renaming two equal labels
// never changes which placements they own. Discarding the editor is free.
export class StageOrder {
  readonly list:Section[]
  readonly model:Project
  private assignments=new Map<number,Section>()
  private supports:Map<number,Set<number>>
  constructor(model:Project){
    this.model=model
    this.list=model.stages.map(name=>({name}))
    for(const p of model.pieces)this.assignments.set(p.id,this.list[p.stage])
    this.supports=review(model).supportedBy
  }
  get last(){return this.list.length-1}
  add(){
    if(this.list.length<maximum)this.list.push({name:'Stage '+(this.list.length+1)})
    return this.last
  }
  move(index:number,delta:-1|1){
    const dest=index+delta
    if(!this.list[index]||!this.list[dest])return index
    const [stage]=this.list.splice(index,1)
    this.list.splice(dest,0,stage)
    return dest
  }
  merge(index:number){
    if(this.last===0||!this.list[index])return index
    const dest=this.list[index===0?1:index-1]
    const [old]=this.list.splice(index,1)
    for(const [id,entry] of this.assignments)if(entry===old)this.assignments.set(id,dest)
    return this.list.indexOf(dest)
  }
  assign(index:number,selection:Piece[]){
    if(this.list[index])for(const p of selection)if(this.assignments.has(p.id))this.assignments.set(p.id,this.list[index])
  }
  stageOf(id:number){return this.assignments.get(id)}
  counts(){
    const total=new Map(this.list.map(s=>[s,0]))
    for(const p of this.model.pieces){
      const stage=this.assignments.get(p.id)!
      total.set(stage,total.get(stage)!+item(p.item).components.length)
    }
    return this.list.map(s=>total.get(s)!)
  }
  proposal():Staging{
    const positions=new Map(this.list.map((s,n)=>[s,n]))
    return {
      stages:this.list.map(s=>s.name.trim()),
      pieces:this.model.pieces.map(p=>{
        const stage=positions.get(this.assignments.get(p.id)!)!
        return p.stage===stage?p:{...p,stage}
      }),
    }
  }
  check(next:Staging){
    for(const [index,name] of next.stages.entries())if(!name||name.length>80)return `Give stage ${index+1} a name of up to 80 characters.`
    const byId=new Map(next.pieces.map(p=>[p.id,p]))
    for(const p of next.pieces)for(const id of this.supports.get(p.id)??[]){
      const base=byId.get(id)!
      if(base.stage>p.stage)return `Stage ${p.stage+1} needs a ${item(base.item).name.toLowerCase()} from stage ${base.stage+1}. Put the support first or move the parts together.`
    }
    return ''
  }
}
