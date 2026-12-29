import { legoBatch,legoPath,listingLabels,listingLife,type Listing,type Listings } from '../build/lego-check.ts'
import { deliveryCurrency } from '../build/suppliers.ts'
import { localShop } from '../build/shopping.ts'
import { pref } from '../project/store.ts'

type Hit={status:Listing;checked:number;cents?:number}
const amount=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0
const valid=(status:unknown):status is Listing=>typeof status==='string'&&Object.hasOwn(listingLabels,status)
const cacheKey='lego-listings.v2'

// Listings can be reused across builds because they describe an exact element
// in a specific region. No quantities, checkout state or project data belong here.
export function listingClient(storage:Pick<typeof pref,'get'|'set'>,send:typeof fetch){
  const cache=new Map<string,Hit>()
  const pending=new Map<string,{task:Promise<void>;listeners:Set<()=>boolean>}>()
  const fresh=(time:number)=>Number.isSafeInteger(time)&&time<=Date.now()+60000&&Date.now()-time<listingLife
  let pause=0
  let tail=Promise.resolve()
  try{
    const rows=JSON.parse(storage.get(cacheKey)??'[]')
    if(Array.isArray(rows))for(const [key,hit] of rows){
      if(typeof key==='string'&&valid(hit?.status)&&hit.status!=='unknown'&&fresh(hit.checked)&&(hit.cents===undefined||amount(hit.cents)))cache.set(key,hit)
    }
  }catch{/* Optional local cache. */}
  function save(){
    const entries=[...cache].filter(([,h])=>fresh(h.checked)).slice(-2000)
    storage.set(cacheKey,JSON.stringify(entries))
  }
  async function batch(market:string,ids:string[]){
    if(pause>Date.now())return
    const path=import.meta.env?.DEV?'http://127.0.0.1:5193'+legoPath:legoPath
    try{
      const response=await send(path,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        signal:AbortSignal.timeout(13000),headers:{'Content-Type':'application/json'},body:JSON.stringify({market,ids})})
      const data=await response.json()
      if(response.status===429){
        pause=Date.now()+1000*(Number.isSafeInteger(data.seconds)&&data.seconds>0?data.seconds:60)
        return
      }
      if(!response.ok||data.market!==market||!fresh(data.checked)||!Array.isArray(data.listings)||data.listings.length!==ids.length)return
      if(data.currency!==undefined&&data.currency!==deliveryCurrency(market))return
      const matches=new Map<string,Hit>()
      for(const row of data.listings){
        if(!ids.includes(row.id)||matches.has(row.id)||!valid(row.status))return
        const hit:Hit={status:row.status,checked:data.checked}
        if(data.currency&&amount(row.cents)&&(row.status==='available'||row.status==='soldOut'))hit.cents=row.cents
        matches.set(row.id,hit)
      }
      for(const [id,hit] of matches)if(hit.status!=='unknown'){
        const key=market+'/'+id
        cache.delete(key)
        cache.set(key,hit)
      }
      save()
    }catch{
      // Stop queued requests after a network failure or timeout.
      pause=Date.now()+15000
    }
  }
  async function check(market:string,request:string[],active:()=>boolean=()=>true,requirePrice=false,refresh=false){
    const ids=[...new Set(request)]
    const waiting=new Set<Promise<void>>()
    const missing:string[]=[]
    for(const id of ids){
      const key=market+'/'+id
      const hit=cache.get(key)
      if(refresh)cache.delete(key)
      else if(hit&&fresh(hit.checked)&&(!requirePrice||hit.cents||hit.status==='unmatched'))continue
      const current=pending.get(key)
      if(current){current.listeners.add(active);waiting.add(current.task)}
      else missing.push(id)
    }
    // Serialize bulk requests and share any in-flight ID with preview lookups.
    if(localShop(market))for(let i=0;i<missing.length;i+=legoBatch){
      const group=missing.slice(i,i+legoBatch)
      const listeners=new Set([active])
      const task=tail.then(()=>[...listeners].some(fn=>fn())?batch(market,group):undefined).finally(()=>{
        for(const id of group)pending.delete(market+'/'+id)
      })
      tail=task
      for(const id of group)pending.set(market+'/'+id,{task,listeners})
      waiting.add(task)
    }
    await Promise.all(waiting)
    const listings:Listings=new Map()
    const prices=new Map<string,number>()
    let checked=Date.now()
    for(const id of ids){
      const hit=cache.get(market+'/'+id)
      if(hit&&fresh(hit.checked)){
        listings.set(id,hit.status)
        if(hit.cents)prices.set(id,hit.cents)
        checked=Math.min(checked,hit.checked)
      }else listings.set(id,'unknown')
    }
    return {market,listings,prices,checked,retryAt:pause}
  }
  return check
}

export const checkLego=listingClient(pref,(url,init)=>fetch(url,init))
