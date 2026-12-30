import { z } from './zod.ts'
import { blank,maximum,maximumArea,workspace,designFormat,type Piece,type Project } from '../project/format.ts'
import { item,library,matches,shade,storeShade,sku,choices,figureSlots,canLight } from '../catalog/parts.ts'
import { checked } from '../catalog/stock.ts'
import { Board,review,boxOf } from './board.ts'
import { plan } from './guide.ts'
import { copiesOf,initialPattern } from './repeat.ts'
import { shopping } from './shopping.ts'
import { structure,advisorySummary } from './structure.ts'

const label=z.string().trim().min(1).max(80)
const coordinate=z.int().min(-workspace).max(workspace-1)
const runs=z.int().min(1).max(512)
export { designFormat }
const instruction=z.strictObject({
  item:z.string().min(1).max(95).describe('Exact item string from the catalog, including color.'),
  x:coordinate.describe('Left stud coordinate, increasing to the right.'),
  z:coordinate.describe('Back stud coordinate, increasing to the front.'),
  y:z.int().min(0).max(499).optional().describe('Base height in plates. Omit to rest on existing studs.'),
  r:z.int().min(0).max(3).optional().describe('Clockwise quarter turns looking down. Default 0.'),
  lit:z.boolean().optional().describe('Optional visual effect on windows and transparent pieces.'),
  repeat:z.strictObject({
    across:runs.optional(),deep:runs.optional(),high:runs.optional(),
    gap:z.int().min(0).max(64).optional(),left:z.boolean().optional(),back:z.boolean().optional(),stagger:z.boolean().optional(),
  }).optional().describe('Total copies in each direction including original. Gap is horizontal in studs.'),
})
export const designSchema=z.strictObject({
  format:z.literal(designFormat),
  name:label,
  target:z.int().min(1).max(maximum),
  limit:z.boolean().optional(),
  stages:z.array(z.strictObject({name:label,parts:z.array(instruction).min(1).max(maximum)})).min(1).max(maximum)
})
export type Design=z.infer<typeof designSchema>

// A design, whether pasted or supplied by the local connector, only proposes
// placements. All element references, numbers, prices and geometry come from
// the same catalog used by a hand-built project. Never evaluate incoming code.
export function design(input:unknown):Project{
  const valid=designSchema.safeParse(input)
  if(!valid.success){
    const first=valid.error.issues[0]
    throw Error((first.path.join('.')||'Design')+' — '+first.message)
  }
  const doc=valid.data
  const p=blank(doc.name,doc.target)
  p.limit=!!doc.limit
  p.stages=[]
  const board=new Board()
  let quantity=0,area=0
  function limit(delta:number,addedArea:number){
    if(quantity+delta>maximum)return 'Exceeds 10,000 pieces.'
    if(p.limit&&quantity+delta>p.target)return 'Piece limit reached at '+p.target+' pieces.'
    if(area+addedArea>maximumArea)return 'Exceeds the maximum combined footprint of 500,000 studs.'
    return ''
  }
  function place(q:Piece){
    const def=item(q.item)
    const error=limit(def.components.length,def.w*def.d)||board.inspect(q).error
    if(error)throw Error(`${def.name} at x ${q.x}, z ${q.z}, height ${q.y}. ${error}`)
    board.insert(q)
    p.pieces.push(q)
    quantity+=def.components.length
    area+=def.w*def.d
  }
  for(const [stage,chapter] of doc.stages.entries()){
    p.stages.push(chapter.name)
    for(const [index,s] of chapter.parts.entries()){
      try{
        const def=item(s.item)
        const r=s.r??0
        if(s.lit!==undefined&&!canLight(def))throw Error('This item has no lighting option.')
        const y=s.y??board.floor(def,r,s.x,s.z)
        const q:Piece={item:def.id,id:p.pieces.length+1,x:s.x,z:s.z,y,r,stage,...(s.lit===undefined?{}:{lit:s.lit})}
        place(q)
        if(s.repeat){
          const pattern={...initialPattern,across:1,...s.repeat}
          if(!pattern.stagger&&pattern.across*pattern.deep*pattern.high===1)continue
          const result=copiesOf([q],pattern,stage,limit)
          if(result.error)throw Error(result.error)
          for(const addition of result.additions)place({...addition,id:p.pieces.length+1})
        }
      }catch(e){
        throw Error(`Stage ${stage+1} (${chapter.name}), instruction ${index+1}. ${e instanceof Error?e.message:'Check this brick.'}`)
      }
    }
  }
  // An insertion beneath an existing overhang can create a dependency on
  // a later stage. Follow the same rule as the ordinary file importer.
  const audit=review(p)
  if(audit.issues.length)throw Error(audit.issues[0].message)
  for(const q of p.pieces)for(const id of audit.supportedBy.get(q.id)??[])
    if(p.pieces[id-1].stage>q.stage)throw Error('Put the support at placement '+id+' before placement '+q.id+'.')
  for(const [id,lower] of plan(p).below){
    for(const support of lower)if(support.stage>p.pieces[id-1].stage)
      throw Error(`Place part ${support.id} before the overhang at part ${id}.`)
  }
  return p
}

