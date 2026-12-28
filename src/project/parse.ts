import { item } from '../catalog/parts.ts'
import { review } from '../build/board.ts'
import { format, maximum, maximumArea, newId,type Project,type Piece } from './format.ts'
import { quantity } from './draft.ts'

const int=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max
const name=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0&&s.length<=80
function fail(message:string):never{throw Error(message)}
export function parse(input:unknown,copy=true):Project {
  const d=input as Project
  if(!d||d.format!==format||!name(d.name)||!int(d.target,1,maximum)||typeof d.limit!=='boolean'||!int(d.revision,0,1e12))
    fail('Choose a project saved by Bricks Yard.')
  if(!Array.isArray(d.stages)||!d.stages.length||d.stages.length>maximum||!d.stages.every(name))
    fail('This file has invalid building stages.')
  if(!Array.isArray(d.pieces)||d.pieces.length>maximum)fail('The project exceeds the 10,000-piece workspace.')
  const ids=new Set<number>()
  let occupied=0
  const pieces=d.pieces.map((raw:Piece)=>{
    if(!raw||typeof raw.item!=='string'||raw.item.length>95||!int(raw.id,1,1e10)||ids.has(raw.id)||
      !int(raw.x,-256,255)||!int(raw.z,-256,255)||!int(raw.y,0,500)||!int(raw.r,0,3)||!int(raw.stage,0,d.stages.length-1))
      fail('This file contains an invalid placement.')
    const {id,x,z,y,r,stage,lit}=raw
    if(lit!==undefined&&typeof lit!=='boolean')fail('Check the lighting settings for this placement.')
    ids.add(id)
    let def
    try{def=item(raw.item)}catch{fail('This file needs a part outside the current catalog.')}
    occupied+=def.w*def.d
    if(occupied>maximumArea)fail('This project has too many stud positions to open safely.')
    return {id,x,z,y,r,stage,item:def.id,...(lit!==undefined?{lit}:{})}
  })
  const total=quantity({pieces})
  if(total>maximum||d.limit&&total>d.target)fail('Too many parts for the specified limit.')
  const audit=review({pieces})
  if(audit.issues.length)fail('Check the model before importing. '+audit.issues[0].message+'.')
  const byId=new Map(pieces.map(p=>[p.id,p]))
  for(const p of pieces)for(const id of audit.supportedBy.get(p.id)??[])
    if(byId.get(id)!.stage>p.stage)fail('A building stage depends on a later one.')
  const id=!copy&&typeof d.id==='string'&&/^set-[0-9a-f]{24}$/.test(d.id)?d.id:newId()
  const vec=(v:unknown)=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<6000)
  if(d.shots&&(!Array.isArray(d.shots)||d.shots.length>15||!d.shots.every(s=>s&&name(s.name)&&vec(s.center)&&vec(s.offset))))
    fail('Check saved camera views in this file.')
  return {format,id,shots:d.shots?.map(({name,center,offset})=>({name,center,offset})),name:d.name.trim(),target:d.target,limit:d.limit,
    pieces,stages:[...d.stages],revision:copy?0:d.revision}
}
