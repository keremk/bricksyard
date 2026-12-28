// As in Trainset, remember launches and live proposals in this browser. We can't
// check an account in another app. A local file or a copied prompt proves nothing.
import { pref } from './store.ts'

const apps=['claude','chatgpt','claude-code','codex'] as const
export type App=typeof apps[number]
const makers=new Map<string,readonly App[]>([
  ['Claude',['claude','claude-code']],
  ['ChatGPT',['chatgpt']],
  ['Codex',['codex']]
])

// The old "agent" preference also recorded copies and meant CLI for Claude.
// Start fresh with the cloud default instead of assuming those apps are set up.
export function connectedApps():App[]{
  try{
    const list:unknown=JSON.parse(pref.get('apps')??'[]')
    return Array.isArray(list)?list.filter((id):id is App=>apps.includes(id)):[]
  }catch{return []}
}
const save=(list:App[])=>pref.set('apps',JSON.stringify(list))
export function rememberApp(app:App){
  save([app,...connectedApps().filter(id=>id!==app)])
}
export function recognize(by:string){
  const made=makers.get(by)
  if(!made)return
  const known=connectedApps()
  if(!made.some(app=>known.includes(app)))save([...known,made[0]])
}
