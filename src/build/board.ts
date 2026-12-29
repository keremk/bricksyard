import type { Piece, Project } from '../project/format.ts'
import { workspace } from '../project/format.ts'
import { item, size, type Item } from '../catalog/parts.ts'

export interface Cell {
  x:number
  z:number
  lo:number
  hi:number
  stud:boolean
  socket:boolean
  // Thin leaf tips sit above the plate but can weave through other leaves.
  rim?:boolean
}
export interface Surface extends Cell { owner:number; layer:number }
export interface Check {
  error:string
  links:Set<number>
  connected:number
}
function rotate(c:Cell,r:number,w:number,d:number):Cell {
  switch(r){
    case 1:return {...c,x:d-1-c.z,z:c.x}
    case 2:return {...c,x:w-1-c.x,z:d-1-c.z}
    case 3:return {...c,x:c.z,z:w-1-c.x}
    default:return c
  }
}
const masks=new Map<string,Cell[]>()
// Minimum free height under each arch by column, measured in whole plates
// from its end toward the middle. Allows for the stud above the lower part.
const archHeadroom:Record<string,number[]>={
  '16577':[0,0,3,4], '15254':[0,0,4], '6182':[0,2], '3659':[0,0]
}
// Top views of asymmetric parts, before rotation. Each o is a full stud
// and socket. + reserves the partial rim, and - is outside the mold.
const round=['+oo+','oooo','oooo','+oo+']
const profiles:Record<string,string[]>={
  '87081':round,'60474':round,
  '30357':['oo+','ooo','ooo'],
  '30565':['oooo','ooo+','ooo+','o++-'],
  '6003':['oooooo','oooooo','oooooo','ooooo+','ooooo+','ooo++-'],
  '11213':['++oo++','+oooo+','oooooo','oooooo','+oooo+','++oo++'],
  '24299':['o+','o+'],'24307':['+o','+o'],
  '43723':['o+','o+','o+'],'43722':['+o','+o','+o'],
  '41770':['o+','o+','o+','o+'],'41769':['+o','+o','+o','+o'],
  '78443':['oo','o+','o+','o+','o+','o+'],'78444':['oo','+o','+o','+o','+o','+o'],
  '30503':['oooo','ooo+','oo+-','o+--'],
  '32059':['oooooo','oooooo','+oooo+','+oooo+']
}
// Stud-grid collision volumes. Pitched surfaces reserve the full column so they
// cannot be used as if they were level. Internal subassembly fits are fixed.
export function cells(i:Item,r:number) {
  const key=i.id+'/'+r
  const cached=masks.get(key)
  if (cached) return cached
  const result:Cell[]=[]
  const {w,d,h,kind}=i
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
    let socket=true,stud=true,lo=0,hi=h
    const profile=profiles[i.code]?.[z][x]
    if(profile==='-')continue
    if(profile==='+')stud=socket=false
    if(kind==='corner'&&z===0&&x===1)continue
    if(kind==='quarter'){
      // Four more cells touch the curved flank without carrying a stud.
      if(x*x+z*z>=16)continue
      if(!(x===0||z===0||x<3&&z<3))stud=socket=false
    }
    if(kind==='arch'&&x>0&&x<w-1){
      socket=false
      lo=archHeadroom[i.code][Math.min(x,w-1-x)]
    }
    if(kind==='tile'||kind==='top'||kind==='figure')stud=false
    // The centered knob of a dome/spire and the rim of a barrel occupy
    // half a plate above nominal height. They cannot accept a full flat roof.
    if(kind==='top'&&['3688','2489','30367c','30151b'].includes(i.code))hi++
    if(kind==='slope')stud=z===0
    if(kind==='hip')stud=x===0&&z===0
    if(kind==='branch') {
      if(x===1&&z===1)stud=socket=false
      else{
        if(x===1 ? z!==0&&z!==3 : z!==1&&z!==2)continue
        socket=x===1&&z===0
      }
    }
    if(kind==='crown'){
      // Narrow connecting stems span the space between the round leaves.
      if(((x===1||x===3)&&z===1)||(x===2&&z===3))stud=socket=false
      else{
        if(x===2 ? z!==2&&z!==5 : x===0||x===4 ? z>=3 : z!==0&&z!==3&&z!==4)continue
        socket=x===2?z===2||z===5:(x===0||x===4)&&(z===0||z===2)
      }
    }
    if(kind==='leaf'){
      stud=socket=x===0 && z===0
    }
    if(kind==='flag'){
      stud=false
      if(x>0) {socket=false;lo=6}
    }
    if(kind==='bridge'){
      stud=false
      // The deck swings up. Prevent later pieces occupying its swept volume.
      if(x>0&&x<7&&z<11)hi=z===0?2:24
    }
    const c=rotate({x,z,lo,hi,stud,socket},r,w,d)
    if(kind==='leaf'&&!socket)c.rim=true
    result.push(c)
  }
  // The door handle extends beyond the frame from 8.75 to 10.25 plates up.
  if(kind==='door')result.push(rotate({x:3,z:-1,lo:8,hi:11,stud:false,socket:false},r,w,d))
  // Standing arms and hair overhang a two-stud stance.
  if(kind==='figure')for(let x=-1;x<3;x++)for(let z=-1;z<=1;z++) {
    if(z===0&&x>=0&&x<=1)continue
    // The fronts of the feet project 1.25 LDU into the next row. A tile
    // level with the foot studs would intersect the toes.
    const toe=z===1&&x>=0&&x<=1
    const hand=z===1&&!toe
    result.push(rotate({x,z,lo:toe?0:hand?4:5,hi:15,stud:false,socket:false},r,w,d))
  }
  masks.set(key,result)
  return result
}
const xy=(x:number,z:number)=>x*1024+z
export class Board {
  columns=new Map<number,Surface[]>()
  constructor(pieces:Piece[]=[],exclude?:number) {
    for(const p of pieces)if(p.id!==exclude)this.insert(p)
  }
  insert(p:Piece) {
    const def=item(p.item)
    for(const c of cells(def,p.r)){
      const x=p.x+c.x, z=p.z+c.z
      const key=xy(x,z)
      let column=this.columns.get(key)
      if(!column)this.columns.set(key,column=[])
      column.push({...c,x,z,lo:p.y+c.lo,hi:p.y+c.hi,owner:p.id,layer:p.y})
    }
  }
  highest(x:number,z:number,layer=Infinity) {
    let high=0
    for(const s of this.columns.get(xy(x,z))??[])if(s.layer<=layer)high=Math.max(high,s.hi)
    return high
  }
  covered(x:number,z:number,y:number) {
    return (this.columns.get(xy(x,z))??[]).some(s=>s.lo===y&&s.socket)
  }
  studOwner(x:number,z:number,y:number) {
    return this.columns.get(xy(x,z))?.find(s=>s.hi===y&&s.stud)?.owner
  }
  column(x:number,z:number){
    return this.columns.get(xy(x,z))
  }
  // Return only sockets that will actually engage a stud. On the table
  // the same centres locate the footprint for the first layer.
  anchors(p:Piece) {
    const points:{x:number;y:number;z:number}[]=[]
    for(const c of cells(item(p.item),p.r)){
      if(!c.socket)continue
      const x=p.x+c.x,z=p.z+c.z,y=p.y+c.lo
      if(y===0||this.columns.get(xy(x,z))?.some(s=>s.owner!==p.id&&s.hi===y&&s.stud))
        points.push({x:x+.5,y,z:z+.5})
    }
    return points
  }
  floor(i:Item,r:number,x:number,z:number,layer=Infinity) {
    let floor=0
    for(const c of cells(i,r))if(c.lo===0&&c.socket){
      for(const s of this.columns.get(xy(x+c.x,z+c.z))??[]){
        // A hand, handle or banner overhead is not a landing surface.
        // A small part can sit below it. inspect() still checks its full height.
        if(s.layer>layer||!s.socket&&!s.stud&&s.lo>s.layer)continue
        floor=Math.max(floor,s.hi)
      }
    }
    return floor
  }
  // Only horizontal top and underside connectors can mate through this path.
  // An overlap, a smooth tile and a bridge across two studs get distinct feedback.
  inspect(p:Piece):Check {
    const i=item(p.item)
    const links=new Set<number>()
    let error='',connected=0,gap=true
    const {w,d}=size(i,p.r)
    if(p.x< -workspace || p.z< -workspace || p.x+w>workspace || p.z+d>workspace)
      return {error:'Outside the build table',links,connected}
    if(p.y<0||p.y+i.h>500)return {error:'Outside the building height',links,connected}
    for(const c of cells(i,p.r)) {
      const col=this.columns.get(xy(p.x+c.x,p.z+c.z))
      if(!col)continue
      const bottom=p.y+c.lo,top=p.y+c.hi
      for(const s of col) {
        if(p.id===s.owner)continue
        if(s.lo<top && bottom<s.hi || s.rim&&s.hi===bottom&&c.socket || c.rim&&s.lo===top&&s.socket) {
          error='Overlaps another piece'
          break
        }
        if(s.hi===bottom&&c.socket){
          gap=false
          if(s.stud){ links.add(s.owner);connected++ }
        }
      }
      if(error)break
    }
    if(!error&&p.y>0&&!connected) error=gap?'Needs support below':'Needs a stud to connect'
    return {error,links,connected}
  }
}
export interface Review {
  issues:{id:number; message:string}[]
  groups:number
  pieces:number
  supportedBy:Map<number,Set<number>>
}
export function review(model:Pick<Project,'pieces'>):Review {
  const board=new Board(model.pieces), issues:Review['issues']=[]
  const parent=new Map<number,number>()
  const supportedBy=new Map<number,Set<number>>()
  let pieces=0
  function root(a:number):number{
    let b=a
    while(parent.has(b))b=parent.get(b)!
    if(b!==a)parent.set(a,b)
    return b
  }
  for(const p of model.pieces) {
    pieces+=item(p.item).components.length
    const {error,links}=board.inspect(p)
    if(error)issues.push({id:p.id,message:error})
    supportedBy.set(p.id,links)
    for(const s of links){
      const a=root(p.id),b=root(s)
      if(a!==b)parent.set(a,b)
    }
  }
  const groups=new Set(model.pieces.map(p=>root(p.id))).size
  return {issues,groups,pieces,supportedBy}
}
export function boxOf(pieces:Piece[]) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,high=0
  if(!pieces.length)return {x:0,z:0,w:25,d:25,h:2}
  for(const p of pieces){
    const it=item(p.item),{w,d}=size(it,p.r)
    left=Math.min(left,p.x);top=Math.min(top,p.z)
    right=Math.max(right,p.x+w);bottom=Math.max(bottom,p.z+d)
    high=Math.max(high,p.y+it.h)
  }
  return {x:(left+right)*.5,z:(top+bottom)*.5,w:right-left,d:bottom-top,h:high}
}
