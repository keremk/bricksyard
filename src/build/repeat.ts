import { item,library,size } from '../catalog/parts.ts'
import { area,type Draft } from '../project/draft.ts'
import { type Piece } from '../project/format.ts'
import { collect } from './selection.ts'
import { review } from './board.ts'

export interface Pattern {
  across:number
  deep:number
  high:number
  gap:number
  left:boolean
  back:boolean
  stagger:boolean
}
export const initialPattern:Pattern={across:2,deep:1,high:1,gap:0,left:false,back:false,stagger:false}

// When a row is offset by half a brick, fill both ends with real half-length
// bricks of the same height and color. The two orientations use one algorithm.
export function halfBrick(p:Piece) {
  const part=item(p.item)
  if(part.kind!=='brick')return
  const {w,d}=size(part,p.r)
  const along:'x'|'z'=w>=d?'x':'z'
  const half=Math.max(w,d)/2
  if(!Number.isInteger(half))return
  const width=along==='x'?half:w,depth=along==='z'?half:d
  for(const candidate of library){
    if(candidate.kind!=='brick'||candidate.h!==part.h)continue
    const cap=candidate.variants.find(i=>i.color===part.color)
    if(!cap)continue
    for(const r of [0,1]){
      const next=size(candidate,r)
      if(next.w===width&&next.d===depth)return {along,half,r,id:cap.id} as const
    }
  }
}

interface Copies {
  additions:Piece[]
  error:string
  count:number
  cents:number
}
export interface PatternResult extends Copies {groups:number}

export function copiesOf(selected:Piece[],pattern:Pattern,stage:number,limit:(qty:number,area:number)=>string):Copies{
  const empty=(error:string)=>({additions:[],error,count:0,cents:0})
  if(!selected.length)return empty('Select one or more bricks.')
  const {across,deep,high,gap,left,back,stagger}=pattern
  if(![across,deep,high].every(n=>Number.isInteger(n)&&n>=1&&n<=512)||!Number.isInteger(gap)||gap<0||gap>64)
    return empty('Choose whole numbers. Counts run from 1 to 512 and spacing from 0 to 64 studs.')
  const copies=across*deep*high-1
  if(!copies)return empty('Set at least one count above one.')
  const cap=selected.length===1?halfBrick(selected[0]):undefined
  if(stagger&&(!cap||gap||high<2||(cap.along==='x'?across:deep)<2))
    return empty('Staggering needs matching ends, two or more layers, adjacent bricks and no spacing.')
  const unit=collect(selected)
  const count=unit.count*copies+(cap&&stagger?Math.floor(high/2)*(cap.along==='x'?deep:across):0)
  const error=limit(count,area(selected)*copies)
  if(error)return empty(error)
  const additions:Piece[]=[]
  let cents=0
  const put=(p:Piece)=>{
    const id=-(additions.length+1)
    cents+=item(p.item).cents
    additions.push({...p,id,stage})
  }
  for(let k=0;k<high;k++)for(let row=0;row<deep;row++)for(let col=0;col<across;col++){
    if(!row&&!col&&!k)continue
    const dx=(left?-1:1)*col*(unit.width+gap)
    const dz=(back?-1:1)*row*(unit.depth+gap)
    const dy=k*unit.height
    for(const original of selected){
      const p={...original,x:original.x+dx,z:original.z+dz,y:original.y+dy}
      if(!stagger||!cap||k%2===0){put(p);continue}
      const {along,half,r,id}=cap
      const position=along==='x'?(left?across-1-col:col):(back?deep-1-row:row)
      const last=along==='x'?across-1:deep-1
      if(position===0)put({...p,item:id,r})
      p[along]+=half
      if(position===last)put({...p,item:id,r})
      else put(p)
    }
  }
  return {additions,count,cents,error:''}
}

export function repeat(draft:Draft,selected:Piece[],pattern:Pattern):PatternResult{
  const result=copiesOf(selected,pattern,draft.model.stages.length-1,(n,a)=>draft.limitError(n,a))
  if(result.error)return {...result,groups:0}
  const audit=review({pieces:[...draft.model.pieces,...result.additions]})
  return {...result,groups:audit.groups,error:audit.issues[0]?.message??''}
}