export function facts(p:Project){
  const bill=shopping(p)
  const {w,d,h}=boxOf(p.pieces)
  const {steps}=plan(p)
  const {weak,warnings}=structure(p.pieces,steps)
  return {name:p.name,pieces:bill.count,placements:p.pieces.length,elementIds:bill.rows.length,
    target:p.target,overTarget:Math.max(0,bill.count-p.target),widthStuds:w,depthStuds:d,heightPlates:h,
    groups:review(p).groups,singleStudBranches:weak.length,steps:steps.length,...advisorySummary(warnings),
    checked,estimatedUSCents:bill.total}
}
export function searchParts(query=''){
  return library.flatMap(s=>s.variants.filter(i=>matches(query,i)).map(i=>({
    item:i.id,name:i.name,color:i.kind==='figure'||i.kind==='bridge'?'Multiple':shade(i.color),
    ...(i.components.length===1&&storeShade(i.color)!==shade(i.color)?{legoColor:storeShade(i.color)}:{}),
    w:i.w,d:i.d,h:i.h,kind:i.kind,components:i.components.map(c=>c.id),cents:i.cents,glow:canLight(i),
  })))
}
export const personOptions=figureSlots.map((name,n)=>({name,options:choices[n].map(e=>({id:e.id,name:e.name,color:shade(e.color)}))}))
export const directions=[
  'Make an original brick design as one JSON object. Use format brickyard/design@1. Give it a name, piece target, boolean limit, and ordered stages. Each stage has a name and a nonempty parts array.',
  'Choose exact item strings from the supplied catalog. Copy the full item string, never a mold number. Do not send code, dimensions, prices, URLs or commentary in the JSON.',
  'Place lower parts first. Each row has item, integer x and z. These are the left and back edges after rotation. x grows right, z toward the front. Each footprint is w by d studs, h plates tall. A brick is 3 plates high.',
  'Optional y is the base height in plates, with 0 on the table. Omit to snap to the highest available surface. Optional r is 0, 1, 2 or 3 clockwise quarter turns from above. Odd turns swap width and depth.',
  'Leave parts inside -256 through 255 in x and z, below 500 plates. Every raised part needs a stud connection. Tiles have smooth tops. Slope studs are at the back. Do not intersect other pieces. Avoid unsupported weight.',
  'Optional repeat contains total counts across (+x), deep (+z) and high (+y), including the original. Default 1 on each axis. gap is extra horizontal spacing in studs. Set left or back to true to reverse a horizontal axis.',
  'Use stagger:true inside repeat only for a rectangular brick wall with at least two adjacent bricks along the long axis, more than one layer, zero gap and a matching half-length brick. This adds half-length end bricks on alternate layers.',
  'Interlock walls by spanning the joints below. Alternate which wall covers each corner. Tie parallel strips across their thickness, span openings with lintels and brace tall walls with floors. Support projections close to their ends. Check each stage before adding the roof. Review structural advisories even if the whole set is connected.',
  'Optional lit is a boolean, only for items with glow. The standard figures, doors, windows and drawbridge are complete units counted by their component IDs. To customize a figure, join person, legs ID, torso ID, head ID and headwear ID with colons. Use one ID from each figure slot, in order.',
  'Stay within the target when limit is true. Count each supplied component once. The digital checks do not certify physical strength, exact tolerances or current stock.',
]
export function beacon():Design{
  return {format:designFormat,name:'Harbor beacon',target:32,limit:true,stages:[
    {name:'Rocky shore',parts:[
      {item:sku('3958',272),x:0,z:0},{item:sku('3031',72),x:1,z:1},
      {item:sku('3069b',41),x:0,z:5,repeat:{across:3}},
      {item:sku('6141',71),x:0,z:0,repeat:{deep:3,gap:1}},
      {item:sku('6141',41),x:5,z:0,repeat:{deep:2,gap:2}},
    ]},
    {name:'Striped tower',parts:[0,1,2,3,4].map(n=>n%2?
      {item:sku('3001',4),x:1,z:1,r:1,repeat:{across:2}}:
      {item:sku('3001',15),x:1,z:1,repeat:{deep:2}})},
    {name:'Lantern',parts:[
      {item:sku('60474',0),x:1,z:1},
      {item:sku('3941',47),x:2,z:2,lit:true},
      {item:sku('4032a',0),x:2,z:2},
      {item:sku('30367c',15),x:2,z:2},
    ]},
  ]}
}
export function designKit(idea:string,target:number) {
  return {request:idea.trim(),target,directions,checked,example:beacon(),figureSlots:personOptions,catalog:searchParts()}
}
