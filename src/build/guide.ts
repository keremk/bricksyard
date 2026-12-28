import { Board } from './board.ts'
import { item } from '../catalog/parts.ts'
import type { Project,Piece } from '../project/format.ts'
export interface Step {
  name:string
  section:number
  pieces:Piece[]
  count:number
  start:number
}

// Show one picture and a repeat count only when every level has precisely
// the same parts, orientation, and stud positions, with no gaps in height.
export function repeatedLayer(pieces:Piece[]){
  if(pieces.length<2)return
  const levels=new Map<number,Piece[]>()
  for(const p of pieces){
    const level=levels.get(p.y)??[]
    level.push(p)
    levels.set(p.y,level)
  }
  if(levels.size<2)return
  const y=Math.min(...levels.keys())
  const base=levels.get(y)!
  const h=item(base[0].item).h
  if(!base.every(p=>item(p.item).h===h))return
  const key=(layer:Piece[])=>layer.map(p=>[p.item,p.x,p.z,p.r].join('/')).sort().join('|')
  const first=key(base)
  for(let j=1;j<levels.size;j++){
    const level=levels.get(y+j*h)
    if(!level||key(level)!==first)return
  }
  const count=base.reduce((n,p)=>n+item(p.item).components.length,0)
  return {base,count,times:levels.size}
}

// Every object below a placement in a shared column must be accessible before
// the higher part goes on. This is stronger than checking its supporting studs.
// A literal flag, for example, can cover a low plant without touching it.
export function dependencies(pieces:Piece[]){
  const byId=new Map(pieces.map(p=>[p.id,p]))
  const below=new Map<number,Set<Piece>>()
  const board=new Board(pieces)
  for(const col of board.columns.values()) {
    col.sort((a,b)=>a.lo-b.lo)
    for(let i=1;i<col.length;i++){
      const high=col[i].owner,low=col[i-1].owner
      if(high===low)continue
      let predecessors=below.get(high)
      if(!predecessors)below.set(high,predecessors=new Set())
      predecessors.add(byId.get(low)!)
    }
  }
  return below
}
export function plan(p:Project,limit=12) {
  const below=dependencies(p.pieces)
  const pending=new Set(p.pieces)
  const working=new Set<Piece>()
  const placements:Piece[]=[]
  const steps:Step[]=[]
  function visit(q:Piece,section:number){
    if(working.has(q))throw Error('Interlocking assemblies require a separate build sequence.')
    if(!pending.delete(q))return
    working.add(q)
    for(const support of below.get(q.id)??[])visit(support,section)
    working.delete(q)
    const count=item(q.item).components.length
    let stage=steps.at(-1)
    if(!stage||stage.section!==section||stage.count+count>limit) {
      stage={name:p.stages[section],section,pieces:[],count:0,start:placements.length}
      steps.push(stage)
    }
    stage.pieces.push(q)
    stage.count+=count
    placements.push(q)
  }
  for(const q of [...p.pieces].sort((a,b)=>a.stage-b.stage))visit(q,q.stage)
  return {steps,placements,below}
}
