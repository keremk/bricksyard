import { colors, observed } from './stock.ts'
import { storeColors } from './store-colors.ts'
import type { Piece } from '../project/format.ts'

export const sections = ['Bricks','Plates','Tiles','Slopes','Architecture','Nature','People','Details'] as const
export type Section = typeof sections[number]
export type Kind = 'brick'|'plate'|'tile'|'special'|'slope'|'hip'|'top'|'corner'|'quarter'|'arch'|'leaf'|'branch'|'crown'|'figure'|'flag'|'bridge'|'glass'|'door'
export interface Shape {
  code:string
  name:string
  category: Section
  kind: Kind
  w:number
  d:number
  h:number
  variants: Item[]
}
export interface Item extends Shape {
  id:string
  color:number
  components: Element[]
  cents:number
}
export interface Element {
  id:string
  ref:string
  design:number
  color:number
  cents:number
  source:number
  name:string
}
export const parts = new Map<string,Element>()
export const items = new Map<string,Item>()
export const shapes = new Map<string,Shape>()
const componentLookup = new Map<string,Element>()
const key = (part:string,color:number)=>part+'/'+color
for (const [ref,variants] of Object.entries(observed)) {
  for (const [eid,color,cents,design,source] of variants) {
    const id=String(eid)
    const name=ref.startsWith('970c')?'Legs':ref.startsWith('973c')?'Printed torso':/^(3626c|28621)pr/.test(ref)?'Printed head':'Part '+design
    const el:Element={ id,ref,design,color,cents,source,name }
    componentLookup.set(key(ref,color),el)
    parts.set(id,el)
  }
}
export function element(ref:string,color:number): Element {
  const part=componentLookup.get(key(ref,color))
  if (!part) throw Error('No observed element for '+key(ref,color))
  return part
}
export function partById(id:string) {
  const part=parts.get(id)
  if (!part) throw Error('Unknown element ID '+id)
  return part
}
export function item(id:string):Item {
  const def=items.get(id)
  if (def) return def
  if (id.startsWith('person:')) return customFigure(id)
  throw Error('Unknown or unavailable catalog item '+id)
}
export const shade=(id:number)=>colors[id][0]
export const storeShade=(id:number)=>storeColors[id]??shade(id)
export const colorNames=(id:number)=>shade(id)+(shade(id)===storeShade(id)?'':' · LEGO '+storeShade(id))
export const finish=(id:number)=>colors[id][1]
export const isClear=(id:number)=>[34,36,41,46,47,182].includes(id)
export const canLight=(i:Item)=>i.kind==='glass'||i.components.length===1&&isClear(i.color)
export const illuminates=(i:Item,lit?:boolean)=>canLight(i)&&(lit??(i.code==='lattice'||i.code==='3005'&&i.color===47))
export function label(i:Item) {
  return i.kind==='figure'?'Minifigure':i.kind==='bridge'?'Moving deck':shade(i.color)
}
export function size(def: Shape, r:number) {
  return r%2 ? {w:def.d,d:def.w} : {w:def.w,d:def.d}
}
export function bounds(p:Piece) {
  const def=item(p.item)
  return {...size(def,p.r),h:def.h}
}
function shape(code:string,name:string,category:Section,kind:Kind,w:number,d:number,h:number):Shape {
  const def:Shape={code,name,category,kind,w,d,h,variants:[]}
  shapes.set(code,def)
  return def
}
function variant(def:Shape,id:string,color:number,components:Element[]):Item {
  const cents=components.reduce((s,p)=>s+p.cents,0)
  const entry={...def,id,color,cents,components}
  def.variants.push(entry)
  items.set(id,entry)
  return entry
}
function solid(code:string,name:string,category:Section,kind:Kind,w:number,d:number,h:number) {
  const def=shape(code,name,category,kind,w,d,h)
  for(const [,col] of observed[code]) {
    const el=element(code,col)
    el.name=name
    variant(def,el.id,col,[el])
  }
}
type Dimensions=[string,number,number,number?]
function family(category:'Bricks'|'Plates'|'Tiles',kind:'brick'|'plate'|'tile',label:string,dims:Dimensions[]) {
  for(const [code,w,d,h=kind==='brick'?3:1] of dims)
    solid(code,label+' '+d+' × '+w+(h>3?' × '+h/3:''),category,kind,w,d,h)
}
family('Bricks','brick','Brick',[
  ['3001',4,2],['3003',2,2],['3004',2,1],['3005',1,1],['3010',4,1],['3009',6,1],
  ['3622',3,1],['3002',3,2],['2456',6,2],['3008',8,1],['3007',8,2],['14716',1,1,9],
  ['3245c',2,1,6],['2453b',1,1,15],['6111',10,1],['6112',12,1],['2465',16,1],
])
solid('98283','Masonry 1 × 2','Bricks','special',2,1,3)
solid('15533','Masonry 1 × 4','Bricks','special',4,1,3)
solid('3062b','Round brick 1 × 1','Bricks','special',1,1,3)
solid('3941','Round brick 2 × 2','Bricks','special',2,2,3)
solid('30136','Log brick 1 × 2','Bricks','special',2,1,3)
solid('2357','Corner 2 × 2','Bricks','corner',2,2,3)
solid('2577','Round corner 4 × 4','Bricks','quarter',4,4,3)
family('Plates','plate','Plate',[
  ['3020',4,2],['3022',2,2],['3023',2,1],['3024',1,1],['3021',3,2],['3623',3,1],['3710',4,1],
  ['78329',5,1],['3666',6,1],['3460',8,1],['4477',10,1],['60479',12,1],['3795',6,2],
  ['3034',8,2],['3832',10,2],['2445',12,2],['91988',14,2],['4282',16,2],['11212',3,3],
  ['3031',4,4],['3032',6,4],['3035',8,4],['3030',10,4],['3029',12,4],['3958',6,6],
  ['3036',8,6],['3033',10,6],['3028',12,6],['3027',16,6],['41539',8,8],['92438',16,8],['91405',16,16],
])
solid('6141','Round plate 1 × 1','Plates','special',1,1,1)
solid('4032a','Round plate 2 × 2','Plates','special',2,2,1)
solid('85861','Open stud 1 × 1','Plates','special',1,1,1)
solid('2420','Corner plate 2 × 2','Plates','corner',2,2,1)
family('Tiles','tile','Tile',[
  ['2431',4,1],['3068b',2,2],['3069b',2,1],['3070b',1,1],['63864',3,1],['6636',6,1],
  ['4162',8,1],['26603',3,2],['87079',4,2],['69729',6,2],['1751',4,4],['10202',6,6],
])
solid('98138','Round tile 1 × 1','Tiles','top',1,1,1)
for(const [id,w,h] of [['3039',2,3],['3040b',1,3],['3037',4,3],['3678b',2,6],['60481',1,6]] as const)
  solid(id,(h===3?'Slope':'Steep slope')+' 2 × '+w,'Slopes','slope',w,2,h)
