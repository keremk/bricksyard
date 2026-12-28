import { parts,items,choices,shade,storeShade } from '../src/catalog/parts.ts'
import { checked } from '../src/catalog/stock.ts'
import { pickABrick } from '../src/build/shopping.ts'
import { brickLink } from '../src/build/wanted.ts'
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const used=new Set([...items.values()].flatMap(i=>i.components.map(c=>c.id)))
for(const slot of choices)for(const p of slot)used.add(p.id)
const field=s=>typeof s==='string'?'"'+s.replaceAll('"','""')+'"':s
export function evidence(order){
  const header='element_id,lego_design,description,rebrickable_part,rebrickable_color,color,quantity,price_cents_us,checked_utc,availability_us,usage,lookup,observed_source,lego_color,bricklink_part,bricklink_color,bricklink_color_name,bricklink_check_variant'
  const entries=order?.rows??[...parts.values()].map(part=>({part,count:''}))
  const lines=entries.map(({part:p,count})=>{
    const url=pickABrick('en-us',p.id)
    const source=p.source?pickABrick('en-us')+'?appearsIn='+p.source+'&perPage=100':url
    const usage=items.has(p.id)?'single':used.has(p.id)?'assembly':'reserve'
    const bl=brickLink(p)
    return [p.id,p.design,p.name,p.ref,p.color,shade(p.color),count,p.cents,checked,'in_stock_at_check',usage,url,source,
      storeShade(p.color),bl.code,bl.color,bl.name,bl.check?'review':''].map(field).join(',')
  })
  return [header,...lines,''].join('\r\n')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  await writeFile('docs/sourcing/catalog.csv',evidence())
  console.log(used.size+' reachable elements and '+(parts.size-used.size)+' reserve components in the catalog snapshot.')
}
