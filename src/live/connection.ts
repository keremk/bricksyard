import { combine,errorSize,indexOf,type Design,type ToApp,type FromApp,type Answer,type Ask } from './design.ts'
const local=()=>['localhost','127.0.0.1'].includes(location.hostname)
export const draftLink=(hash=location.hash)=>{
  const match=/^#draft=([a-z0-9-]{3,64})\.([0-9a-f]{48})$/.exec(hash)
  return match?{id:match[1],key:match[2]}:undefined
}
type State='connecting'|'online'|'offline'|'expired'|'refused'
export interface Listener {
  change:(draft:Design,signal:AbortSignal)=>Promise<void>
  ask:(ask:Ask)=>Promise<Answer>|Answer
  state:(state:State)=>void
  joined?:(by:Design['by'])=>void
}

// One page can only follow its own draft. Reconnect with the revision of each
// source file. On a replacement, cancel work on the old assembly immediately.
export function follow(link:{id:string;key:string},listener:Listener) {
  // In development, a draft that a cloud chat works on lives on the public connector.
  const cloud=import.meta.env?.DEV&&new URLSearchParams(location.search).has('cloud')
  const origin=local()&&!cloud?'ws://127.0.0.1:5193':location.protocol.replace('http','ws')+'//'+location.host
  let socket:WebSocket|undefined,draft:Design|undefined,retries=0,stopped=false,timer=0,heartbeat=0,heard=0
  let busy=Promise.resolve(),failure='',controller:AbortController|undefined
  const send=(message:FromApp)=>{
    if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message))
  }
  async function receive(msg:ToApp){
    if(msg.type==='ask'){
      await busy
      if(draft?.revision!==msg.revision)return
      let answer:Answer
      try{
        answer=failure?{error:msg.ask.kind==='check'?failure:
          failure.split('\n')[0]+'\nThis revision does not build yet. check_build lists every mistake it can find.'}:await listener.ask(msg.ask)
      }catch(e){answer={error:(e as Error).message}}
      send({type:'answer',id:msg.id,revision:msg.revision,answer})
      return
    }
    if(msg.type==='joined'){
      if(draft)Object.assign(draft,{joined:true,by:msg.by??draft.by})
      listener.joined?.(msg.by)
      return
    }
    if(msg.type!=='draft'||msg.draft.id!==link.id)return
    listener.state('online')
    retries=0
    if(draft&&draft.revision>=msg.draft.revision&&!failure)return
    const next=combine(draft,msg)
    controller?.abort()
    const {signal}=controller=new AbortController()
    draft=next
    failure=''
    busy=listener.change(next,signal).catch(e=>{if(!signal.aborted)failure=String(e.message??e).slice(0,errorSize)})
  }
  const visible=()=>send({type:'seen',visible:!document.hidden})
  const connect=()=>{
    if(stopped)return
    listener.state(retries?'offline':'connecting')
    const ws=socket=new WebSocket(origin+'/connect/'+link.id+(cloud?'?cloud':''))
    ws.onopen=()=>{
      if(socket!==ws)return
      send({type:'hello',key:link.key,visible:!document.hidden,have:indexOf(draft),seeded:!!draft?.seed})
      heard=Date.now()
      heartbeat=window.setInterval(()=>{
        if(Date.now()-heard>85_000)ws.close()
        else if(ws.readyState===WebSocket.OPEN)ws.send('ping')
      },30_000)
    }
    ws.onmessage=e=>{
      if(socket!==ws)return
      heard=Date.now()
      if(e.data==='pong')return
      try{void receive(JSON.parse(e.data)).catch(()=>{draft=undefined;ws.close()})}
      catch{ws.close()}
    }
    ws.onclose=e=>{
      if(socket!==ws)return
      clearInterval(heartbeat)
      socket=undefined
      if(stopped)return
      if(e.code===4001||e.code===4004){
        stopped=true
        listener.state(e.code===4004?'expired':'refused')
        return
      }
      listener.state('offline')
      timer=window.setTimeout(connect,Math.min(15_000,600*2**retries++))
    }
  }
  function stop(){
    stopped=true
    clearTimeout(timer);clearInterval(heartbeat)
    socket?.close();controller?.abort()
    document.removeEventListener('visibilitychange',visible)
  }
  document.addEventListener('visibilitychange',visible)
  window.addEventListener('pagehide',stop,{once:true})
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  connect()
  return stop
}
