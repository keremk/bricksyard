import { item,shade,size } from '../catalog/parts.ts'
import { review, boxOf } from '../build/board.ts'
import { branches } from '../build/connectivity.ts'
import { plan } from '../build/guide.ts'
import type { Project } from '../project/format.ts'
import type { Ask, Report, Policy } from './design.ts'

export function inventory(p:Project) {
  const counts=new Map<string,{element:string;ref:string;design:number;name:string;color:string;quantity:number;unitCents:number}>()
  for(const q of p.pieces){
    const def=item(q.item)
    for(const e of def.components){
      const row=counts.get(e.id)??{element:e.id,ref:e.ref,design:e.design,name:def.components.length>1?e.name:def.name,
        color:shade(e.color),quantity:0,unitCents:e.cents}
      row.quantity++
      counts.set(e.id,row)
    }
  }
  return [...counts.values()].sort((a,b)=>b.quantity-a.quantity||a.element.localeCompare(b.element))
}
export function inspect(p:Project,ask:Extract<Ask,{kind:'inspect'|'parts'}>){
  const {start,limit}=ask
  if(ask.kind==='parts'){
    const rows=inventory(p)
    return {rows:rows.slice(start,start+limit),total:rows.length}
  }
  const b=ask.box
  const rows=p.pieces.filter(q=>{
    if(ask.stage!==undefined&&q.stage!==ask.stage)return false
    if(!b)return true
    const def=item(q.item),{w,d}=size(def,q.r)
    return q.x<b[0]+b[3]&&q.x+w>b[0]&&q.z<b[1]+b[4]&&q.z+d>b[1]&&q.y<b[2]+b[5]&&q.y+def.h>b[2]
  })
  return {rows:rows.slice(start,start+limit).map(q=>({...q,code:item(q.item).code,color:item(q.item).color})),total:rows.length}
}
export function report(p:Project,policy:Policy):Report{
  const {groups,pieces:count,issues}=review(p)
  const {w:width,d:depth,h:height}=boxOf(p.pieces)
  const notes=issues.slice(0,8).map(i=>'#'+i.id+' '+i.message+'.')
  const weak=branches(p.pieces)
  if(!count)notes.push('Place the first assembly.')
  if(groups>1)notes.push(groups+' disconnected groups. Join them with spanning plates or beams.')
  for(const j of weak.slice(0,6)){
    const q=p.pieces.find(v=>v.id===j.above)!
    notes.push(j.count+' pieces held on a single stud at '+[q.x,q.z,q.y]+' (#'+j.above+'). Add another support.')
  }
  let steps=0
  try{steps=plan(p).steps.length}catch(e){notes.push((e as Error).message)}
  if(policy==='exact'&&count!==p.target)notes.push('Exact target '+p.target+'. '+(count>p.target?'Remove ':'Add ')+Math.abs(count-p.target)+' physical pieces.')
  if(policy==='at-most'&&count>p.target)notes.push('Over the maximum by '+(count-p.target)+' pieces.')
  if(policy==='about'&&Math.abs(count-p.target)>Math.max(3,Math.floor(p.target*.1)))notes.push('Stay within 10% of the requested '+p.target+' pieces or agree on a new target.')
  const sections=p.stages.map(name=>({name,count:0}))
  let cents=0
  for(const q of p.pieces){
    const def=item(q.item)
    sections[q.stage].count+=def.components.length
    cents+=def.cents
  }
  // Keep the summary small even if every brick is given its own section.
  const chapters=sections.length>160?{sectionCount:sections.length,sections:sections.slice(0,160)}:{sections}
  return {ok:!notes.length,count,positions:p.pieces.length,groups,steps,weak:weak.length,cents,lots:inventory(p).length,
    width,depth,height,notes,...chapters}
}
