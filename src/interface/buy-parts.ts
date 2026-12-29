import { exclusion,isPrint } from '../build/brick-quote.ts'
import { legoSearch } from '../build/lego-check.ts'
import type { Line } from '../build/shopping.ts'
import { brickService,deliveryCurrency } from '../build/suppliers.ts'
import { reach,settled,short,type Reach,type Supply } from '../build/supply.ts'
import { brickLink } from '../build/wanted.ts'
import { shade,storeShade } from '../catalog/parts.ts'
import type { Buying,Store,View } from './buying.ts'
import { storeNames } from './buying.ts'
import { $,escape,number,picture,search } from './controls.ts'
import { icon } from './icons.ts'
import { euro,partCount,priceFormatter } from './pricing.ts'
import { places } from './uses.ts'

interface Entry {line:Line;supply:Partial<Record<Store,Supply>>;group:Reach|'replaced'|'asked'}
const both:Record<Entry['group'],string>={replaced:'Replaced',asked:'Not offered, asked for anyway',open:'Not checked',neither:'At neither store',short:'Not enough at either store',
  service:'Only at Brick Service',lego:'Only at LEGO',both:'At both stores'}
const single:Partial<typeof both>={neither:'Not available',short:'Not enough available',both:'Available'}
const order=Object.keys(both) as Entry['group'][]
const normalize=(s:string)=>s.toLowerCase().replaceAll('grey','gray').replaceAll('colour','color')

