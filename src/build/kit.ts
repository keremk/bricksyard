// The same construction API runs in the isolated browser workshop and the example tests.
// Nothing here draws a part. Every call adds ordinary editable catalog placements.
import { item, library, shapes, size, type Item } from '../catalog/parts.ts'
import { blank, maximum, maximumArea, turn, type Piece, type Project, type V } from '../project/format.ts'
import { Board, cells } from './board.ts'
import { base } from './base.ts'

function integer(n:number, what:string,min=-256,max=500) {
  if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(what+' must be a whole number from '+min+' to '+max+'.')
  return n
}
const length=(n:number)=>integer(n,'Length',1,128)
const nameOf=(name:string)=>{
  if(typeof name!=='string'||!name.trim()||name.length>80)throw Error('Use a name between 1 and 80 characters.')
  return name.trim()
}

type Fill='brick'|'plate'|'tile'
interface Cut { cost:number; n:number; part?:Item; r?:number; split?:[Cut,Cut,number,number] }
const stock=new Map<string,Map<string,Cut>>()
for(const s of library){
  if(!(s.kind==='plate'||s.kind==='tile'||s.kind==='brick'&&s.h===3))continue
  for(const part of s.variants){
    const key=s.kind+'/'+part.color
    const list=stock.get(key)??new Map<string,Cut>()
    for(const r of [0,1]){
      const {w,d}=size(part,r),dims=w+'x'+d
      if(!list.has(dims)||list.get(dims)!.cost>part.cents)list.set(dims,{cost:part.cents,n:1,part,r})
    }
    stock.set(key,list)
  }
}
// Find a low part-count tiling of a rectangle. Break ties on catalog cost. Splits are
// mirrored on alternating courses so odd pieces do not form a vertical seam.
const memo=new Map<string,Cut|null>()
// The shape exists, but not in this color.
export class Unavailable extends Error {}
function cut(kind:Fill,color:number,width:number,depth:number):Cut {
  const key=kind+'/'+color
  const options=stock.get(key)
  if(!options)throw new Unavailable('No rectangular '+kind+'s in color '+color+'. Stocked colors are '+
    [...stock.keys()].filter(k=>k.startsWith(kind+'/')).map(k=>k.split('/')[1]).join(', ')+'.')
  function solve(w:number,d:number):Cut|undefined {
    const dims=w+'x'+d,id=key+'/'+dims
    const exact=options!.get(dims)
    if(exact)return exact
    if(memo.has(id))return memo.get(id)??undefined
    let best:Cut|undefined
    const join=(a:Cut|undefined,b:Cut|undefined,x:number,z:number)=>{
      if(!a||!b)return
      const n=a.n+b.n,cost=a.cost+b.cost
      if(!best||n<best.n||n===best.n&&cost<best.cost)best={n,cost,split:[a,b,x,z]}
    }
    for(let i=1;i<=Math.min(16,w/2);i++)join(solve(i,d),solve(w-i,d),i,0)
    for(let j=1;j<=Math.min(16,d/2);j++)join(solve(w,j),solve(w,d-j),0,j)
    memo.set(id,best??null)
    return best
  }
  const plan=solve(length(width),length(depth))
  if(!plan)throw new Unavailable('Cannot cover '+width+'×'+depth+' with '+kind+'s in color '+color+'. Try changing the color or span.')
  return plan
}
export function identify(code:string|number,color:number) {
  const s=shapes.get(String(code))
  if(!s)throw Error('Unknown shape '+code+'. Call search_bricks for a shape code or use put with a placement ID.')
  const found=s.variants.find(i=>i.color===color)
  if(!found)throw new Unavailable(s.name+' ('+code+') is unavailable in '+color+'. Stocked colors are '+s.variants.map(i=>i.color).join(', ')+'.')
  return found
}

