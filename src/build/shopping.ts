import { item,shade,storeShade,type Element } from '../catalog/parts.ts'
import type { Project } from '../project/format.ts'
import { checked } from '../catalog/stock.ts'
export const priceDate=new Date(checked+'T12:00Z').toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})
export const markets=[
  ['en-us','United States'],['en-ca','Canada'],['en-gb','United Kingdom'],['en-au','Australia'],
  ['en-nz','New Zealand'],['de-at','Austria'],['en-be','Belgium'],['bg','Bulgaria'],['hr','Croatia'],
  ['cy','Cyprus'],['en-cz','Czechia'],['da-dk','Denmark'],['en-ee','Estonia'],['en-fi','Finland'],
  ['fr-fr','France'],['de-de','Germany'],['en-gr','Greece'],['en-hu','Hungary'],['en-ie','Ireland'],
  ['it-it','Italy'],['en-lv','Latvia'],['en-lt','Lithuania'],['en-lu','Luxembourg'],['mt','Malta'],
  ['nl-nl','Netherlands'],['pl-pl','Poland'],['en-pt','Portugal'],['ro-ro','Romania'],
  ['en-sk','Slovakia'],['en-si','Slovenia'],['es-es','Spain'],['sv-se','Sweden'],['','Other regions']
] as const
// Two-letter destinations have EU shipping options but no direct local LEGO shop link.
export const localShop=(market:string)=>market.includes('-')&&markets.some(([code])=>code===market)
export const pickABrick=(market:string,id?:string)=>
  'https://www.lego.com/'+(localShop(market)?market+'/':'')+'pick-and-build/pick-a-brick'+(id?'?query='+encodeURIComponent(id):'')
export const brickOwl='https://www.brickowl.com/pick_a_brick'
export interface Line {
  part:Element
  count:number
  owned:number
  need:number
  owner:number
}
export function shopping(p:Pick<Project,'pieces'>,owned:Record<string,number>={}) {
  const lines=new Map<string,Line>()
  let count=0,total=0
  for(const entry of p.pieces)for(const part of item(entry.item).components) {
    total+=part.cents
    count++
    const line=lines.get(part.id)
    if(line)line.count++
    else lines.set(part.id,{part,count:1,owner:entry.id,owned:0,need:0})
  }
  let balance=0,needed=0
  for(const [id,line] of lines){
    const qty=owned[id]??0
    line.owned=Number.isSafeInteger(qty)?Math.max(0,Math.min(qty,line.count)):0
    line.need=line.count-line.owned
    balance+=line.need*line.part.cents
    needed+=line.need
  }
  const rows=[...lines.values()].sort((a,b)=>b.count-a.count||a.part.id.localeCompare(b.part.id))
  return {count,total,balance,needed,rows,distinct:rows.filter(r=>r.need>0).length}
}
export type Order=ReturnType<typeof shopping>
export function pickFiles(order:Pick<Order,'rows'>,maxLines=200) {
  if(!Number.isInteger(maxLines)||maxLines<=0)throw Error('Invalid batch size')
  let rows=order.rows.filter(r=>r.need>0)
  if(rows.some(r=>!Number.isSafeInteger(r.need)||r.need>10000))throw Error('Check the requested quantities.')
  const files:string[]=[]
  // Keep the entire required quantity, using 999 as a conservative transfer
  // cap. Separate batches may require separate orders. Actual limits vary.
  while(rows.length){
    for(let i=0;i<rows.length;i+=maxLines) {
      const group=rows.slice(i,i+maxLines)
      const data=group.map(r=>r.part.id+','+Math.min(999,r.need))
      files.push(['elementId,quantity',...data,''].join('\r\n'))
    }
    rows=rows.filter(r=>r.need>999).map(r=>({...r,need:r.need-999}))
  }
  return files
}
export function checklist(order:Order){
  const quote=(s:string)=>'"'+s.replaceAll('"','""')+'"'
  return ['Element ID,Design ID,Part,Color,Used,Owned,Need,USD each,USD needed,Pick a Brick color',...order.rows.map(({part:p,count,need,owned})=>
    [p.id,p.design,quote(p.name),quote(shade(p.color)),count,owned,need,(p.cents/100).toFixed(2),(need*p.cents/100).toFixed(2),quote(storeShade(p.color))].join(',')),''].join('\r\n')
}
