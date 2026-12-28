import { Modules } from './modules.ts'
import { workshop } from '../build/kit.ts'
import type { Order,Outcome } from '../live/design.ts'

// An opaque origin, CSP and the outer frame's timeout are the trust boundary.
// A private MessagePort avoids accepting messages posted on the worker global.
self.onmessage=async(e:MessageEvent<Order>)=>{
  const send=e.ports[0].postMessage.bind(e.ports[0]) as (outcome:Outcome)=>void
  self.onmessage=null
  const {title,target,files,seed}=e.data
  const modules=new Modules(files)
  let current=''
  try{
    const {api,finish}=workshop(title,target,seed)
    for(const name of Object.keys(files).sort()){
      current=name
      if(name.startsWith('shared/'))continue
      const mod=await modules.load(name)
      const build=mod.default??mod.build
      if(typeof build!=='function')throw Error('Export default function build(k) in '+name+', or put helper modules in shared/.')
      await build(api)
    }
    send({model:finish()})
  }catch(e){
    const {file,line,message}=modules.explain(e,current)
    send({file,line,error:message.slice(0,700)})
  }
}
