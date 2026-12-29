import type { Board,Surface } from './board.ts'
import { studGraph,narrowBranches } from './connectivity.ts'
import { bounds,item } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'
import type { Step } from './guide.ts'

export const structureLabels={
  seam:'Continuous wall seam',corner:'Unbonded corner',bracing:'Long unbraced section',
  overhang:'Long overhang',temporary:'Support during assembly'
}
export interface Advisory {
  kind:keyof typeof structureLabels
  x:number; z:number; y:number
  ids:number[]
  message:string
  step?:number
  base?:number
  cap?:number
}
// The tests below identify places to inspect. They do not predict clutch
// force. In particular a cap may secure an otherwise independent stack.
const wallPart=(p:Piece)=>{
  const {kind,code}=item(p.item)
  return kind==='brick'||kind==='quarter'||kind==='corner'||['15533','98283','30136'].includes(code)
}
const contact=(lower:Surface,upper:Surface)=>lower.hi===upper.lo&&lower.stud&&upper.socket

// Walk a pair of adjacent sorted columns. A seam persists through varying
// brick lengths, colours and heights, but ends at a gap or a spanning part.
function seams(a:Surface[],b:Surface[],walls:Set<number>,
  emit:(lo:number,hi:number,ids:number[],base?:number,cap?:number)=>void){
  let i=0,j=0,start=0,end=0,base:number|undefined
  const ids=new Set<number>(),leftIds=new Set<number>(),rightIds=new Set<number>()
  function flush(){
    if(end-start>=9&&leftIds.size>=3&&rightIds.size>=3){
      const cap=a[i]&&b[j]&&a[i].owner===b[j].owner&&i&&j&&
        contact(a[i-1],a[i])&&contact(b[j-1],b[j])?a[i].owner:undefined
      emit(start,end,[...ids],base,cap)
    }
    ids.clear();leftIds.clear();rightIds.clear()
  }
  while(i<a.length&&j<b.length){
    const left=a[i],right=b[j],lo=Math.max(left.lo,right.lo),hi=Math.min(left.hi,right.hi)
    const split=lo<hi&&left.owner!==right.owner&&walls.has(left.owner)&&walls.has(right.owner)
    if(ids.size&&(!split||lo!==end))flush()
    if(split){
      if(!ids.size){
        start=lo
        base=i&&j&&a[i-1].owner===b[j-1].owner&&contact(a[i-1],left)&&contact(b[j-1],right)?
          a[i-1].owner:undefined
      }
      ids.add(left.owner);ids.add(right.owner)
      leftIds.add(left.owner);rightIds.add(right.owner)
      end=hi
    }
    if(left.hi<=right.hi)i++
    if(right.hi<=left.hi)j++
  }
  flush()
}

// A visible seam may be stitched together through the backing course
// or a return wall. Follow only nearby stud connections within its height,
// so the foundation and roof cannot mask independent stacks.
function tiedInside(ids:number[],pieces:Map<number,Piece>,neighbors:(id:number)=>Iterable<number>,
  x:number,z:number,lo:number,hi:number){
  const queue=new Set([ids[0]])
  for(const id of queue){
    for(const next of neighbors(id)){
      if(queue.has(next))continue
      const p=pieces.get(next)!,{w,d,h}=bounds(p)
      if(p.y<lo||p.y+h>hi||p.x>x+2||p.x+w<x-2||p.z>z+2||p.z+d<z-2)continue
      if(next===ids[1])return true
      queue.add(next)
    }
  }
  return false
}

// Find thin panels even if their vertical joints are well staggered.
// Count full straight runs between ribs, perpendicular turns and floors.
// A rib only breaks the run if a brick actually crosses the wall line.
// Mere side contact with a neighboring stack provides no stud connection.
function panels(board:Board,byId:Map<number,Piece>,warnings:Advisory[]){
  for(const axis of ['x','z'] as const){
    const dx=Number(axis==='x'),dz=1-dx
    const runs=new Map<number,Map<number,Surface[]>>()
    for(const col of board.columns.values()){
      const {x,z}=col[0]
      for(const s of col){
        const q=byId.get(s.owner)!,{w,d,h}=bounds(q)
        if(item(q.item).kind!=='brick'||h!==3||(dx?d:w)!==1)continue
        const line=dx?z:x
        if(!runs.has(line))runs.set(line,new Map())
        const levels=runs.get(line)!
        if(!levels.has(s.lo))levels.set(s.lo,[])
        levels.get(s.lo)!.push(s)
      }
    }
    // Consecutive rows must share the same twelve unsupported positions.
    for(const levels of runs.values()){
      const lengths=new Map<number,number>()
      const flagged=new Set<number>()
      let prev=-10
      for(const y of [...levels.keys()].sort((a,b)=>a-b)){
        if(y!==prev+3){lengths.clear();flagged.clear()}
        prev=y
        const row=levels.get(y)!.sort((a,b)=>a[axis]-b[axis])
        const present=new Set(row.map(c=>c[axis]))
        for(const pos of lengths.keys())if(!present.has(pos)){
          lengths.delete(pos)
          flagged.delete(pos)
        }
        let span=0,last=-1000
        for(const c of row){
          const pos=c[axis],height=(lengths.get(pos)??0)+1
          lengths.set(pos,height)
          span=height>=6?(last===pos-1?span+1:1):0
          last=pos
          if(span!==12||flagged.has(pos))continue
          const start=pos-11,ids=new Set<number>()
          for(let h=y-15;h<=y;h+=3)for(const s of levels.get(h)!)
            if(s[axis]>=start&&s[axis]<=pos)ids.add(s.owner)
          flagged.add(pos)
          warnings.push({kind:'bracing',x:c.x-dx*11,z:c.z-dz*11,y:y-15,ids:[...ids],
            message:'A thin wall runs at least 12 studs for six rows. Add a rib, return wall or spanning floor.'})
        }
      }
    }
  }
}

