import { library,item,size,type Item } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'
import { review } from './board.ts'

export const dimensions=[8,12,16,20,24,32,40,48,56,64]
export const surfaces=[2,10,71,72,19,70,321,1,15,0]
export interface BaseSize {width:number; depth:number; color:number}
export const initialBase:BaseSize={width:16,depth:16,color:2}

interface Plate {part:Item;w:number;d:number;r:number}
interface Row {
  plates:Plate[]
  price:number
}
interface Layout {
  plates:LayoutPiece[]
  price:number
}
type LayoutPiece=Pick<Piece,'item'|'x'|'z'|'r'>
const options:Plate[]=[]
for(const shape of library)if(shape.kind==='plate')for(const part of shape.variants)
  for(const r of part.w===part.d?[0]:[0,1])options.push({part,r,...size(part,r)})

const better=(a:Row|Layout,b?:Row|Layout)=>!b||a.plates.length<b.plates.length||
  a.plates.length===b.plates.length&&a.price<b.price
// The upper surface may combine small edges with much larger central
// plates. Keep only the best split of each rectangle for each color.
type Cut={count:number;price:number;plate?:Plate;split?:[Cut,Cut,number,number]}
const cuts=new Map<number,Cut|null>()
function surface(width:number,depth:number,color:number){
  const choices=options.filter(i=>i.part.color===color&&i.w%2===0&&i.d%2===0)
  function solve(w:number,d:number):Cut|undefined{
    const key=(color*100+w)*100+d
    if(cuts.has(key))return cuts.get(key)??undefined
    const plate=choices.find(v=>v.w===w&&v.d===d)
    if(plate){
      const single={count:1,price:plate.part.cents,plate}
      cuts.set(key,single)
      return single
    }
    let best:Cut|undefined
    const join=(a:Cut|undefined,b:Cut|undefined,x:number,z:number)=>{
      if(!a||!b)return
      const count=a.count+b.count,price=a.price+b.price
      if(!best||count<best.count||count===best.count&&price<best.price)best={count,price,split:[a,b,x,z]}
    }
    for(let i=2;i<=w/2;i+=2)join(solve(i,d),solve(w-i,d),i,0)
    for(let j=2;j<=d/2;j+=2)join(solve(w,j),solve(w,d-j),0,j)
    cuts.set(key,best??null)
    return best
  }
  const pieces:LayoutPiece[]=[]
  const emit=(cut:Cut,x:number,z:number)=>{
    if(cut.plate)pieces.push({x,z,r:cut.plate.r,item:cut.plate.part.id})
    else{
      const [a,b,dx,dz]=cut.split!
      emit(a,x,z)
      emit(b,x+dx,z+dz)
    }
  }
  const layout=solve(width,depth)
  if(!layout)throw Error('Choose a different color or a smaller base.')
  emit(layout,0,0)
  return pieces
}
// For each possible band depth, first find the fewest genuine plates that
// span the width. Then tile the depth with those bands. Try both orientations.
// Among covers with equal counts, prefer the lower US catalog total.
function strips(w:number,d:number,choices:Plate[],blockedX:Set<number>,blockedZ:Set<number>){
  const bands=new Map<number,Row>()
  for(const height of new Set(choices.map(i=>i.d))){
    if(height>d)continue
    const types=choices.filter(i=>i.d===height)
    const best:(Row|undefined)[]=[{plates:[],price:0}]
    for(let x=1;x<=w;x++){
      if(blockedX.has(x))continue
      for(const type of types){
        const prior=best[x-type.w]
        if(!prior)continue
        const plan={plates:[...prior.plates,type],price:prior.price+type.part.cents}
        if(better(plan,best[x]))best[x]=plan
      }
    }
    if(best[w])bands.set(height,best[w]!)
  }
  const best:(Layout|undefined)[]=[{plates:[],price:0}]
  for(let z=1;z<=d;z++){
    if(blockedZ.has(z))continue
    for(const [height,row] of bands){
      const prior=best[z-height]
      if(!prior)continue
      let x=0
      const plates=[...prior.plates]
      for(const {part,w,r} of row.plates){
        plates.push({item:part.id,x,z:z-height,r})
        x+=w
      }
      const plan={plates,price:prior.price+row.price}
      if(better(plan,best[z]))best[z]=plan
    }
  }
  return best[d]
}
function cover(w:number,d:number,choices:Plate[],x=new Set<number>(),z=new Set<number>()) {
  const horizontal=strips(w,d,choices,x,z)
  const vertical=strips(d,w,choices,z,x)
  if(vertical&&better(vertical,horizontal)){
    return vertical.plates.map(p=>({item:p.item,x:p.z,z:p.x,r:1-p.r}))
  }
  if(!horizontal)throw Error('Choose a different color or a smaller base.')
  return horizontal.plates
}
export function base({width,depth,color}:BaseSize){
  if(!dimensions.includes(width)||!dimensions.includes(depth)||!surfaces.includes(color))
    throw Error('Choose a base size and surface from the catalog.')
  const top=surface(width,depth,color)
  const pieces:Piece[]=[]
  const add=(parts:LayoutPiece[],y:number)=>{
    for(const p of parts)pieces.push({...p,id:pieces.length+1,x:p.x-width/2,z:p.z-depth/2,y,stage:0})
  }
  if(top.length>1){
    const x=new Set<number>(),z=new Set<number>()
    for(const p of top){
      if(p.x)x.add(p.x)
      if(p.z)z.add(p.z)
    }
    // A lower plate spans every joint in the surface. Keep the underside
    // level, including the corners, for a freestanding base on a table.
    const supports=options.filter(i=>[71,72,0].includes(i.part.color))
    add(cover(width,depth,supports,x,z),0)
  }
  add(top,pieces.length?1:0)
  const audit=review({pieces})
  if(audit.groups!==1||audit.issues.length)throw Error('The base needs another supporting plate.')
  const cents=pieces.reduce((n,p)=>n+item(p.item).cents,0)
  return {pieces,cents,layers:top.length===pieces.length?1:2}
}