// The table is the same before a check, after it, and for a last look at one
// store's order. Only its columns differ.
export function partsView(body:HTMLElement,shop:Buying):View{
  const {review,market,sells}=shop
  const money:Record<Store,(cents:number)=>string>={lego:priceFormatter(market),service:euro}
  const asked=shop.checked||shop.busy
  const columns=(['lego','service'] as const).filter(s=>review?s===review:sells[s]&&asked)
  const purchase=review&&shop.purchase
  const lines=purchase?purchase[review]:shop.rows
  const comparable=columns.length===2&&deliveryCurrency(market)==='EUR'
  const quoted=new Map(purchase?.choice?.check?.quote.matches.map(m=>[m.id,m]))
  const swapped=new Map(lines.map(({part:{id}})=>[id,shop.swapped(id)]))
  const entries:Entry[]=lines.map(line=>{
    const id=line.part.id
    const last:Entry['group']=purchase?.asked.some(l=>l.part.id===id)?'asked':swapped.get(id)!.length?'replaced':'both'
    if(review==='service'){
      const service:Supply={state:'ok',count:line.need,cents:quoted.get(id)?.cents,label:'',detail:''}
      return {line,supply:{service},group:last}
    }
    const supply=shop.supply(line)
    if(review)delete supply.service
    return {line,supply,group:review?last:asked?reach(supply.lego,supply.service):'both'}
  })
  const missing=(store:Store)=>entries.filter(e=>e.supply[store]&&short(e.supply[store]))
  const chips=review||!asked?[]:columns.filter(s=>!shop.errors[s]&&missing(s).length)
  if(shop.filter!=='all'&&!chips.includes(shop.filter))shop.filter='all'
  const grouped=review?entries.some(e=>e.group!=='both'):asked&&columns.some(s=>entries.some(e=>e.supply[s]&&settled(e.supply[s])))
  const names=columns.filter(s=>!shop.errors[s]).length<2?{...both,...single}:both

  body.innerHTML=`<div class="buy-tools">${review?`<h2>${storeNames[review]} order</h2>`:''}
      ${search('buy-search','Search '+partCount(lines.length))}
      ${chips.length?`<div class="chips" role="group" aria-label="Show parts">
        <button type="button" data-filter="all">All</button>
        ${chips.map(s=>`<button type="button" data-filter="${s}">Not at ${storeNames[s]} <b>${number(missing(s).length)}</b></button>`).join('')}</div>`:''}
    </div>
    <div class="buy-list"><div class="buy-cols"><span>Part</span><span>Qty</span>${columns.map(head).join('')}</div><div></div></div>`
  body.dataset.columns=String(columns.length)
  const list=$('.buy-list',body),rows=$('.buy-list>div:last-child',body),term=$<HTMLInputElement>('#buy-search',body)
  term.value=shop.query
  for(const button of body.querySelectorAll<HTMLButtonElement>('[data-retry]'))button.onclick=()=>void shop.look()

  function head(store:Store){
    const answers=entries.map(e=>e.supply[store])
    const silent=shop.busy||review?0:answers.filter(s=>s?.state==='unknown').length
    const status=review?money[store](entries.reduce((n,e)=>n+(e.supply[store]?.cents??0),0)):shop.errors[store]?`<button type="button" class="link" data-retry title="${escape(shop.errors[store]!)}">Failed · Retry</button>`:
      silent?`<button type="button" class="link" data-retry title="${storeNames[store]} didn’t answer for ${partCount(silent)}">Retry ${partCount(silent)}</button>`:
      answers.some(s=>s&&settled(s))&&!(shop.busy&&answers.some(s=>s&&!settled(s)))?number(answers.filter(s=>s?.state==='ok').length)+' of '+number(entries.length):
      shop.busy?'Checking…':'Not checked'
    return `<span><strong>${storeNames[store]}</strong>${status}</span>`
  }
  function cell(store:Store,{line,supply}:Entry){
    const s=supply[store],other=supply[store==='lego'?'service':'lego']
    const name=`<span class="sr">${storeNames[store]}: </span>`
    if(!s||s.state==='unchecked'||s.state==='unknown')return `<span class="quiet">${name}${shop.errors[store]?'?':shop.busy?'…':s?.label??'?'}</span>`
    if(s.state==='none')return `<span class="no">${name}${escape(s.label)}</span>`
    const total=s.cents?money[store](s.cents):''
    if(s.state==='partial')return `<span class="no">${name}${s.label}${total?'<small>'+total+'</small>':''}</span>`
    const cheaper=comparable&&!!s.cents&&other?.state==='ok'&&!!other.cents&&s.cents<other.cents
    return `<span class="${cheaper?'best':''}">${name}${total||escape(s.label)}${cheaper?'<span class="sr"> cheaper</span>':''}
      ${total&&line.need>1?'<small>'+money[store](s.cents!/line.need)+' each</small>':''}</span>`
  }
  function row(entry:Entry){
    const {part,need}=entry.line
    return `<div class="buy-item" data-item="${part.id}"><button type="button" class="buy-row" tabindex="-1" aria-expanded="false">
      ${picture(part.id)}<span class="what"><strong>${escape(part.name)}</strong><small>${swapped.get(part.id)!.length&&!review?'<em>Replaced</em> ':''}${escape(shade(part.color))} · #${part.id}</small></span>
      <span class="qty"><span class="sr">Quantity </span>${number(need)}</span>${columns.map(s=>cell(s,entry)).join('')}</button></div>`
  }
  const shown=()=>{
    const s=normalize(shop.query.trim()).replace(/^#/,'').replace(/\s*x\s*(?=\d)/g,' × ')
    const {filter}=shop
    return entries.filter(e=>{
      const {part}=e.line
      return (filter==='all'||e.supply[filter]&&short(e.supply[filter]))&&
        (!s||normalize([part.id,part.name,part.design,shade(part.color),storeShade(part.color),brickLink(part).code].join(' ')).includes(s))
    })
  }
  let visible:Entry[]=[]
  function fill(){
    visible=shown()
    if(grouped)visible.sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group))
    let last:string|undefined
    rows.innerHTML=visible.map(entry=>{
      const start=grouped&&entry.group!==last
      last=entry.group
      const label=review&&entry.group==='both'?'Everything else':names[entry.group]
      return (start?`<h3 class="buy-group" data-group="${entry.group}">${label} <span>${number(visible.filter(e=>e.group===entry.group).length)}</span></h3>`:'')+row(entry)
    }).join('')||'<p class="buy-none">No matching parts</p>'
    for(const button of body.querySelectorAll<HTMLButtonElement>('[data-filter]'))
      button.setAttribute('aria-pressed',String(button.dataset.filter===shop.filter))
    if(shop.active&&!visible.some(e=>e.line.part.id===shop.active))shop.select('')
    expand()
  }
  const find=(id:string)=>list.querySelector<HTMLElement>('[data-item="'+id+'"]')
  // One row takes the Tab key. The arrows move between the others.
  function expand(focus=false){
    for(const old of list.querySelectorAll('.buy-item.open')){
      old.classList.remove('open')
      old.querySelector('.buy-more')?.remove()
      const button=$('.buy-row',old)
      button.setAttribute('aria-expanded','false')
      button.tabIndex=-1
    }
    const current=shop.active?find(shop.active):null
    const stop=current??list.querySelector<HTMLElement>('.buy-item')
    if(!stop)return
    for(const button of list.querySelectorAll<HTMLElement>('.buy-row[tabindex="0"]'))button.tabIndex=-1
    const button=$('.buy-row',stop)
    button.tabIndex=0
    if(!current)return
    current.classList.add('open')
    button.setAttribute('aria-expanded','true')
    current.append(detail(visible.find(e=>e.line.part.id===shop.active)!))
    if(focus)button.focus({preventScroll:true})
    reveal(current)
  }
  function reveal(current=shop.active?find(shop.active):null){
    if(!current)return
    // Keep it clear of the headings that stay at the top.
    const frame=list.getBoundingClientRect(),box=current.getBoundingClientRect()
    const top=frame.top+$('.buy-cols',list).offsetHeight+(grouped?34:0)
    if(box.top<top||box.height>frame.bottom-top)list.scrollTop+=box.top-top
    else if(box.bottom>frame.bottom)list.scrollTop+=box.bottom-frame.bottom
  }

  function where(id:string){
    const bags=places(shop.bench.project(),id)
    if(!bags.length)return ''
    const first=bags.slice(0,3).map(b=>escape(b.name)+(b.count>1?' ×'+number(b.count):'')).join(', ')
    return first+(bags.length>3?' and '+(bags.length-3)+' more':'')
  }
  function sold(store:Store,{line,supply}:Entry){
    const s=supply[store],id=line.part.id
    if(!s||s.state==='unchecked')return `<span>${shop.errors[store]?'Couldn’t check':shop.busy?'Checking…':'Not checked yet'}</span>`
    const list=store==='lego'?shop.lego?.prices.get(id):undefined
    if(s.state==='ok')return `<span>${s.cents?(s.count>1?'<b class="all">'+money[store](s.cents)+' · </b>':'')+money[store](s.cents/s.count)+' each':escape(s.detail||s.label)}</span>`
    return `<span class="${s.state==='unknown'?'':'no'}">${escape(s.detail)}${list&&s.label==='Out of stock'?' · usually '+money.lego(list):''}</span>`
  }
  function site(store:Store,{line}:Entry){
    const {part}=line
    if(store==='lego'){
      const link=legoSearch(market,[part.id])
      return link?`<a href="${link}" target="_blank" rel="noopener noreferrer">Open LEGO ${icon('open',12)}</a>`:'<i></i>'
    }
    // The store has no page for a single part. Its quote page takes a pasted line.
    if(isPrint(part))return '<i></i>'
    const copy=!exclusion(part)
    return `<a href="${brickService}" target="_blank" rel="noopener noreferrer" ${copy?'data-copy data-tip="Copies this part. On their page, choose “Paste a list instead”."':''}>${copy?'Copy & paste at store':'Open store'} ${icon('open',12)}</a>`
  }
  function detail(entry:Entry){
    const {part,count,owned}=entry.line
    const box=document.createElement('div')
    box.className='buy-more'
    const stores=(review?[review]:(['lego','service'] as const).filter(s=>sells[s]))
    const was=swapped.get(part.id)!,used=where(part.id)
    const swap=shop.canSwap(part)
    const removal=shop.bench.removal(part.id)
    box.innerHTML=`<div class="buy-big">${picture(part.id)}</div>
      <dl class="buy-facts">
        ${stores.map(s=>`<dt>${storeNames[s]}</dt><dd>${sold(s,entry)}${site(s,entry)}</dd>`).join('')}
        ${was.map(({from,ids},i)=>`<dt>Replaces</dt><dd class="was"><span>${picture(from.id)}${ids.size<count?number(ids.size)+' × ':''}${escape(from.name)} · ${escape(shade(from.color))}</span>
          <button type="button" class="link" data-back="${i}">Put back</button></dd>`).join('')}
        ${used?`<dt>Used in</dt><dd><span>${used}</span></dd>`:''}
        ${owned?`<dt>You have</dt><dd><span>${number(owned)} of ${number(count)}</span></dd>`:''}
      </dl>
      <div class="buy-acts">
        ${swap?`<button type="button" class="outline" data-swap-part="${part.id}">${icon('replace',16)} Replace</button>`:
          `<span>${shop.fixed(part)?'Part of a fixed assembly':'No compatible replacement'}</span>`}
        ${removal?`<button type="button" class="soft" id="buy-remove">${icon('delete',16)} ${escape(removal.label)}</button>`:''}
      </div>`
    if(swap)$('[data-swap-part]',box).onclick=()=>shop.swap(part.id)
    for(const button of box.querySelectorAll<HTMLElement>('[data-back]'))button.onclick=()=>shop.putBack(was[Number(button.dataset.back)])
    const copy=box.querySelector<HTMLElement>('[data-copy]')
    if(copy)copy.onclick=()=>shop.copy([entry.line])
    if(removal)$('#buy-remove',box).onclick=()=>{
      const acts=$('.buy-acts',box)
      acts.classList.add('confirm')
      acts.innerHTML=`<p>${escape(removal.detail)}</p><button type="button" class="outline danger" id="buy-remove-yes">${escape(removal.label)}</button>
        <button type="button" class="soft" id="buy-remove-no">Keep</button>`
      $('#buy-remove-no',box).onclick=()=>{expand();find(part.id)?.querySelector<HTMLElement>('#buy-remove')?.focus()}
      $('#buy-remove-yes',box).onclick=()=>{
        const error=shop.remove(removal)
        if(error)$('p',acts).textContent=error
      }
      $('#buy-remove-no',box).focus({preventScroll:true})
      acts.scrollIntoView({block:'nearest'})
    }
    return box
  }

  function pick(id:string,focus:boolean,wait=0){
    shop.select(id,wait)
    expand(focus)
  }
  function step(delta:number,wait=0){
    if(!visible.length)return
    const at=visible.findIndex(e=>e.line.part.id===shop.active)
    const next=at<0?0:Math.max(0,Math.min(visible.length-1,at+delta))
    if(next!==at||!delta)pick(visible[next].line.part.id,true,wait)
  }
  list.onclick=e=>{
    const button=(e.target as Element).closest('.buy-row')
    if(!button)return
    const id=button.closest<HTMLElement>('.buy-item')!.dataset.item!
    pick(id===shop.active?'':id,true)
    if(!shop.active)(button as HTMLElement).focus({preventScroll:true})
  }
  list.onkeydown=e=>{
    if(!(e.target as Element).matches('.buy-row')||e.metaKey||e.ctrlKey||e.altKey)return
    const move:Record<string,number>={ArrowDown:1,ArrowUp:-1,Home:-visible.length,End:visible.length}
    if(!(e.key in move))return
    e.preventDefault()
    step(move[e.key],e.repeat?160:0)
  }
  list.onscroll=()=>{shop.scroll=list.scrollTop}
  term.oninput=()=>{shop.query=term.value;fill()}
  for(const button of body.querySelectorAll<HTMLButtonElement>('[data-filter]'))button.onclick=()=>{
    shop.filter=button.dataset.filter as typeof shop.filter
    list.scrollTop=0
    fill()
  }
  const kept=shop.scroll
  fill()
  if(!shop.active)list.scrollTop=kept
  return {
    step,
    reveal,
    back:()=>{
      if(shop.query){
        shop.query=term.value=''
        fill()
        return true
      }
      if(!shop.active)return false
      const id=shop.active
      pick('',false)
      find(id)?.querySelector<HTMLElement>('.buy-row')?.focus({preventScroll:true})
      return true
    }
  }
}