// Name the free edge in the same stud coordinates as the editor. A whole
// branch may extend beyond its first part, so only suggest an edge when
// that part itself projects beyond the range of its support studs.
function freeEnd(board:Board,p:Piece){
  if(!p.y||!['plate','brick','tile'].includes(item(p.item).kind))return
  const {w,d}=bounds(p)
  if(Math.max(w,d)<7)return
  const anchors=board.anchors(p)
  if(!anchors.length)return
  for(const axis of ['x','z'] as const){
    const length=axis==='x'?w:d
    const middle=p[axis]+length/2
    const contacts=anchors.map(a=>a[axis])
    if(middle-Math.max(...contacts)>=3)return axis+' = '+(p[axis]+length-1)
    if(Math.min(...contacts)-middle>=3)return axis+' = '+p[axis]
  }
}

export function structure(pieces:Piece[],steps:Step[]=[]){
  const {board,cuts,neighbors}=studGraph(pieces)
  const byId=new Map(pieces.map(p=>[p.id,p]))
  const walls=new Set(pieces.filter(wallPart).map(p=>p.id))
  const stepOf=new Map<number,number>()
  steps.forEach((s,i)=>s.pieces.forEach(p=>stepOf.set(p.id,i+1)))
  const weak=narrowBranches(cuts)
  const warnings:Advisory[]=[]
  const warned=new Set<number>()
  for(const joint of cuts){
    if(joint.studs>2||joint.overhang<3)continue
    const p=byId.get(joint.above)!,{x,z,y}=p
    const edge=freeEnd(board,p)
    warned.add(joint.above)
    warnings.push({kind:'overhang',x,z,y,ids:[joint.above,joint.below],
      message:'The section center is about '+joint.overhang.toFixed(1)+' studs from its narrow joint. Add support near '+(edge??'the far end')+'.'})
  }
  // An eventual tie to the rest of the model can hide a projecting piece
  // in the final joint graph. Only its lower contacts exist at insertion.
  for(const p of pieces){
    if(warned.has(p.id))continue
    const edge=freeEnd(board,p)
    if(!edge)continue
    const {x,z,y}=p
    warnings.push({kind:'overhang',x,z,y,ids:[p.id],
      message:'The center projects at least 3 studs past its supports. Support the edge near '+edge+' before adding weight.'})
  }
  const seen=new Set<string>()
  panels(board,byId,warnings)
  for(const col of board.columns.values()){
    const {x,z}=col[0]
    for(const axis of ['x','z'] as const){
      const xx=x+Number(axis==='x'),zz=z+Number(axis==='z')
      const next=board.column(xx,zz)
      if(!next)continue
      seams(col,next,walls,(y,top,ids,base,cap)=>{
        // A two-stud-thick joint may be visible in several adjacent cells.
        const key=ids.join(',')
        if(seen.has(key))return
        seen.add(key)
        if(tiedInside(ids,byId,neighbors,xx,zz,y,top))return
        const parts=ids.map(id=>byId.get(id)!)
        const across=parts.some(p=>bounds(p).w>bounds(p).d)
        const deep=parts.some(p=>bounds(p).w<bounds(p).d)
        const rows=Math.floor((top-y)/3)
        const corner=across&&deep
        const kind=corner?'corner':'seam'
        const action=corner?'Alternate which wall covers the corner.':
          rows>=6?'Tie the sides with a spanning plate or cross wall.':'Stagger the joints or span them with a plate.'
        const last=Math.max(...ids.map(id=>stepOf.get(id)??0))
        const tie=cap===undefined?undefined:stepOf.get(cap)
        const later=tie!==undefined&&last>0&&tie>last
        if(rows===3&&base!==undefined&&cap!==undefined&&!later)return
        const ties=base===undefined?(cap===undefined?'No direct tie.':'Tied above only.'):
          cap===undefined?'Tied below only.':'Tied above and below.'
        warnings.push({kind:later&&base!==undefined?'temporary':kind,x:xx,z:zz,y,ids,
          ...(base!==undefined?{base}:{}),...(cap!==undefined?{cap}:{}),
          message:'The joint continues for '+rows+' rows. '+ties+' '+
          (later?'Brace through step '+(tie-1)+' until the tie in step '+tie+'. ':'')+action})
      })
    }
  }
  // First instruction step in which all the highlighted parts are present.
  for(const w of warnings){
    const step=Math.max(...w.ids.map(id=>stepOf.get(id)??0))
    if(step)w.step=step
  }
  return {weak,warnings}
}

// Keep the connector reply small, including when a long run has many IDs.
export function advisorySummary(warnings:Advisory[],start=0){
  return {advisoryCount:warnings.length,advisories:warnings.slice(start,start+12).map(w=>({...w,ids:w.ids.slice(0,8)}))}
}
