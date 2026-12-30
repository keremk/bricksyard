import type { Project } from '../project/format.ts'
import { alderwick } from './alderwick.ts'
import { arnavutkoy } from './arnavutkoy.ts'
import { tukTuk } from './bangkok-tuk-tuk.ts'
import { porto } from './porto.ts'

// The sets that come with the app. They are never stored: the first change to
// one makes the owner's own copy (see copies.ts), so a later release can improve
// a ready-made set without touching anybody's work.
const prefix='sample-'
const ready=(id:string,name:string,label:string,build:()=>Project)=>
  ({id,name,label,key:prefix+id,make:():Project=>({...build(),id:prefix+id})})
export const samples=[
  ready('porto-lume','Italian Coastal Village','Porto Lume',porto),
  ready('alderwick','Medieval Castle','Alderwick',alderwick),
  ready('arnavutkoy','Istanbul Waterfront Houses','Arnavutköy',arnavutkoy),
  ready('bangkok-tuk-tuk','Bangkok Tuk Tuk','Thai street',tukTuk)
]
export const starter=samples[1]
export const isSample=({id}:Pick<Project,'id'>)=>id.startsWith(prefix)
export const sampleOf=(id:string|null)=>samples.find(s=>s.id===id||s.key===id)
// Where the editor finds a set again after a reload
export const setLink=(id:string)=>id.startsWith(prefix)?'?sample='+id.slice(prefix.length):'?set='+id
