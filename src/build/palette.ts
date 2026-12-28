import { item,shade,canLight,type Item } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'

export interface Replacement {
  from:number
  to:number
  shape?:string
  ids?:ReadonlySet<number>
}
export function paintable(i:Item){
  return i.kind!=='figure'&&i.kind!=='bridge'
}

// Count complete placements. Window panes travel with the frame. A decorated
// character or the deck of a hinge is never treated as a bucket of loose parts.
export function colorGroups(parts:Piece[]){
  const groups=new Map<number,Map<Item,number>>()
  for(const p of parts){
    const i=item(p.item)
    if(!paintable(i))continue
    let row=groups.get(i.color)
    if(!row)groups.set(i.color,row=new Map())
    row.set(i,(row.get(i)??0)+1)
  }
  return [...groups].map(([color,entries])=>({
    color,entries:[...entries].sort((a,b)=>b[1]-a[1]),
    count:[...entries.values()].reduce((a,b)=>a+b,0),
  })).sort((a,b)=>b.count-a.count||shade(a.color).localeCompare(shade(b.color)))
}
export function targetColors(entries:[Item,number][],shape?:string){
  const qty=new Map<number,number>()
  for(const [i,n] of entries){
    if(shape&&i.code!==shape)continue
    for(const v of i.variants)if(v.color!==i.color)
      qty.set(v.color,(qty.get(v.color)??0)+n)
  }
  return [...qty].sort(([a,x],[b,y])=>y-x||shade(a).localeCompare(shade(b)))
}
export function replaceColor(parts:Piece[],choice:Replacement){
  const {from,to,ids,shape}=choice
  let changed=0,skipped=0
  const unavailable=new Map<Item,number>()
  const pieces=parts.map(p=>{
    if(ids&&!ids.has(p.id))return p
    const src=item(p.item)
    if(!paintable(src)||src.color!==from||from===to||shape&&src.code!==shape)return p
    const dest=src.variants.find(v=>v.color===to)
    if(!dest){
      skipped++
      unavailable.set(src,(unavailable.get(src)??0)+1)
      return p
    }
    // A color change never changes a footprint, a count, or the connectors.
    if(dest.code!==src.code||dest.components.length!==src.components.length)throw Error('Check the replacement shape.')
    const next={...p,item:dest.id}
    if(!canLight(dest))delete next.lit
    changed++
    return next
  })
  return {pieces,changed,skipped,unavailable}
}