solid('3045','Hip slope 2 × 2','Slopes','hip',2,2,3)
solid('3685','Steep hip 2 × 2','Slopes','hip',2,2,9)
solid('3688','Spire 2 × 2','Slopes','top',2,2,6)
solid('22388','Pyramid 1 × 1','Slopes','top',1,1,2)
solid('3044c','Ridge 1 × 2','Slopes','top',1,2,3)
solid('54200','Cheese 1 × 1','Slopes','top',1,1,2)
solid('85984','Cheese 1 × 2','Slopes','top',2,1,2)
solid('59900','Cone 1 × 1','Slopes','special',1,1,3)
for(const [id,w,h] of [['16577',8,6],['15254',6,6],['6182',4,6],['3659',4,3]] as const)
  solid(id,'Arch 1 × '+w+(h===6?' × 2':''),'Architecture','arch',w,1,h)
solid('60592','Window 1 × 2 × 2','Architecture','special',2,1,6)
solid('3633','Lattice fence','Architecture','top',4,1,3)
solid('2489','Barrel','Details','top',2,2,5)
solid('3700','Technic, round','Details','special',2,1,3)
solid('32064a','Technic, cross','Details','special',2,1,3)
solid('24866','Flower','Nature','special',1,1,1)
solid('32607','Leaf cluster','Nature','leaf',2,2,1)
solid('2423','Small branch','Nature','branch',3,4,1)
solid('2417','Tree canopy','Nature','crown',5,6,1)

