import { Modules } from './modules.ts'
import { Survey } from './survey.ts'
import { Unavailable,workshop,type Kit } from '../build/kit.ts'
import type { Order,Outcome } from '../live/design.ts'

// An opaque origin, CSP and the outer frame's timeout are the trust boundary.
// A private MessagePort avoids accepting messages posted on the worker global.
self.onmessage=async(e:MessageEvent<Order>)=>{
  const send=e.ports[0].postMessage.bind(e.ports[0]) as (outcome:Outcome)=>void
  self.onmessage=null
  const {title,target,files,seed}=e.data
  const modules=new Modules(files)
  const names=Object.keys(files).sort().filter(name=>!name.startsWith('shared/'))
  let current=''
  async function run(name:string,api:Kit){
    current=name
    const mod=await modules.load(name)
    const build=mod.default??mod.build
    if(typeof build!=='function')throw Error('Export default function build(k) in '+name+', or put helper modules in shared/.')
    await build(api)
  }
  try{
    const {api,finish}=workshop(title,target,seed)
    for(const name of names)await run(name,api)
    send({model:finish()})
  }catch(e){
    const first=modules.explain(e,current)
    const {file,line}=first,error=first.message.slice(0,700)
    // The first mistake is safe with the app before the others are looked for.
    send({file,line,error,pending:true})
    const survey=new Survey(first)
    const note=(e:unknown)=>survey.add(modules.explain(e,current),e instanceof Unavailable)
    const {api}=workshop(title,target,seed,note)
    for(const name of names)try{await run(name,api)}catch(e){note(e)}
    send({file,line,error,more:String(survey)})
  }
}
