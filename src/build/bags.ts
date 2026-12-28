import type { Piece,Project } from '../project/format.ts'
import { item } from '../catalog/parts.ts'
import { plan,type Step } from './guide.ts'

export interface Bag {
  name:string
  start:number
  end:number
  count:number
  pieces:Piece[]
  requires:number[]
}

// Bags are a view over the physical plan. Hand-named stages keep their
// boundaries. A long build without stages gets manageable runs of steps.
// Never split a step, a kit, or a supporting block with its dependent layer.
export function organize(model:Project){
  const guide=plan(model)
  const {steps}=guide
  const bags:Bag[]=[]
  const stepOf=new Map<number,number>()
  const bagOf:number[]=[]
  let a=0
  while(a<steps.length){
    const plain=steps[a].name==='My build'&&(model.stages.length===1||
      model.stages.length===2&&model.stages[0]==='Base')
    let end=a+1
    while(end<steps.length&&steps[end].section===steps[a].section)end++
    const groups=Math.ceil((end-a)/(plain?12:32))
    let start=a
    for(let n=0;n<groups;n++){
      const last=start+Math.ceil((end-start)/(groups-n))-1
      const chunk=steps.slice(start,last+1)
      const pieces=chunk.flatMap(s=>s.pieces)
      const name=plain?(groups===1?model.name:label(pieces,n)):steps[a].name+(groups>1?' · '+(n+1):'')
      for(let j=start;j<=last;j++){
        bagOf.push(bags.length)
        for(const piece of steps[j].pieces)stepOf.set(piece.id,j)
      }
      bags.push({name,start,end:last,count:chunk.reduce((total,q)=>total+q.count,0),pieces,requires:[]})
      start=last+1
    }
    a=end
  }
  for(const [index,bag] of bags.entries()){
    const required=new Set<number>()
    for(const piece of bag.pieces)for(const p of guide.below.get(piece.id)??[]){
      const prior=bagOf[stepOf.get(p.id)!]
      if(prior!==index)required.add(prior)
    }
    bag.requires=[...required].sort((a,b)=>a-b)
  }
  return {...guide,bags,bagOf,stepOf}
}
export type Organization=ReturnType<typeof organize>

function label(pieces:Piece[],n:number){
  const categories=new Map<string,number>()
  for(const p of pieces){
    const c=item(p.item).category
    categories.set(c,(categories.get(c)??0)+1)
  }
  if(n===0&&pieces.filter(p=>p.y===0).length>pieces.length/2)return 'Base'
  const common=[...categories.entries()].sort((a,b)=>b[1]-a[1])
  return common.slice(0,common[1]&&common[1][1]*3>common[0][1]?2:1).map(([cat],i)=>i?cat.toLowerCase():cat).join(' & ')
}

type Scope=Pick<Step,'pieces'>
const identity=(p:Piece)=>[p.id,p.item,p.x,p.z,p.y,p.r].join('/')
// Store which placements were actually marked built. Visiting a later bag
// does not mark earlier work done. A changed brick loses its check mark,
// while harmless edits to the project name, lights, or camera keep progress.
export class Built {
  private marks=new Set<string>()
  private keys=new Map<number,string>()
  private weights=new Map<number,number>()
  count=0
  constructor(model:Project,saved:string|null){
    let before=new Set<string>()
    try{
      const data=JSON.parse(saved??'[]')
      if(Array.isArray(data))before=new Set(data)
    }catch{/* Invalid local progress starts unchecked. */}
    for(const p of model.pieces){
      const key=identity(p)
      this.keys.set(p.id,key)
      const weight=item(p.item).components.length
      this.weights.set(p.id,weight)
      if(before.has(key)){
        this.marks.add(key)
        this.count+=weight
      }
    }
  }
  complete(group:Scope){return group.pieces.every(p=>this.marks.has(this.keys.get(p.id)!))}
  mark(group:Scope,done:boolean){
    for(const p of group.pieces){
      const key=this.keys.get(p.id)
      if(key===undefined||this.marks.has(key)===done)continue
      if(done)this.marks.add(key)
      else this.marks.delete(key)
      this.count+=this.weights.get(p.id)!*(done?1:-1)
    }
  }
  save(){return JSON.stringify([...this.marks])}
}

// For a purchase line, account for every occurrence inside a kit as well
// as loose bricks. Keep the first placement in each bag as its jump target.
export function distribution(book:Pick<Organization,'bags'>,element:string){
  const result:{index:number;name:string;first:number;count:number}[]=[]
  for(const [index,bag] of book.bags.entries()){
    let first=0,count=0
    for(const p of bag.pieces)for(const e of item(p.item).components)if(e.id===element){
      if(!first)first=p.id
      count++
    }
    if(count)result.push({index,name:bag.name,first,count})
  }
  return result
}
