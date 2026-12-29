import { shade,storeShade } from '../catalog/parts.ts'
import { exclusion,isPrint } from '../build/brick-quote.ts'
import { legoSearch,listingLabels,type Issue,type Listings } from '../build/lego-check.ts'
import { markets } from '../build/shopping.ts'
import { alternatives,type Plan } from '../build/sourcing.ts'
import { $,escape,number,picture,search } from './controls.ts'
import type { Inspection,Review } from './inspect-parts.ts'
import { icon } from './icons.ts'
import { priceFormatter } from './pricing.ts'
import { partCheck } from './quote-check.ts'

export interface ModelActions {
  highlight:(request:Inspection)=>void
  removal:(id:string)=>{label:string;detail:string;apply:(review:Review)=>string}|undefined
}
export interface Actions extends ModelActions {fixed:Set<string>}
type Row=Plan['rows'][number]
export interface Position {active:string;query:string;filter:boolean}

export function resolution(body:HTMLElement,market:string,lego:boolean,remaining:boolean,quoted:boolean,actions:Actions,plan:Plan,
  issues:Map<string,Issue>,review:Review|undefined,state:Position,resync:()=>void,quotedOnly=false){
  const destination=markets.find(m=>m[0]===market)![1]
  const reviewed=new Set(review?.ids)
  const resume=!!review&&plan.rows.some(r=>reviewed.has(r.line.part.id))
  const concern=(r:Row)=>resume?reviewed.has(r.line.part.id):lego?issues.has(r.line.part.id):quoted?!!r.rest:!!exclusion(r.line.part)
  const filterLabel=resume?'In review':lego?'Reported issues':quoted?'Outside quote':'Excluded'
  const all=quotedOnly?plan.rows.filter(r=>r.exact):remaining?plan.rows.filter(r=>r.rest):plan.rows
  const scope=all.filter(concern)
  const filterable=!quotedOnly&&scope.length>0&&scope.length<all.length
  if(resume){
    const order=new Map(review!.ids.map((id,i)=>[id,i]))
    scope.sort((a,b)=>order.get(a.line.part.id)!-order.get(b.line.part.id)!)
  }
  const money=priceFormatter(market)
  const euro=priceFormatter('es-es')
  let prices=new Map<string,number>()
  let listings:Listings=new Map()
  let selected:Set<string>|undefined
  function mark(list:Listings,units=prices){
    prices=units
    listings=list
    for(const button of queue.querySelectorAll<HTMLButtonElement>('[data-part]')){
      const id=button.dataset.part!
      const status=listings.get(id)
      const flag=button.querySelector<HTMLElement>('.lego-flag')!
      const message=issues.has(id)?'Reported issue':status==='soldOut'?'Out of stock':
        status==='unmatched'?'No exact result':status==='unknown'?'Unverified':
        status==='available'&&!units.has(id)?'No price':''
      flag.textContent=message?(lego?'':'LEGO · ')+message:''
      flag.hidden=!message
      button.toggleAttribute('data-warning',!!message)
    }
    const result=detail.querySelector<HTMLElement>('#lego-result')
    if(!result)return
    const id=state.active,issue=issues.get(id),status=listings.get(id)
    const unit=prices.get(id)
    const price=detail.querySelector<HTMLElement>('#lego-unit')
    if(price){
      const row=all.find(r=>r.line.part.id===id)!
      const qty=lego&&!remaining?row.line.need:row.rest
      price.textContent=unit?(status==='soldOut'?'List price '+money(unit):qty>1?money(unit)+' × '+number(qty)+' = '+money(unit*qty):money(unit)+' each'):
        status==='available'?'Price unverified':''
      price.hidden=!price.textContent||!!issue
    }
    result.className=issue||status&&status!=='available'?'problem':status==='available'?'positive':'muted'
    result.textContent=issue?'Reported for '+number(issue.quantity)+' · '+issue.error:
      status?listingLabels[status]+(status==='available'?' · Quantity unverified':''):
      lego?'Quantity unverified':'Stock unverified'
  }
  const name=lego?'LEGO Pick a Brick':'Brick Service'
  function serviceSummary(r:Row){
    if(exclusion(r.line.part)||!quoted)return exclusion(r.line.part)?'Excluded':'Unchecked'
    return number(r.exact)+' of '+number(r.line.need)+(plan.expired?' saved':' quoted')
  }
  body.innerHTML=`<div class="source-grid">
    <section class="source-queue">
      ${filterable?`<div class="source-views" role="group" aria-label="Show parts">
        <button class="soft" data-scope="open">${filterLabel}</button>
        <button class="soft" data-scope="all">All parts</button></div>`:''}
      <button class="edit-parts" id="reset-listing" hidden>${icon('left',13)} Back to list</button>
      ${search('source-search','Search parts, colors or IDs')}
      <div id="source-parts"></div>
    </section>
    <section id="source-detail"></section>
  </div>`
  const queue=$('#source-parts',body),detail=$('#source-detail',body)
  const query=$<HTMLInputElement>('#source-search',body)
  query.value=state.query
  const controls=body.querySelectorAll<HTMLButtonElement>('[data-scope]')
  const visible=()=>{
    const term=state.query.toLowerCase().trim().replace(/^#/,'')
    return (selected?all.filter(r=>selected!.has(r.line.part.id)):state.filter&&filterable?scope:all).filter(r=>{
      const p=r.line.part
      return !term||[p.id,p.name,p.design,shade(p.color),storeShade(p.color)].join(' ').toLowerCase().includes(term)
    })
  }
  function focusRow(){
    const row=queue.querySelector<HTMLElement>('[aria-pressed=true]')
    if(!row)return
    const card=row.getBoundingClientRect(),list=queue.getBoundingClientRect()
    if(card.top<list.top)queue.scrollTop+=card.top-list.top
    if(card.bottom>list.bottom)queue.scrollTop+=card.bottom-list.bottom
    if(card.left<list.left||card.right>list.right)queue.scrollLeft+=card.left-list.left
  }
  function activate(row:Row){
    state.active=row.line.part.id
    for(const button of queue.querySelectorAll<HTMLButtonElement>('[data-part]'))
      button.setAttribute('aria-pressed',String(button.dataset.part===state.active))
    inspect(row)
    mark(listings)
  }
  function show(){
    for(const b of controls)b.setAttribute('aria-pressed',String(!selected&&(b.dataset.scope==='open')===state.filter))
    const reset=$('#reset-listing',body)
    reset.hidden=!selected
    reset.onclick=()=>select(undefined)
    const list=visible()
    queue.innerHTML=list.map(r=>{
      const {part,need}=r.line
      const attention=lego?issues.has(part.id):quotedOnly?false:quoted?r.rest>0:!!exclusion(part)
      const label=quotedOnly?'× '+number(r.exact):lego?'× '+number(remaining?r.rest:need):quoted?
        r.rest?r.exact?number(r.rest)+' short':'× '+number(need):plan.expired?'Saved':'Quoted':attention?'Excluded':'× '+number(need)
      return `<button type="button" data-part="${part.id}">${picture(part.id)}
        <span><strong>${escape(part.name)}</strong><small>${escape(shade(part.color))} · #${part.id}</small></span>
        <span class="${attention?'problem':quoted&&!lego&&!plan.expired?'positive':'muted'}">${label}<small class="lego-flag" hidden></small></span></button>`
    }).join('')
    if(!list.length){detail.innerHTML='<p>No parts match your search.</p>';return}
    const current=list.find(r=>r.line.part.id===state.active)??list[0]
    queue.querySelectorAll<HTMLButtonElement>('[data-part]').forEach((button,i)=>button.onclick=()=>{
      activate(list[i])
      focusRow()
    })
    activate(current)
    focusRow()
  }
  function select(ids?:string[]){
    selected=ids?new Set(ids):undefined
    if(!ids)for(const button of body.parentElement!.querySelectorAll('#lego-summary button[aria-pressed]'))
      button.setAttribute('aria-pressed','false')
    if(ids)state.active=ids[0]
    state.query=query.value=''
    show()
  }
  for(const button of controls)button.onclick=()=>{
    state.filter=button.dataset.scope==='open'
    if(selected)select(undefined)
    else show()
  }
  query.oninput=()=>{state.query=query.value;show()}
  function showInModel(replace:boolean){
    const entries=visible().map(r=>({line:r.line,context:name+' · '+(lego?
      issues.has(r.line.part.id)?'Issue reported':listingLabels[listings.get(r.line.part.id)??'unknown']:serviceSummary(r))}))
    const index=entries.findIndex(r=>r.line.part.id===state.active)
    if(index<0)return
    actions.highlight({market,issues,entries,index,replace,quoted:quoted||!!review?.recheck,fixed:actions.fixed,returnTo:id=>{
      state.active=id
      resync()
      if(body.isConnected)show()
      return $('#find-model,#recompare')
    }})
  }
  function inspect(row:Row){
    const {line,rest,reason}=row
    const {part,need}=line
    const link=legoSearch(market,[part.id])
    const replace=!actions.fixed.has(part.id)&&alternatives(part).length>0
    const serviceNote=serviceSummary(row)
    const note=quotedOnly&&rest?number(row.exact)+' quoted · '+number(rest)+' outside this quote':
      exclusion(part)||(!quoted||!rest?serviceNote:serviceNote+' · '+reason)
    const unresolved=!quotedOnly&&(lego||!!rest&&(quoted||!!exclusion(part)||resume))
    const removal=unresolved?actions.removal(part.id):undefined
    const differentName=storeShade(part.color)!==shade(part.color)
    detail.innerHTML=`<div class="part-heading">
      <div class="part-tile">${picture(part.id)}</div>
      <div><h2>${escape(part.name)}</h2>
        <p>${escape(shade(part.color))} · #${part.id}</p>
        ${isPrint(part)?'<small>Illustrative print</small>':''}</div>
      <strong>× ${number(quotedOnly?row.exact:remaining?rest:need)}</strong>
    </div>
    <div class="part-result">
      <div><strong>${name}</strong>${lego?'<span id="lego-result"></span>':`<span class="${(!rest||quotedOnly)&&!plan.expired?'positive':quoted||exclusion(part)?'problem':'muted'}">${escape(note)}</span>`}
        ${quotedOnly&&row.match?.cents?`<strong>${euro(row.match.cents)} for ${number(row.exact)}</strong>`:''}</div>
      ${link&&unresolved?`<section class="lookup">
        <div><a id="lego-search" href="${link}" target="_blank" rel="noopener noreferrer">View #${part.id} at LEGO ${escape(destination)} ${icon('open',13)}</a>
          ${lego?'':'<span id="lego-result"></span>'}
          <strong id="lego-unit" hidden></strong>
          <small>Design ${part.design}${differentName?' · LEGO color '+escape(storeShade(part.color)):''}</small></div>
      </section>`:''}
      ${lego&&market&&location.protocol!=='file:'?'<section id="alternative-check"></section>':''}
    </div>
    <div class="part-tools">
      <button id="find-model" class="outline">${icon('cube',16)} Show in model</button>
      ${replace?`<button class="outline" id="see-swaps">${icon('replace',17)} Try replacement</button>`:''}
    </div>
    ${removal?`<button id="remove-part" class="soft">${icon('delete',15)} ${removal.label}</button><div id="confirm-remove" hidden></div>`:
      actions.fixed.has(part.id)?'<small class="fixed-note">Part of a fixed assembly</small>':''}`
    const fallback=detail.querySelector<HTMLElement>('#alternative-check')
    if(fallback){
      if(quoted&&!row.match&&!exclusion(part))fallback.remove()
      else if(quoted&&!plan.expired)fallback.textContent='Brick Service · '+(exclusion(part)?'Excluded':!rest||row.exact?serviceNote:reason)
      else partCheck(fallback,market,line)
    }
    $('#find-model',detail).onclick=()=>showInModel(false)
    if(replace)$('#see-swaps',detail).onclick=()=>showInModel(true)
    if(removal){
      const remove=$('#remove-part',detail),confirm=$('#confirm-remove',detail)
      remove.onclick=()=>{
        remove.hidden=true
        confirm.hidden=false
        confirm.innerHTML=`<p>${escape(removal.detail)} You can undo this edit.</p>
          <button class="soft" id="keep-part">Cancel</button><button class="outline danger" id="apply-remove">${removal.label}</button>
          <p role="alert" class="problem" hidden></p>`
        const keep=$('#keep-part',detail)
        keep.onclick=()=>{confirm.hidden=true;remove.hidden=false;remove.focus()}
        $('#apply-remove',detail).onclick=()=>{
          const ids=visible().map(r=>r.line.part.id)
          const pos=ids.indexOf(part.id)
          ids.splice(pos,1)
          const error=removal.apply({ids,active:ids[pos]??ids.at(-1)??'',recheck:quoted||!!review?.recheck})
          if(error){
            const warning=$('[role=alert]',confirm)
            warning.hidden=false
            warning.textContent=error
            warning.scrollIntoView({block:'nearest'})
          }
        }
        keep.focus()
        confirm.scrollIntoView({block:'nearest'})
      }
    }
  }
  show()
  return {mark,select}
}
