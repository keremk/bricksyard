import type { Project, V } from '../project/format.ts'
import type { Advisory } from '../build/structure.ts'

export const fileName=/^(?:[a-z][a-z0-9-]{0,20}\/)?[a-z0-9][a-z0-9-]{0,49}\.js$/
export const budget={files:60,each:48_000,total:300_000}
export const errorSize=5000
export type Policy='about'|'exact'|'at-most'
export interface Block {
  name:string
  x:number; z:number; y:number
  w:number; d:number; h:number
  color:string
  shape:'box'|'round'|'gable'
}
// What makes the reference recognizable, and the bricks that will show it
export interface Feature { name:string; look:string; build:string }
export interface Share { name:string; pieces:number }
export interface Layout {
  summary:string
  width:number
  depth:number
  blocks:Block[]
  features?:Feature[]
  sections?:Share[]
}
export interface Verdict { feature:string; result:'matched'|'substituted'|'missing'; note?:string }
export interface Spending {
  sections:{name:string; planned:number; used:number}[]
  unplanned:number
  onCourseFor:number
}
export interface Source { text:string; revision:number }
export interface Report {
  ok:boolean
  count:number
  positions:number
  groups:number
  steps:number
  weak:number
  advisoryCount:number
  advisories:Advisory[]
  cents:number
  lots:number
  width:number; depth:number; height:number
  notes:string[]
  sections:{name:string; count:number}[]
  sectionCount?:number
}
export interface Head {
  id:string
  by?:'Claude'|'Codex'|'ChatGPT'
  // Whether an agent has picked up a draft that the website started
  joined?:boolean
  title:string
  // The agent names a set that starts from an empty table
  untitled?:boolean
  target:number
  policy:Policy
  revision:number
  phase:'brief'|'layout'|'building'|'finished'
  layout?:Layout
  approved?:number
  about:string
  checked?:{revision:number;report:Report}
  // The last revision photographed whole, and how it compares with the reference
  looked?:number
  match?:Verdict[]
  seeded?:boolean
}
export interface Design extends Head {
  files:Record<string,Source>
  seed?:Project
}
export type Ask=
  |{kind:'look';view:'front'|'back'|'top'|'left'|'right'|'home'|'current';center?:V;offset?:V;light?:'day'|'dusk'|'studio';shot?:string;below?:number;sections?:string[]}
  |{kind:'check';advisoryStart?:number}
  |{kind:'parts';start:number;limit:number}
  |{kind:'inspect';start:number;limit:number;stage?:number;box?:number[]}
export type Answer=
  |{error:string}
  |{report:Report;budget?:Spending}
  |{picture:string;text:string}
  |{rows:unknown[];total:number}
export type ToApp=
  |{type:'draft';draft:Head;names:[string,number][];files:Record<string,Source>;seed?:Project}
  |{type:'ask';id:string;ask:Ask;revision:number}
  |{type:'joined';by?:Head['by']}
export type FromApp=
  |{type:'hello';key:string;visible:boolean;have?:Record<string,number>;seeded?:boolean}
  |{type:'seen';visible:boolean}
  |{type:'answer';id:string;revision:number;answer:Answer}
export const indexOf=(draft?:Design)=>Object.fromEntries(Object.entries(draft?.files??{}).map(([name,value])=>[name,value.revision]))
export function combine(before:Design|undefined,message:Extract<ToApp,{type:'draft'}>):Design {
  const files:Design['files']={}
  for(const [name,revision] of message.names){
    const value=message.files[name]??before?.files[name]
    if(!value||value.revision!==revision||!fileName.test(name))throw Error('Missing assembly '+name+'.')
    files[name]=value
  }
  return {...message.draft,files,seed:message.seed??before?.seed}
}
export const ordered=(draft:Design)=>Object.keys(draft.files).sort()
export const codeOf=(draft:Design)=>Object.fromEntries(ordered(draft).map(name=>[name,draft.files[name].text]))
export interface Order {title:string;target:number;files:Record<string,string>;seed?:Project}
// "more" lists the other mistakes. While it is "pending", they follow in a second message.
export type Outcome={model:Project}|{error:string;file?:string;line?:number;pending?:boolean;more?:string}
export const alike=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase()
// Sections still to come will take their share, and the latest one may still grow to it.
// Those before it are done, so what they saved counts.
export function spending(report:Report,plan:Share[]):Spending {
  const sections=plan.map(({name,pieces})=>({name,planned:pieces,
    used:report.sections.filter(s=>alike(s.name,name)).reduce((n,s)=>n+s.count,0)}))
  const latest=report.sections.at(-1)?.name??''
  const unplanned=report.count-sections.reduce((n,s)=>n+s.used,0)
  return {sections,unplanned,onCourseFor:unplanned+sections.reduce((n,s)=>n+(!s.used||alike(s.name,latest)?Math.max(s.used,s.planned):s.used),0)}
}
