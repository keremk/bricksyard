import { Board,review } from './board.ts'
import type { Piece } from '../project/format.ts'
import { item, size } from '../catalog/parts.ts'

// Select the parts that would lose their last support when the starting
// bricks move. A roof that also rests on another wall stays with the wall.
export function carried(pieces:Piece[],ids:Iterable<number>) {
  const selected=new Set(ids)
  const {supportedBy}=review({pieces})
  for(const p of [...pieces].sort((a,b)=>a.y-b.y)){
    const links=supportedBy.get(p.id)!
    if(links.size&&Array.from(links).every(id=>selected.has(id)))selected.add(p.id)
  }
  return selected
}

export interface Joint {
  below:number
  above:number
  count:number
  studs:number
  overhang:number
  first:number
  end:number
}
interface Contact {count:number;x:number;z:number}
interface Node {
  id:number
  joined:Map<number,Contact>
  count:number
  x:number
  z:number
  parent:number
  first:number
  low:number
}
type NodeMap=Map<number,Node>
function connections(pieces:Piece[]) {
  const nodes:NodeMap=new Map()
  function node(id:number,count=0,x=0,z=0){
    nodes.set(id,{id,count,x:x*count,z:z*count,joined:new Map(),parent:-1,first:-1,low:-1})
  }
  function link(a:number,b:number,x:number,z:number){
    const from=nodes.get(a)!.joined
    let c=from.get(b)
    if(!c){
      c={count:0,x:0,z:0}
      from.set(b,c)
      nodes.get(b)!.joined.set(a,c)
    }
    c.count++
    c.x+=x
    c.z+=z
  }
  // An extra root represents the table for the joint test only. Separate
  // models sitting beside each other still count as separate assemblies.
  node(0)
  for(const p of pieces){
    const def=item(p.item),{w,d}=size(def,p.r)
    node(p.id,def.components.length,p.x+w*.5,p.z+d*.5)
    if(p.y===0)link(0,p.id,0,0)
  }
  const board=new Board(pieces)
  for(const col of board.columns.values()) {
    col.sort((a,b)=>a.lo-b.lo)
    for(let i=1;i<col.length;i++){
      const lo=col[i-1],hi=col[i]
      if(lo.hi===hi.lo&&lo.stud&&hi.socket)link(lo.owner,hi.owner,hi.x+.5,hi.z+.5)
    }
  }
  return {board,nodes}
}
// Compute the bridges of the undirected stud graph, using an explicit stack
// so even a long chain of alternating plates is safe. Count physical pieces,
// including kit contents, behind each cut. This is a topology check only.
export function studGraph(pieces:Piece[]) {
  const {board,nodes}=connections(pieces)
  let clock=0
  const result:Joint[]=[]
  const stack:{current:Node;children:MapIterator<number>}[]=[]
  function enter(n:Node,parent=-1){
    n.parent=parent
    n.first=n.low=clock++
    stack.push({current:n,children:n.joined.keys()})
  }
  enter(nodes.get(0)!)
  while(stack.length){
    const {current:n,children}=stack.at(-1)!
    const child=children.next()
    if(!child.done){
      const other=nodes.get(child.value)!
      if(n.parent===other.id)continue
      if(other.first<0)enter(other,n.id)
      else n.low=Math.min(n.low,other.first)
      continue
    }
    stack.pop()
    if(n.parent<0)break
    const base=nodes.get(n.parent)!
    if(base.id&&n.low>base.first){
      const contact=n.joined.get(base.id)!
      const offset=Math.hypot(n.x/n.count-contact.x/contact.count,n.z/n.count-contact.z/contact.count)
      result.push({below:base.id,above:n.id,count:n.count,studs:contact.count,overhang:offset,first:n.first,end:clock})
    }
    base.low=Math.min(base.low,n.low)
    base.count+=n.count
    base.x+=n.x
    base.z+=n.z
  }
  const cuts=result.sort((a,b)=>b.count-a.count||b.overhang-a.overhang||a.above-b.above)
  // Keep the table out of paths between bricks. The same sorted columns
  // and contacts are also used when inspecting individual wall seams.
  function* neighbors(id:number){
    for(const next of nodes.get(id)!.joined.keys())if(next!==0)yield next
  }
  return {board,cuts,neighbors}
}
export function joints(pieces:Piece[]) {
  return studGraph(pieces).cuts
}
// Show the base of each narrow chain once. A tall trunk of six round bricks
// is one useful thing to inspect, even though it has six such joints.
export function branches(pieces:Piece[],minimum=8) {
  return narrowBranches(joints(pieces),minimum)
}
export function narrowBranches(all:Joint[],minimum=8) {
  const narrow=all.filter(q=>q.studs===1&&q.count>=minimum)
  let end=0
  const result:Joint[]=[]
  for(const node of narrow.sort((a,b)=>a.first-b.first)){
    if(node.first<end)continue
    result.push(node)
    end=node.end
  }
  return result.sort((a,b)=>b.count-a.count||a.above-b.above)
}
export function assemblies(pieces:Piece[]) {
  const {supportedBy}=review({pieces})
  const links=new Map<number,number[]>(pieces.map(p=>[p.id,[]]))
  for(const [id,lower] of supportedBy)for(const other of lower) {
    links.get(id)!.push(other)
    links.get(other)!.push(id)
  }
  const groups:{ids:Set<number>;count:number}[]=[]
  for(const p of pieces){
    if(!links.has(p.id))continue
    const ids=new Set([p.id])
    for(const id of ids){
      for(const q of links.get(id)!)ids.add(q)
      links.delete(id)
    }
    groups.push({ids,count:0})
  }
  const counts=new Map(pieces.map(p=>[p.id,item(p.item).components.length]))
  for(const g of groups)for(const id of g.ids)g.count+=counts.get(id)!
  return groups.sort((a,b)=>b.count-a.count)
}
