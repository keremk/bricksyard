import type { Design, Order, Outcome } from './design.ts'
import { codeOf } from './design.ts'
import { parse } from '../project/transfer.ts'

// Reuse Trainset's double boundary. The owner page never imports assembly files.
// Every revision is short lived and can only send a candidate local project back.
export async function build(draft:Design,signal?:AbortSignal,timeout=15_000){
  const {code,page}=await import('virtual:box')
  const order:Order={title:draft.title,target:draft.target,files:codeOf(draft),seed:draft.seed}
  const frame=document.createElement('iframe')
  frame.hidden=true
  frame.title='Assembly workshop'
  frame.setAttribute('sandbox','allow-scripts')
  if(page)frame.srcdoc=page
  else frame.src=new URL('box.html',document.baseURI).href
  const channel=new MessageChannel()
  let timer=0,hear:((e:MessageEvent)=>void)|undefined,cancel:(()=>void)|undefined
  try{
    const out=await new Promise<Outcome>((resolve,reject)=>{
      cancel=()=>reject(new DOMException('Superseded','AbortError'))
      if(signal?.aborted)return cancel()
      signal?.addEventListener('abort',cancel,{once:true})
      hear=e=>{
        if(e.source===frame.contentWindow&&typeof e.data?.failed==='string')reject(Error(e.data.failed.slice(0,500)))
      }
      addEventListener('message',hear)
      channel.port1.onmessage=(e:MessageEvent<Outcome>)=>{
        const out=e.data
        if(!('error' in out)||!out.pending)return resolve(out)
        // The first mistake is certain. Wait only briefly for a list of the others.
        clearTimeout(timer)
        timer=window.setTimeout(()=>resolve(out),4000)
      }
      timer=window.setTimeout(()=>reject(Error('Assembly timed out. Check for endless loops or overly large fills.')),timeout)
      frame.onload=()=>frame.contentWindow!.postMessage({code,order},'*',[channel.port2])
      document.body.append(frame)
    })
    if('error' in out)throw Error(([out.file,out.line,out.error].filter(Boolean).join(' · ').slice(0,900)+'\n'+(out.more??'')).trim())
    // Reject invalid output, including any unsupported, overlapping or invented part.
    const model=parse(out.model)
    model.name=draft.title
    model.target=draft.target
    model.limit=draft.policy==='at-most'&&draft.phase==='finished'
    return model
  }finally{
    clearTimeout(timer)
    if(hear)removeEventListener('message',hear)
    if(cancel)signal?.removeEventListener('abort',cancel)
    channel.port1.close()
    frame.remove()
  }
}