// Building stops at the first mistake. With "note" it reports each mistake and carries on
// as if the brick had fitted, to find the others. That result is never a model to keep.
export function workshop(title:string,target:number,seed?:Project,note?:(problem:Error)=>void) {
  const model=seed?structuredClone(seed):blank(title,target)
  model.name=title
  model.target=target
  model.limit=false
  if(!seed)model.stages=[]
  let board=new Board(model.pieces),stage=-1,total=0,area=0,serial=0
  for(const p of model.pieces) {
    const def=item(p.item)
    total+=def.components.length
    area+=def.w*def.d
    serial=Math.max(serial,p.id)
  }
  function instead<T>(find:()=>T,other:()=>T):T {
    try{return find()}catch(e){
      if(!note||!(e instanceof Unavailable))throw e
      note(e)
      return other()
    }
  }
  const pick=(code:string|number,color:number)=>instead(()=>identify(code,color),()=>shapes.get(String(code))!.variants[0])
  function section(name:string) {
    if(stage>=0&&model.stages[stage]===name)return
    if(model.stages.length>=maximum)throw Error('Too many sections.')
    stage=model.stages.push(nameOf(name))-1
  }
  function clash(p:Piece) {
    const who=new Set<number>()
    for(const c of cells(item(p.item),p.r)){
      for(const s of board.columns.get((p.x+c.x)*1024+p.z+c.z)??[])
        if(s.lo<p.y+c.hi&&p.y+c.lo<s.hi)who.add(s.owner)
    }
    return model.pieces.filter(q=>who.has(q.id)).slice(0,3)
      .map(q=>item(q.item).name+' #'+q.id+' at '+[q.x,q.z,q.y].join(',')+' in '+model.stages[q.stage]).join(' and ')
  }
  function place(id:string,x:number,z:number,y?:number,r=0,lit?:boolean) {
    const def=item(String(id))
    integer(x,'x'); integer(z,'z'); r=turn(integer(r,'rotation',-1000,1000))
    y=y===undefined?board.floor(def,r,x,z):integer(y,'y',0)
    return {item:def.id,x,z,y,r,id:serial+1,stage,...(lit===undefined?{}:{lit:!!lit})} satisfies Piece
  }
  function put(id:string,x:number,z:number,y?:number,r=0,lit?:boolean) {
    if(stage<0)section('Foundation')
    const p=place(id,x,z,y,r,lit)
    const def=item(p.item)
    const {error}=board.inspect(p)
    if(error){
      const other=error.includes('Overlap')?clash(p):''
      const problem=Error(def.name+' ('+id+') at [x,z,y] ['+[p.x,p.z,p.y]+'] r='+p.r+'. '+error+
        (other?' with '+other:'')+'. Top under its sockets is '+board.floor(def,p.r,x,z)+' plates.')
      if(!note)throw problem
      note(problem)
    }
    if(total+def.components.length>maximum||area+def.w*def.d>maximumArea)throw Error('The model exceeds the workspace limit.')
    // In a revision a wall may be replaced under an already-built roof.
    // Put the new supports in time for that roof. Do this after the module
    // finishes so all of its replacements and deletions are accounted for.
    if(!insertedBelow&&cells(def,p.r).some(c=>c.stud&&board.covered(p.x+c.x,p.z+c.z,p.y+c.hi)))
      insertedBelow=true
    model.pieces.push(p)
    board.insert(p)
    total+=def.components.length
    area+=def.w*def.d
    serial++
    return {...p}
  }
  function part(code:string|number,color:number,x:number,z:number,y?:number,r=0,lit?:boolean){
    return put(pick(code,color).id,x,z,y,r,lit)
  }
  function fill(kind:Fill,color:number,x:number,z:number,y:number,w:number,d:number,reverse=false){
    const plan=instead(()=>cut(kind,color,w,d),()=>cut(kind,71,w,d))
    function add(p:Cut,dx:number,dz:number,flipX:boolean,flipZ:boolean,commit=false):boolean {
      if(p.part){
        const {w:pw,d:pd}=size(p.part,p.r!)
        const px=x+(flipX?w-pw-dx:dx),pz=z+(flipZ?d-pd-dz:dz)
        if(commit)put(p.part.id,px,pz,y,p.r)
        else if(board.inspect(place(p.part.id,px,pz,y,p.r)).error)return false
        return true
      }else{
        const [a,b,u,v]=p.split!
        return add(a,dx,dz,flipX,flipZ,commit)&&add(b,dx+u,dz+v,flipX,flipZ,commit)
      }
    }
    // At an overhanging edge, put short pieces on the supported side. Try both
    // axes independently before giving up and explaining the precise conflict.
    const orientations=[[reverse,reverse],[!reverse,reverse],[reverse,!reverse],[!reverse,!reverse]]
    const [fx,fz]=plan.part?orientations[0]:orientations.find(([a,b])=>add(plan,0,0,a,b))??orientations[0]
    add(plan,0,0,fx,fz,true)
    return y+(kind==='brick'?3:1)
  }
  function wall(color:number,x:number,z:number,y:number,span:number,rows:number,axis:'x'|'z'='x'){
    length(span); length(rows)
    if(axis!=='x'&&axis!=='z')throw Error('Use axis "x" or "z".')
    for(let i=0;i<rows;i++){
      const run=(offset:number,n:number)=>fill('brick',color,x+(axis==='x'?offset:0),z+(axis==='z'?offset:0),y,
        axis==='x'?n:1,axis==='z'?n:1,!!(i%2))
      if(i%2&&span>=5&&(!((span-2)%2)||stock.get('brick/'+color)?.has('1x1'))&&stock.get('brick/'+color)?.has('2x1')){
        run(0,2);run(2,span-2)
      }else run(0,span)
      y+=3
    }
    return y
  }
  function shell(color:number,x:number,z:number,y:number,w:number,d:number,rows:number){
    integer(w,'Shell width',3,128);integer(d,'Shell depth',3,128);length(rows)
    for(let i=0;i<rows;i++){
      const a=i%2,b=1-a
      for(const j of [0,d-1])wall(color,x+a,z+j,y,w-a*2,1)
      for(const j of [0,w-1])wall(color,x+j,z+b,y,d-b*2,1,'z')
      y+=3
    }
    return y
  }
  // Opposed sloping eaves. Each higher slope overlaps the rear stud of the previous row.
  function roof(color:number,x:number,z:number,y:number,w:number,d:number){
    const strips=(color:number)=>library.filter(s=>s.kind==='slope'&&s.d===2&&s.h===3)
      .flatMap(s=>s.variants.filter(i=>i.color===color)).sort((a,b)=>b.w-a.w)
    const strip=(color:number,span:number)=>{
      const p=strips(color).find(s=>s.w<=span)
      if(!p)throw new Unavailable('No slope in color '+color+' to span '+span+' studs.')
      return p
    }
    length(w);integer(d,'Roof depth',4,64)
    if(d%2)throw Error('Use an even roof depth.')
    for(let i=0;i<d/2-1;i++){
      for(let j=0;j<w;){
        const p=instead(()=>strip(color,w-j),()=>strip(320,w-j))
        put(p.id,x+j,z+i,y,2)
        put(p.id,x+j,z+d-2-i,y,0)
        j+=p.w
      }
      y+=3
    }
    return y
  }
  function tree(x:number,z:number,y:number,height=3,color=2) {
    integer(height,'Trunk height',1,14)
    for(let i=0;i<height;i++)part('3062b',70,x,z,y+3*i)
    const top=y+height*3
    part(2423,color,x-1,z,top)
    part(2423,color,x-1,z-3,top+1,2)
    return top+2
  }
  // These recipes are shape-independent building blocks. The editor sees
  // only their ordinary catalog parts, including hidden walls and supports.
  function deck(w:number,d:number,color=71,x=0,z=0,y=0){
    const layout=base({width:w,depth:d,color})
    for(const p of layout.pieces)put(p.item,p.x+w/2+x,p.z+d/2+z,p.y+y,p.r)
    return y+layout.layers
  }
  function terrace(color:number,x:number,z:number,y:number,w:number,d:number,rows:number,surface=71){
    const layout=base({width:w,depth:d,color:surface})
    const top=shell(color,x,z,y,w,d,rows)
    // Keep spans short on large decks without filling the whole volume.
    for(let i=5;i<w-2;i+=5)wall(color,x+i,z+1,y,d-2,rows,'z')
    for(const p of layout.pieces){
      if(p.y!==0)continue
      const {w:pw,d:pd}=size(item(p.item),p.r)
      const px=p.x+w/2+x,pz=p.z+d/2+z
      // Some underside strips are narrower than the distance between ribs.
      // Add a pier when a strip misses all the load-bearing walls.
      if(board.inspect(place(p.item,px,pz,top,p.r)).connected===0){
        const a=Math.min(2,pw),b=Math.min(2,pd)
        const cx=px+Math.floor((pw-a)/2),cz=pz+Math.floor((pd-b)/2)
        for(let j=0;j<rows;j++)fill('brick',color,cx,cz,y+j*3,a,b)
      }
    }
    for(const p of layout.pieces)put(p.item,p.x+w/2+x,p.z+d/2+z,p.y+top,p.r)
    return top+layout.layers
  }
  // Rise toward the back at r=0, right at r=1, front at r=2 or left at r=3.
  function stairs(color:number,x:number,z:number,y:number,width:number,steps:number,r=0,rise=1){
    length(width);integer(steps,'Stair count',1,32);integer(rise,'Riser height',1,3)
    r=turn(integer(r,'rotation',-1000,1000))
    for(let i=0;i<steps;i++){
      const w=r%2?steps-i:width,d=r%2?width:steps-i
      for(let j=0;j<(rise===2?2:1);j++){
        y=fill(rise===3?'brick':'plate',color,x+(r===1?i:0),z+(r===2?i:0),y,w,d,!!((i+j)%2))
      }
    }
    return y
  }
  function arcade(color:number,x:number,z:number,y:number,span:number,bays=1,rows=3,axis:'x'|'z'='x'){
    integer(bays,'Number of openings',1,32);integer(rows,'Pier height',1,32)
    if(axis!=='x'&&axis!=='z')throw Error('Use axis "x" or "z".')
    const choices=library.filter(s=>s.kind==='arch'&&s.w===span).flatMap(s=>s.variants)
    const arch=choices.filter(i=>i.color===color).sort((a,b)=>b.h-a.h)[0]
    if(!arch)throw Error('Choose a stocked arch. Try spans of 4, 6 or 8 studs in color 71.')
    const along=axis==='x'
    // Each arch has two end sockets. Bond adjacent ends with one shared pier.
    for(let i=0;i<=bays;i++){
      const offset=span*i-(i?1:0),n=i===0||i===bays?1:2
      wall(color,x+(along?offset:0),z+(along?0:offset),y,n,rows,axis)
    }
    for(let i=0;i<bays;i++)put(arch.id,x+(along?span*i:0),z+(along?0:span*i),y+3*rows,along?0:1)
    return y+3*rows+arch.h
  }
  function round(x:number,z:number,y:number,rows=1,capped=true){
    integer(rows,'Circular courses',1,128)
    // Four 4×4 quarter bricks around their common inside corner.
    for(let i=0;i<rows;i++){
      for(const [a,b,r] of [[0,0,2],[4,0,3],[0,4,1],[4,4,0]])
        part(2577,71,x+a,z+b,y,r)
      y+=3
    }
    if(capped){part(41539,72,x,z,y);y++}
    return y
  }
  const api={
    put,part,fill,wall,shell,section,roof,tree,base:deck,terrace,stairs,arcade,round,
    id:(code:string|number,color:number)=>pick(code,color).id,
    count:()=>total,remaining:()=>target-total,
    plate:(color:number,x:number,z:number,y:number,w:number,d:number)=>fill('plate',color,x,z,y,w,d),
    tile:(color:number,x:number,z:number,y:number,w:number,d:number)=>fill('tile',color,x,z,y,w,d),
    brick:(color:number,x:number,z:number,y:number,w:number,d:number)=>fill('brick',color,x,z,y,w,d),
    window:(x:number,z:number,y:number,color=70,r=0,lit=true)=>part('glazed',color,x,z,y,r,lit),
    door:(x:number,z:number,y:number,color=70,r=0)=>part('entry',color,x,z,y,r),
    person:(id:string,x:number,z:number,y?:number,r=0)=>{
      if(item(id).kind!=='figure')throw Error('Choose a minifigure ID.')
      return put(id,x,z,y,r)
    },
    can:(id:string,x:number,z:number,y?:number,r=0)=>!board.inspect(place(id,x,z,y,r)).error,
    top:(x:number,z:number)=>board.highest(integer(x,'x'),integer(z,'z')),
    pieces:()=>model.pieces.map(p=>({...p})),
    info(id:string){
      const i=item(id)
      return {id:i.id,code:i.code,name:i.name,color:i.color,w:i.w,d:i.d,h:i.h,count:i.components.length,cents:i.cents}
    },
    // Work on an existing set without enumerating its unchanged bricks in the chat.
    remove(ids:number[]){
      const taken=new Set(ids)
      const keep=model.pieces.filter(p=>{
        if(!taken.has(p.id))return true
        const def=item(p.item)
        total-=def.components.length;area-=def.w*def.d
        return false
      })
      model.pieces=keep
      board=new Board(keep)
    },
    recolor(id:number,color:number) {
      const p=model.pieces.find(p=>p.id===id)
      if(!p)throw Error('No placement #'+id)
      const def=item(p.item),next=pick(def.code,color)
      p.item=next.id
      total+=next.components.length-def.components.length
    },
    view(name:string,center:V,offset:V){
      model.shots??=[]
      const shot={name:nameOf(name),center:[...center] as V,offset:[...offset] as V}
      const existing=model.shots.findIndex(s=>s.name===name)
      if(existing>=0)model.shots[existing]=shot
      else model.shots.push(shot)
    },
  }
  let insertedBelow=false
  function finish(){
    if(!model.stages.length)model.stages.push('Foundation')
    if(insertedBelow){
      const byId=new Map(model.pieces.map(p=>[p.id,p]))
      for(const q of [...model.pieces].sort((a,b)=>b.y-a.y)){
        for(const support of board.inspect(q).links){
          const lower=byId.get(support)!
          lower.stage=Math.min(lower.stage,q.stage)
        }
      }
    }
    return model
  }
  return {api:Object.freeze(api),model,finish}
}
export type Kit=ReturnType<typeof workshop>['api']
