// What an address may tell the analytics. A set someone made has an ID of its own, the
// preview link of a draft carries a key after the #, and a design link the whole set.
// None of these may leave the browser.

// Views of the app, worth knowing. Bags, steps, part numbers and the like are left out.
const flags=['design','new','sets','edit','editor','instructions','buy','parts','library','assist','privacy']
const campaign=/^utm_(source|medium|campaign|content|term)$/

// The public name of a ready-made set, or nothing for any other ID
export type Known=(id:string)=>string|undefined

export function cleanAddress(address:string,known:Known){
  let url:URL
  try{url=new URL(address)}catch{return ''}
  const kept=new URLSearchParams()
  for(const [name,value] of url.searchParams){
    if(name==='set')kept.set(name,known(value)??'own')
    else if(name==='sample'||name==='show'){
      const sample=known(value)
      if(sample)kept.set(name,sample)
    }else if(flags.includes(name))kept.set(name,'')
    else if(campaign.test(name)&&value)kept.set(name,value)
  }
  const query=kept.toString().replace(/=(?=&|$)/g,'')
  return url.origin+url.pathname+(query&&'?'+query)
}

// Cleans every address of this site, however deep it is in an event. The browser library adds
// several of its own: the current page, the page before and the first page of the visit.
export function cleanEvent(value:unknown,origin:string,known:Known):unknown{
  if(typeof value==='string')return value.startsWith(origin)?cleanAddress(value,known):value
  if(Array.isArray(value))return value.map(v=>cleanEvent(v,origin,known))
  if(value&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype)
    return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,cleanEvent(v,origin,known)]))
  return value
}
