import { asset } from '../assets.ts'
import { coreShapes,coreItems,items,library,choices,type Shape } from './parts.ts'

// Prefer a range of familiar colors on first opening the parts drawer.
// A filter always takes precedence over this ordering.
const examples:Record<string,number>={
 '3001':4,'3003':14,'3004':1,'3005':2,'3010':25,'3009':15,'3622':28,'3002':27,'2456':322,'3008':19,'3007':71,
 '14716':70,'3245c':4,'2453b':71,'6111':71,'6112':4,'2465':70,'98283':71,'15533':71,'3062b':4,'3941':70,
 '30136':70,'2357':1,'2577':71,'3020':2,'3022':321,'3023':14,'3024':4,'3021':1,'3623':70,'3710':25,
 '6141':14,'4032a':0,'85861':297,'2420':4,'2431':70,'3068b':272,'3069b':2,'3070b':71,'63864':320,'6636':19,
 '87079':25,'69729':321,'98138':4,'3039':4,'3040b':1,'3037':14,'3678b':72,'60481':4,'3045':70,'3685':272,
 '22388':70,'54200':4,'85984':2,'59900':14,'16577':71,'15254':84,'3659':4,'60592':70,'3633':71,'2489':70,
 '3700':71,'32064a':72,'24866':4,'32607':10,'2423':2,'2417':2
}
const swatches=[1,4,19,70,2,71,14,72,84,321,15,28,272]
export function example(d:Shape) {
  return d.variants.find(v=>v.color===examples[d.code])??
    (d.category==='Bricks'||d.variants.length<=1?d.variants[0]:
      d.variants.find(v=>v.color===swatches[library.indexOf(d)%swatches.length])??
      d.variants.find(v=>v.color!==0)??d.variants[0])
}
// Keep existing atlas indices stable as extra parts are appended.
export const cards=[...new Set([...coreShapes.map(s=>example(s).id),...coreItems,...library.map(s=>example(s).id),...items.keys()])]
// A loose element in a bag can belong to a larger editable object. Photograph
// the actual subpart alone, without making it a standalone placeable brick.
export const componentCards=new Map<string,{owner:string;index:number}>()
for(const parent of items.values())for(const [index,el] of parent.components.entries()){
  if(!items.has(el.id)&&!componentCards.has(el.id))componentCards.set(el.id,{owner:parent.id,index})
}
for(const [index,slot] of choices.entries())for(const el of slot){
  if(componentCards.has(el.id))continue
  const owner='person:'+choices.map((pool,n)=>index===n?el.id:pool[0].id).join(':')
  componentCards.set(el.id,{owner,index})
}
export const sheets=[...cards,...componentCards.keys()]
const indices=new Map(sheets.map((id,n)=>[id,n]))
export const columns=8
export const pageSize=columns**2
export function imageStyle(id:string){
  const n=indices.get(id)
  if(n===undefined)return ''
  const x=n%columns,y=Math.floor(n/columns)%columns
  return `background-image:url(${asset('parts-'+Math.floor(n/pageSize)+'.webp')});background-position:${x*100/(columns-1)}% ${y*100/(columns-1)}%;background-size:${columns*100}% ${columns*100}%`
}
