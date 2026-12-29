import type { Element } from '../catalog/parts.ts'
import { brickLinkParts,brickLinkColors,oneWay } from '../catalog/bricklink.ts'
import type { Order } from './shopping.ts'

export const brickLinkUpload='https://www.bricklink.com/v2/wanted/upload.page'
export const brickLinkHelp='https://www.bricklink.com/help.asp?helpID=207'
export const brickLinkPage=(p:Element)=>{
  const {code,color}=brickLink(p)
  return 'https://www.bricklink.com/v2/catalog/catalogitem.page?P='+encodeURIComponent(code)+'&idColor='+color
}
export function brickLink(part:Element){
  const code=brickLinkParts[part.ref]
  const c=brickLinkColors[part.color]
  if(!code||!/^[a-zA-Z0-9._-]+$/.test(code)||!c||!(Number.isSafeInteger(c[0])&&c[0]>0))
    throw Error('Check the BrickLink mapping for element '+part.id+'.')
  return {code,color:c[0],name:c[1],check:oneWay.has(part.ref)}
}

// Only catalog IDs enter the XML. Never include a project title, a note, the
// user's address or a price. Fulfilment and price review happen at the seller.
export function wantedLots(order:Pick<Order,'rows'>) {
  const lots=new Map<string,{code:string;color:number;count:number}>()
  const review:string[]=[]
  for(const {part,need} of order.rows) {
    if(!need)continue
    const {code,color,check}=brickLink(part)
    if(check)review.push(part.id)
    const key=code+'/'+color
    const line=lots.get(key)
    if(line)line.count+=need
    else lots.set(key,{code,color,count:need})
  }
  for(const {count,code} of lots.values()){
    if(!Number.isSafeInteger(count)||count<=0)throw Error('Check the quantity for BrickLink part '+code+'.')
  }
  return {lots:[...lots.values()],review}
}

export function wanted(order:Pick<Order,'rows'>,condition:'new'|'either'='new') {
  const {lots,review}=wantedLots(order)
  const lines=lots.map(({code,color,count})=>{
    return `  <ITEM>
    <ITEMTYPE>P</ITEMTYPE>
    <ITEMID>${code}</ITEMID>
    <COLOR>${color}</COLOR>
    <MINQTY>${count}</MINQTY>${condition==='new'?'\n    <CONDITION>N</CONDITION>':''}
  </ITEM>`
  })
  const xml=['<INVENTORY>',...lines,'</INVENTORY>',''].join('\n')
  return {xml,review,distinct:lots.length}
}
