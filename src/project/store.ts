// One local document per build, following Trainset's project store. Completed
// edits are queued in revision order. A private window can still export JSON.
import type { Project } from './format.ts'
import { parse } from './transfer.ts'
import { upgradeCourtyard } from '../sets/upgrade.ts'
export interface Kept {id:string;model:Project;saved:number}
const open=()=>new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('brickyard',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('projects',{keyPath:'id'})
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
  request.onblocked=()=>reject(Error('Close other Bricks Yard tabs, then reload.'))
})
async function run<T>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<T>) {
  const db=await open()
  try{
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction('projects',mode)
      const result=work(tx.objectStore('projects'))
      tx.oncomplete=()=>resolve(result.result)
      tx.onabort=()=>reject(tx.error??Error('Unable to save the project.'))
    })
  }finally{db.close()}
}
export const pref={
  get(key:string){try{return localStorage.getItem('brickyard.'+key)}catch{return null}},
  set(key:string,value:string){try{localStorage.setItem('brickyard.'+key,value)}catch{/* optional */}},
  // Notes about one set have its id in their key: owned.<id>, sorted.<id>.<bag>
  move(from:string,to:string){
    try{
      const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)!)
      for(const key of keys)if(key.startsWith('brickyard.')&&(key+'.').includes(from+'.')&&!key.startsWith('brickyard.copy.')){
        localStorage.setItem(key.replace(from,to),localStorage.getItem(key)!)
        localStorage.removeItem(key)
      }
    }catch{/* optional */}
  }
}
export class Projects{
  private recent=new Map<string,Kept>()
  private queue=Promise.resolve()
  canSave=true
  readonly recovery:Project[]=[]
  readonly upgraded=new Set<string>()
  async restore(){
    try{
      const data=await run<Kept[]>('readonly',s=>s.getAll())
      for(const row of data){
        try {
          const checked=upgradeCourtyard(row.model)
          const model=parse(checked,false)
          if(checked!==row.model){
            this.upgraded.add(model.id)
            await run('readwrite',s=>s.put({...row,model}))
          }
          this.recent.set(model.id,{...row,model})
        } catch {this.recovery.push(row.model)}
      }
    }catch{this.canSave=false}
    const current=pref.get('last')
    return (current&&this.recent.get(current)?.model)||this.list()[0]?.model
  }
  list(){
    return [...this.recent.values()].sort((a,b)=>b.saved-a.saved)
  }
  find(id:string){return this.recent.get(id)?.model}
  use(id:string){pref.set('last',id)}
  keep(model:Project){
    const row:Kept={id:model.id,model,saved:Date.now()}
    this.recent.set(model.id,row)
    this.use(model.id)
    return this.queue=this.queue.then(async()=>{
      await run('readwrite',s=>{
        const req:IDBRequest<Kept|undefined>=s.get(model.id)
        req.onsuccess=()=>{
          if(req.result&&req.result.model.revision>=model.revision){
            if(req.result.model.revision>model.revision||JSON.stringify(req.result.model)!==JSON.stringify(model))
              s.transaction.abort()
          }else s.put(row)
        }
        return req
      })
    }).catch(()=>{this.canSave=false})
  }
  erase(id:string){
    this.recent.delete(id)
    return this.queue=this.queue.then(async()=>{await run('readwrite',s=>s.delete(id))}).catch(()=>{this.canSave=false})
  }
}