const names:Record<string,string>={
  '60596':'Door frame','60623':'Paneled door','38320':'Diamond lattice','4495b':'Waving flag','30374':'Bar 4L','3707':'Axle 8L',
  '3844':'Neck guard helmet','89520':'Visor helmet','11256':'Wavy hair','62810':'Tousled hair','64807':'Braided hair','88283':'Mid-length hair','92081':'Combed hair',
}
for(const el of parts.values()) if(names[el.ref]) el.name=names[el.ref]
const glass=shape('lattice','Lattice window','Architecture','glass',2,1,6)
for(const color of [70,0,320,272,288]) variant(glass,'lattice:'+color,color,[element('60592',color),element('38320',0)])
const door=shape('entry','Door & frame','Architecture','door',4,1,18)
for(const color of [70,2]) variant(door,'door:'+color,color,[element('60596',color===2?15:0),element('60623',color)])
const flag=shape('flag','Flag & mast','Details','flag',5,1,13)
for (const color of [4,1,14]) variant(flag,'flag:'+color,color,[
  element('3062b',72),element('30374',0),element('4495b',color),element('85861',297)
])

// Headwear is optional. Legs, torso and head form one editable placement.
export const figureSlots=['Legs','Torso','Head','Headwear'] as const
const figureOptions = [
  (p:Element)=>p.ref.startsWith('970c'), (p:Element)=>p.ref.startsWith('973c'),
  (p:Element)=>/^(3626c|28621)pr/.test(p.ref), (p:Element)=>['3844','89520','11256','62810','64807','88283','92081'].includes(p.ref)
]
export const choices=figureOptions.map(match=>[...parts.values()].filter(match))
function person(id:string,name:string,components:Element[],listed=true) {
  const sh=shape(id,name,'People','figure',2,1,15)
  if(!listed) shapes.delete(id)
  return variant(sh,id,components[1].color,components)
}
function customFigure(id:string) {
  const ids=id.split(':').slice(1)
  if((ids.length!==4&&ids.length!==3)||!ids.every((key,i)=>choices[i].some(option=>option.id===key))) throw Error('Invalid character')
  return person(id,'Custom figure',ids.map(partById),false)
}
for (const [code,name,legs,torso,head,hair] of [
  ['guard','Crown guard','6538809','6554425','6283884','6037507'],
  ['ranger','Royal knight','6538806','6554518','6538823','6037507'],
  ['smith','Blacksmith','4529672','6554504','6434805','6194410'],
  ['merchant','Merchant','4541496','6554504','6223923','6240205'],
  ['sentry','Night guard','6538814','6554507','6642302','6349966'],
  ['elder','Storyteller','4524098','6554504','6224063','6075237'],
  ['maker','Builder','4162916','6219621','6312495','6006514'],
  ['visitor','Visitor','4222693','6152679','6123730','4654944'],
  ['host','Host','9339','6438667','6419110','6194414'],
]) person(code,name,[legs,torso,head,hair].map(partById))

