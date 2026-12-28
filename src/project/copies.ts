import type { Draft } from './draft.ts'
import { newId } from './format.ts'
import { pref,type Projects } from './store.ts'

// As in Trainset, the first change to a ready-made set begins the owner's copy.
// Parts already marked as owned, sorted or built go along with it.
const made=(id:string)=>'copy.'+id
export const copyOf=(id:string,store:Projects)=>store.find(pref.get(made(id))??'')
export function beginCopy(draft:Draft,store:Projects){
  const from=draft.model.id,original=draft.original.name
  const id=newId(),taken=new Set(store.list().map(({model})=>model.name))
  const mine=('My '+original).slice(0,76)
  let name=mine
  for(let n=2;taken.has(name);n++)name=mine+' '+n
  draft.adopt(id,name)
  pref.move('.'+from,'.'+id)
  pref.set(made(from),id)
  return draft.model
}