// The stock 8 × 12 test hinge in docs/sourcing/bridge.mpd. Coordinates are
// component centers in studs and the bottom plane in plates, plus the lateral axle.
export interface JointComponent {
  id:string
  x:number
  y:number
  z:number
  r:number
  moving:boolean
}
export const hinge:JointComponent[]=[]
function add(id:string, x:number,y:number,z:number,r=0,moving=false) {
  hinge.push({id,x,y,z,r,moving})
}
for(const z of [3,9]) add('4211408',4,0,z)
for(const x of [1,3,5,7]) add('4569836',x,1,6,1)
for(const x of [2,6]) add('6510178',x,1,8.5)
for(const x of [0.5,7.5]) {
  add('4211088',x,1,3,1)
  add('6178919',x,4,3,1)
}
for(const x of [2,6]) {
  add('4211385',x,1,10)
  add('4211395',x,4,10)
  add('4211395',x,5,10)
  for(const z of [9.5,10.5])add('4211356',x,6,z)
}
add('6397821',4,7,6,1,true)
for(const x of [1.5,6.5])add('4211111',x,4,3,1,true)
for(const z of [4,8])for(let x=1.5;x<7;x++)add('4211194',x,8,z,1,true)
add('370726',4,5.75,3)
const bridge=shape('drawbridge','Drawbridge','Details','bridge',8,12,9)
variant(bridge,'drawbridge',70,hinge.map(p=>partById(p.id)))
// Extra profiles for city, industrial, vehicle and landscape builds. The
// original thumbnail order stays stable as new shapes enter the library.
export const coreShapes=[...shapes.values()]
export const coreItems=[...items.keys()]
variant(door,'door:14',14,[element('60596',70),element('60623',14)])
for(const [code,name,w,h] of [
  ['19121','Ornamental fence',4,6],['15332','Spindle fence',4,6],
  ['87552','Wall panel 1 × 2 × 2',2,6],['87544','Wall panel 1 × 2 × 3',2,9],
  ['14718','Wall panel 1 × 4 × 2',4,6],['59349','Wall panel 1 × 6 × 5',6,15],
  ['60593','Window 1 × 2 × 3',2,9],
] as const)solid(code,name,'Architecture','special',w,1,h)
for(const [code,name,w,h] of [
  ['3185','Garden fence',4,6],['6231','Corner panel',1,3],['4865b','Low wall 1 × 2',2,3],['15207','Low wall 1 × 4',4,3],
] as const)solid(code,name,'Architecture','top',w,1,h)
for(const [code,frame,pane,h] of [['glazed','60592','60601',6],['tall','60593','60602',9]] as const){
  const window=shape(code,h===6?'Glazed window':'Tall glazed window','Architecture','glass',2,1,h)
  const insert=element(pane,47)
  insert.name='Clear pane 1 × 2 × '+h/3
  for(const v of shapes.get(frame)!.variants)variant(window,code+':'+v.color,v.color,[...v.components,insert])
}
for(const [code,name,w,d] of [
  ['24246','Half-circle tile',1,1],['25269','Quarter tile',1,1],['14769','Round tile 2 × 2',2,2],
  ['2412b','Grille tile 1 × 2',2,1],['99563','Ingot 1 × 2',2,1],
] as const)solid(code,name,'Tiles','top',w,d,1)
for(const [code,name,w,d] of [
  ['30357','Curved plate 3 × 3',3,3],['30565','Curved plate 4 × 4',4,4],['6003','Curved plate 6 × 6',6,6],
  ['60474','Round plate 4 × 4',4,4],['11213','Round plate 6 × 6',6,6],
  ['24299','Left wedge 2 × 2',2,2],['24307','Right wedge 2 × 2',2,2],
  ['43723','Left wedge 3 × 2',2,3],['43722','Right wedge 3 × 2',2,3],
  ['41770','Left wedge 4 × 2',2,4],['41769','Right wedge 4 × 2',2,4],
  ['78443','Left wedge 6 × 2',2,6],['78444','Right wedge 6 × 2',2,6],
  ['30503','Cut corner 4 × 4',4,4],['32059','Wedge plate 4 × 6',6,4]
] as const)solid(code,name,'Plates','special',w,d,1)
solid('87081','Round brick 4 × 4','Bricks','special',4,4,3)
solid('30367c','Dome 2 × 2','Details','top',2,2,3)
solid('30151b','Tall dome 2 × 2','Details','top',2,2,5)
solid('2343','Goblet','Details','top',1,1,5)
solid('64644','Telescope','Details','special',1,1,5)
export const library=[...shapes.values()]
export function sku(ref:string,color:number) {
  const id=element(ref,color).id
  if(!items.has(id)) throw Error('Only available inside an assembly: '+ref)
  return id
}
const words=(s:string)=>s.toLowerCase().replaceAll('grey','gray')
  .replace(/#(?=\d)/g,'').replace(/(\d)\s*(?:x|×)\s*(?=\d)/g,'$1x').trim()
const searchable=new WeakMap<Item,string>()
function text(v:Item) {
  let value=searchable.get(v)
  if(!value){
    value=words([v.name,v.code,v.category,v.kind==='figure'?'minifigure minifig person':'',
      ...v.components.flatMap(p=>[p.name,colorNames(p.color),p.ref,p.id])].join(' '))
    searchable.set(v,value)
  }
  return value
}
// One variant must satisfy every term, including an optional color filter.
// In particular a red element ID must never resolve to the blue variant.
export function matches(needle:string,v:Item,color=-1){
  if(color!==-1&&(v.kind==='figure'||v.kind==='bridge'||v.color!==color))return false
  const q=words(needle)
  if(!q)return true
  return q.split(/\s+/).every(token=>/^\d{3,}$/.test(token)?
    v.code===token||v.components.some(p=>p.id===token||p.ref===token||String(p.design)===token):
    text(v).includes(token))
}
export function lookup(needle:string,def:Shape,color=-1) {
  return def.variants.some(v=>matches(needle,v,color))
}
