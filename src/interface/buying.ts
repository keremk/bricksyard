import { legoCharges,comparison,type LegoPrices } from '../build/comparison.ts'
import { listingLife,type Issue } from '../build/lego-check.ts'
import { baskets,pricePlans,serviceOnly,type Basket,type Choice,type StoreChoice } from '../build/price-plans.ts'
import { requestLines,reviewWindow,type Match } from '../build/brick-quote.ts'
import { localShop,markets,type Line,type Order } from '../build/shopping.ts'
import { alternatives,sourcePlan,type Check } from '../build/sourcing.ts'
import { deliveryCurrency } from '../build/suppliers.ts'
import { legoSupply,rejected,serviceSupply,type Rejection,type Supply } from '../build/supply.ts'
import { item,parts,shade,type Element } from '../catalog/parts.ts'
import { wantedLots } from '../build/wanted.ts'
import { pref } from '../project/store.ts'
import type { Project } from '../project/format.ts'
import { $,escape,number,picker,picture,type UiSelectElement } from './controls.ts'
import { icon } from './icons.ts'
import { checkLego } from './lego-client.ts'
import { checking,quoteBasket,requestQuote,savedQuotes,waitSeconds } from './quote-client.ts'
import { clock,partCount,pieces } from './pricing.ts'
import { orderView } from './buy-order.ts'
import { partsView } from './buy-parts.ts'
import { amount,storesView } from './buy-stores.ts'
import { replacements } from './replacements.ts'
import { track } from '../analytics/analytics.ts'

export type Store='lego'|'service'
export type Step='parts'|'stores'|'order'
export const storeNames:Record<Store,string>={lego:'LEGO',service:'Brick Service'}
export interface Removal {label:string;detail:string;apply:()=>string}
// What the desk does for the panel. Every edit goes through the draft, so it
// can be undone like any other.
export interface Bench {
  project:()=>Project
  order:()=>Order
  show:(id:string)=>boolean
  clear:()=>void
  preview:(from:string,to:string)=>Line|string|undefined
  cancel:()=>void
  // Name the pieces to change only some uses of a part.
  replace:(from:string,to:string,only?:ReadonlySet<number>)=>string
  removal:(id:string)=>Removal|undefined
  undo:()=>void
  owned:()=>void
  // Leave the way the header does.
  exit:()=>void
  close:()=>void
}
// Every count, review and file of an order reads these lines. The LEGO list
// includes what the builder asks for although LEGO doesn't offer it.
export interface Purchase {lego:Line[];service:Line[];gaps:Line[];asked:Line[];choice?:Choice}
export interface Swap {from:Element;to:string;ids:Set<number>}
export interface View {step?:(delta:number)=>void;reveal?:()=>void;back?:()=>boolean}

// Lists saved so far, and whether LEGO's includes what it doesn't offer.
const noFiles=()=>({saved:{lego:new Set<number>(),service:new Set<number>()},all:false})
const online=location.protocol!=='file:'
const day=24*60*60*1000
// Which part took the place of which, for as long as this page stays open.
const swaps=new Map<string,Swap[]>()
const uses=(project:Project,id:string)=>new Set(project.pieces.filter(p=>item(p.item).components.some(c=>c.id===id)).map(p=>p.id))
interface Memo {at:number;picked?:StoreChoice;lines?:[string,number][]}
interface Note {text:string;label?:string;action?:()=>void}

export class Buying {
  bench:Bench
  market:string
  order:Order
  step:Step='parts'
  // One store's part of the order, listed for a last look.
  review?:Store
  filter:'all'|Store='all'
  query=''
  active=''
  scroll=0
  busy=false
  lego?:LegoPrices
  check?:Check
  errors:Partial<Record<Store,string>>={}
  issues=new Map<string,Rejection>()
  plans?:{baskets:Basket[];busy:boolean;note:string;retry:boolean}
  picked?:StoreChoice
  files=noFiles()
  private blind=false
  private quoted?:{check:Check;matches:Map<string,Match>}
  private edits=0
  private run=0
  private expiry=0
  private hold=0
  private note?:Note
  private planned=Promise.resolve()
  private saved:string
  private view:View={}
  private tray?:ReturnType<typeof replacements>
  private tag=document.createElement('div')
  private host:HTMLElement
  constructor(host:HTMLElement,bench:Bench){
    this.host=host
    this.bench=bench
    this.order=bench.order()
    this.saved=bench.project().id
    const saved=pref.get('country')
    this.market=markets.some(m=>m[0]===saved)?saved!:'en-us'
    this.tag.className='surface stage-tag'
    this.tag.hidden=true
    $('#stage').append(this.tag)
    host.innerHTML=`<header class="buy-head"><h1 tabindex="-1">Buy bricks</h1>
        <label class="ship">Ship to ${picker('ship-to','Ship to',markets,this.market)}</label></header>
      <nav class="buy-steps" aria-label="Steps"></nav>
      <div class="buy-body"></div>
      <div class="buy-note" role="status"></div>
      <footer class="buy-foot"></footer>
      <p class="sr" role="status" id="buy-live"></p>`
    host.hidden=false
    const region=$<UiSelectElement>('#ship-to',host)
    region.onchange=()=>{
      this.market=String(region.value)
      pref.set('country',this.market)
      this.restart()
    }
    this.restart()
    $('h1',host).focus({preventScroll:true})
  }

  get sells():Record<Store,boolean>{return {lego:online&&localShop(this.market),service:online&&!!this.market}}
  get country(){return markets.find(m=>m[0]===this.market)![1]}
  get rows(){return this.order.rows.filter(r=>r.need)}
  get steps():Step[]{return this.sells.lego&&this.sells.service?['parts','stores','order']:['parts','order']}

  // A store is open until it has answered for the list as it is now.
  state(store:Store):'off'|'open'|'none'|'failed'|'valid'{
    if(!this.sells[store])return 'off'
    if(store==='lego'){
      if(this.errors.lego)return 'failed'
      return this.lego&&this.rows.every(r=>this.lego!.listings.has(r.part.id))?'valid':'open'
    }
    if(!requestLines(this.order,new Set()).length)return 'none'
    if(this.errors.service)return 'failed'
    if(!this.check)return 'open'
    try{
      sourcePlan(this.order,this.market,this.check)
      return 'valid'
    }catch{return 'open'}
  }
  get checked(){return !!(this.lego||this.check||this.errors.lego||this.errors.service)}
  get expires(){
    return Math.min(this.lego&&!this.errors.lego?this.lego.checked+listingLife:Infinity,
      this.check&&!this.errors.service?this.check.quote.checked+reviewWindow:Infinity)
  }
  get expired(){return this.checked&&this.expires<=Date.now()}
  get ready(){
    const states=[this.state('lego'),this.state('service')]
    return !this.busy&&!this.expired&&states.includes('valid')&&!states.includes('open')
  }
  get stale(){return !this.busy&&this.checked&&!this.ready&&!this.failed}
  get failed(){
    const states=[this.state('lego'),this.state('service')]
    return !this.busy&&states.includes('failed')&&!states.includes('valid')&&!states.includes('open')
  }
  supply(line:Line):Partial<Record<Store,Supply>>{
    const {lego,check}=this
    if(check&&this.quoted?.check!==check)this.quoted={check,matches:new Map(check.quote.matches.map(m=>[m.id,m]))}
    const quote=check&&{matches:this.quoted!.matches,skip:check.skip,blocked:check.quote.blocked}
    return {
      lego:this.sells.lego&&!this.errors.lego?legoSupply(line,lego?.listings,lego?.prices,this.issues.get(line.part.id)):undefined,
      service:this.sells.service&&!this.errors.service?serviceSupply(line,quote):undefined
    }
  }
  // Why a line is missing, in the words of the table.
  why(id:string){
    const row=this.order.rows.find(r=>r.part.id===id)
    const supply=row?this.supply(row):{}
    return (['lego','service'] as const).flatMap(store=>{
      const s=supply[store]
      return s&&s.state!=='ok'?[s.label+' at '+storeNames[store]]:s?['Available at '+storeNames[store]]:[]
    }).join(' · ')
  }
  // A part inside a fixed assembly, such as a door in its frame, has no swap.
  fixed(part:Element){
    return this.bench.project().pieces.some(p=>{
      const def=item(p.item)
      return def.kind!=='figure'&&def.components.length>1&&def.components.some(c=>c.id===part.id)
    })
  }
  canSwap(part:Element){return alternatives(part).length>0&&!this.fixed(part)}
  // Only the pieces that still have the new part. An undo leaves none.
  swapped(id:string):Swap[]{
    const project=this.bench.project(),now=uses(project,id)
    return (swaps.get(project.id)??[]).filter(s=>s.to===id)
      .map(s=>({...s,ids:new Set([...s.ids].filter(n=>now.has(n)))})).filter(s=>s.ids.size)
  }

  // Prices the builder already has, without asking a store again.
  private restart(){
    const run=++this.run
    this.busy=false
    this.lego=this.check=this.plans=this.picked=this.review=this.note=undefined
    this.errors={}
    this.blind=false
    this.files=noFiles()
    this.picked=this.recall().picked
    this.step='parts'
    this.active=this.query=''
    this.filter='all'
    this.scroll=0
    this.loadIssues()
    this.highlight('')
    this.draw()
    const {market,order,sells}=this
    const ids=this.rows.map(r=>r.part.id)
    if(!ids.length||!(sells.lego||sells.service))return
    const saved=sells.service?savedQuotes.restore(this.bench.project().id,market,order):undefined
    if(saved&&usable(saved))this.check=saved
    if(checking(this.bench.project().id,market,order))return void this.look()
    if(!sells.lego)return this.draw()
    void checkLego(market,ids,()=>false).then(result=>{
      if(run!==this.run||this.busy)return
      if([...result.listings.values()].every(s=>s!=='unknown'))this.lego=result
      // Half an answer would look like a finished check.
      else this.check=undefined
      this.draw()
    })
  }
  // One request covers both stores. Each column fills in when its store answers.
  async look(refresh=false){
    const run=++this.run,live=()=>run===this.run
    const {market,order,sells}=this
    const project=this.bench.project().id
    // A failed refresh leaves prices that still hold in place.
    const fresh=refresh&&this.ready?{lego:this.lego,check:this.check}:{}
    const kept:Store[]=[]
    this.busy=true
    this.errors={}
    this.plans=this.note=undefined
    this.draw()
    const lego=sells.lego?checkLego(market,this.rows.map(r=>r.part.id),live,true,refresh).then(result=>{
      if(!live())return
      const silent=[...result.listings.values()].every(s=>s==='unknown')
      if(silent&&fresh.lego)kept.push('lego')
      else this.lego=result
      if(silent&&!fresh.lego){
        const wait=Math.ceil((result.retryAt-Date.now())/1000)
        this.errors.lego='LEGO didn’t answer.'+(wait>0?' Try again in '+wait+' s.':'')
      }
      this.draw()
    }):undefined
    const service=sells.service?this.quote(project,market,order,refresh,live).then(result=>{
      if(!live())return
      if(typeof result==='string'&&fresh.check)kept.push('service')
      else if(typeof result==='string')this.errors.service=result
      else if(result)this.check=result
      this.draw()
    }):undefined
    await Promise.all([lego,service])
    if(!live())return
    this.busy=false
    const silent=(['lego','service'] as const).filter(s=>this.errors[s]||kept.includes(s))
    track('prices_checked',{country:market.split('-').at(-1)||'other',failed:silent.join(' and ')||'none'})
    if(this.step==='order')this.step=this.steps.includes('stores')?'stores':'order'
    if(this.step!=='parts')void this.plan()
    this.draw()
    if(kept.length)this.tell(kept.map(s=>storeNames[s]).join(' and ')+' didn’t answer. You still see the earlier prices.')
    else this.say(this.failed?'Prices could not be checked.':'Prices checked.')
  }
  private async quote(project:string,market:string,order:Order,refresh:boolean,live:()=>boolean){
    if(!requestLines(order,new Set()).length)return
    const saved=savedQuotes.restore(project,market,order)
    if(!refresh&&saved&&usable(saved))return saved
    let skip=new Set<string>()
    // The store may offer another part instead. Ask again without those lines:
    // only the builder decides on a replacement.
    for(let i=0;i<3;i++){
      if(!requestLines(order,skip).length)return 'Brick Service only offers different parts.'
      const request=checking(project,market,order)??requestQuote(project,market,order,skip)
      if(!request)return 'Brick Service is busy. Try again in '+waitSeconds()+' s.'
      const result=await request
      if('error' in result)return result.error
      if(!live())return
      const {check}=result
      if(check.quote.blocked)return check.quote.blocked
      const offered=check.quote.matches.filter(m=>m.alternative).map(m=>m.id)
      if(!offered.length)return check
      skip=new Set([...check.skip,...offered])
    }
    return 'Brick Service only offers different parts.'
  }
  // The two single stores are known at once. The cheapest split needs new quotes.
  private plan(){
    if(!this.plans&&this.ready)this.planned=this.compare()
    return this.planned
  }
  private async compare(){
    const {market,order,check,sells}=this
    const run=this.run,live=()=>run===this.run&&this.plans===plans
    const lego=this.lego??{market,listings:new Map(),prices:new Map(),checked:Date.now()}
    const reports=(rows:Line[])=>new Set(rows.filter(r=>rejected(r,this.issues.get(r.part.id))).map(r=>r.part.id))
    const full:Choice={price:comparison(order,market,check,lego,reports).only}
    const service=serviceOnly(order,market,check)
    const none={error:''}
    const both=this.state('lego')==='valid'&&this.state('service')==='valid'
    const plans={baskets:baskets({full:sells.lego?full:none,lego:none,split:none,best:none},service),busy:both,note:'',retry:false}
    this.plans=plans
    if(!both)return
    const project=this.bench.project().id
    const offers=await pricePlans(order,market,check,lego,reports,
      basket=>quoteBasket(project,market,check!.quote.checked,basket),undefined,live)
    if(!live())return
    plans.baskets=baskets(offers,service)
    plans.busy=false
    if('error' in offers.best){
      const charges=legoCharges(market,1,true)&&deliveryCurrency(market)==='EUR'
      plans.note=charges?'Couldn’t find the cheapest split. '+offers.best.error:'LEGO’s delivery cost for '+this.country+' isn’t known here. Choose the option that suits you.'
      plans.retry=!!charges
    }
    if(this.step==='stores')this.draw()
  }
  replan(){
    // Without every LEGO price there is nothing to split. Ask for the rest first.
    if(this.lego&&[...this.lego.listings.values()].includes('unknown'))return void this.look()
    this.plans=undefined
    void this.plan()
    this.draw()
  }
  // Without a verified best price, the builder decides. Two extra pieces can
  // cost a whole delivery.
  get basket(){
    const {plans,picked}=this
    return plans?.baskets.find(b=>b.key===picked)??plans?.baskets.find(b=>b.best)??
      (plans&&!plans.busy&&plans.baskets.length===1?plans.baskets[0]:undefined)
  }
  get purchase():Purchase{
    const choice=this.blind?undefined:this.basket?.choice
    if(!choice)return {lego:this.rows,service:[],gaps:[],asked:[]}
    const service=choice.check?sourcePlan(this.order,this.market,choice.check).groups[0]?.rows??[]:[]
    const {listedLines,gaps}=choice.price
    const missing=gaps.map(g=>g.line),asked=this.files.all&&listedLines.length?missing:[]
    return {choice,lego:[...listedLines,...asked],service,asked,gaps:asked.length?[]:missing}
  }

  // The chosen stores and the list LEGO got. A report can arrive after the
  // panel was closed, and is about that list.
  private memoKey(){return 'buy-order.'+this.market+'.'+this.bench.project().id}
  private recall():Memo{
    try{
      const memo=JSON.parse(pref.get(this.memoKey())??'null') as Memo|null
      if(memo&&memo.at<=Date.now()&&Date.now()-memo.at<day)return memo
    }catch{/* Start over. */}
    return {at:0}
  }
  private remember(change:Partial<Memo>){
    pref.set(this.memoKey(),JSON.stringify({...this.recall(),...change,at:Date.now()}))
  }
  downloaded(store:Store,n:number,lines:Line[]){
    this.files.saved[store].add(n)
    track('order_downloaded',{store},true)
    if(store==='lego')this.remember({picked:this.basket?.key,lines:lines.map(l=>[l.part.id,l.need])})
    this.draw()
  }
  ask(all:boolean){
    this.files.all=all
    this.files.saved.lego.clear()
    this.draw()
  }
  get uploaded():Line[]{
    const {lines}=this.recall()
    return Array.isArray(lines)?lines.flatMap(([id,need])=>{
      const part=parts.get(id)
      return part&&need>0?[{part,need,count:need,owned:0,owner:0}]:[]
    }):[]
  }

  private issueKey(){return 'lego-issues.'+this.market+'.'+this.bench.project().id}
  private loadIssues(){
    this.issues=new Map()
    try{
      const saved=JSON.parse(pref.get(this.issueKey())??'[]')
      if(Array.isArray(saved))for(const issue of saved as Rejection[])
        if(parts.has(issue?.id)&&typeof issue.error==='string'&&issue.requested>0&&issue.quantity>0&&
          issue.imported<=Date.now()&&Date.now()-issue.imported<day)this.issues.set(issue.id,issue)
    }catch{/* A missing report is not an answer. */}
  }
  // LEGO rejected these when the list was uploaded. Look for them elsewhere.
  reject(found:Issue[],request:Line[]){
    const requested=new Map(request.map(l=>[l.part.id,l.need])),imported=Date.now()
    const before=this.blind?undefined:this.basket
    for(const issue of found)this.issues.set(issue.id,{...issue,requested:requested.get(issue.id)!,imported})
    const [first]=found,one=found.length===1
    const text=one?'LEGO rejected '+number(first.quantity)+' of '+number(requested.get(first.id)!)+' '+parts.get(first.id)!.name+'.':
      'LEGO rejected '+partCount(found.length)+'.'
    const note:Note={text,label:one?'Show part':'Show parts',action:()=>one?this.open(first.id):this.list('lego')}
    this.keepIssues(note)
    // Say where they went, and what that costs, as soon as it is known.
    void this.planned.then(()=>{
      if(this.note!==note||!this.basket)return
      note.text+=this.moved(found.map(i=>i.id))
      const [was,now]=[before&&amount(this,before.choice),amount(this,this.basket.choice)]
      if(was&&was!==now)note.text+=' Total: '+was+' → '+now+'.'
      this.drawNote()
    })
  }
  private moved(ids:string[]){
    const {service,gaps}=this.purchase
    const at=service.filter(l=>ids.includes(l.part.id)),missing=gaps.filter(l=>ids.includes(l.part.id))
    if(ids.length>1)return [at.length&&' '+partCount(at.length)+(at.length===1?' is':' are')+' now in the Brick Service order.',missing.length&&' '+partCount(missing.length)+(missing.length===1?' is':' are')+' missing.'].filter(Boolean).join('')
    const [line]=at
    if(line&&!missing.length)return ' '+(line.need===1?'It is':'All '+number(line.need)+' are')+' now in the Brick Service order.'
    const row=this.rows.find(r=>r.part.id===ids[0]),other=row&&this.supply(row).service
    return !missing.length||!other?'':other.state==='ok'?' Brick Service has '+(row!.need===1?'it':'them')+'.':' Brick Service can’t supply '+(row!.need===1?'it':'them')+' either.'
  }
  forgive(){
    this.issues.clear()
    this.keepIssues({text:'Rejected parts cleared.'})
  }
  private keepIssues(note:Note){
    pref.set(this.issueKey(),JSON.stringify([...this.issues.values()]))
    this.files=noFiles()
    this.plans=undefined
    if(!this.ready)this.go('parts')
    else this.go(this.steps.includes('stores')?'stores':'order')
    this.note=note
    this.drawNote()
  }

  go(step:Step){
    this.closeTray()
    this.review=this.note=undefined
    if(step==='parts')this.blind=false
    if(step!=='parts'&&this.active)this.select('')
    if(step!=='parts'&&!this.blind)void this.plan()
    // There is no order before there is a choice.
    this.step=step==='order'&&!this.blind&&!this.basket&&this.steps.includes('stores')?'stores':step
    this.draw()
    this.host.querySelector<HTMLElement>('.buy-steps [aria-current]')?.focus({preventScroll:true})
  }
  // LEGO takes a plain list, with or without a price check.
  goBlind(){
    this.blind=true
    this.go('order')
  }
  inspect(store:Store){
    this.review=store
    this.step='order'
    this.query=''
    this.scroll=0
    this.draw()
    this.view.step?.(0)
  }
  // Open the table where these parts are.
  list(filter:'all'|Store){
    this.filter=filter
    this.query=''
    this.scroll=0
    this.go('parts')
  }
  open(id:string){
    this.filter='all'
    this.query=''
    this.active=id
    this.go('parts')
    this.highlight(id)
  }
  choose(key:StoreChoice){
    if(this.basket?.key!==key){
      this.files=noFiles()
    }
    this.picked=key
    this.remember({picked:key})
    this.draw()
    this.host.querySelector<HTMLElement>('input:checked')?.focus({preventScroll:true})
  }

  select(id:string,wait=0){
    this.closeTray()
    this.active=id
    this.highlight(id,wait)
  }
  private highlight(id:string,wait=0){
    clearTimeout(this.hold)
    if(!id){
      if(!this.tag.hidden)this.bench.clear()
      this.tag.hidden=true
      return
    }
    // Skip the parts in between while an arrow key is held down.
    this.hold=window.setTimeout(()=>{
      const line=this.order.rows.find(r=>r.part.id===id)
      if(!line)return
      const cutaway=this.bench.show(id)
      this.tag.hidden=false
      this.tag.innerHTML=`${picture(id)}<div><strong>${escape(line.part.name)}</strong>
        <small>${escape(shade(line.part.color))} · ${number(line.count)} in this set${cutaway?' · Cutaway':''}</small></div>`
      this.say(line.part.name+', '+(line.count===1?'1 use':number(line.count)+' uses')+' highlighted'+(cutaway?', with a cutaway':''))
    },wait)
  }

  swap(id:string){
    if(this.active!==id||this.tag.hidden)this.select(id)
    this.closeTray()
    const line=this.order.rows.find(r=>r.part.id===id)!
    this.host.classList.add('swapping')
    // The first highlight frames the part. Every preview then keeps that view.
    window.setTimeout(()=>{
      if(this.active!==id)return
      this.tray=replacements(this.host,{line,market:this.market,priced:!!this.lego&&!this.expired,issues:this.issues},{
        preview:to=>this.bench.preview(id,to),
        cancel:()=>{
          this.bench.cancel()
          this.closeTray()
          this.host.querySelector<HTMLElement>(`[data-swap-part="${id}"]`)?.focus({preventScroll:true})
        },
        learn:found=>{
          if(!this.lego||this.lego.market!==found.market||this.expired)return
          for(const [key,status] of found.listings)if(status!=='unknown'){
            this.lego.listings.set(key,status)
            const cents=found.prices.get(key)
            if(cents)this.lego.prices.set(key,cents)
          }
          this.lego.checked=Math.min(this.lego.checked,found.checked)
        },
        apply:to=>{
          const earlier=this.swapped(id),ids=uses(this.bench.project(),id)
          const error=this.bench.replace(id,to)
          if(error)return error
          track('part_replaced',{})
          // A second swap still knows the part the piece started with.
          for(const s of earlier)for(const n of s.ids)ids.delete(n)
          const made=[...earlier.map(s=>({...s,to})),...ids.size?[{from:line.part,to,ids}]:[]]
          this.record(made.filter(s=>s.from.id!==to))
          this.edited('Replaced '+pieces(line.count)+'.',to)
          return ''
        }
      })
    },60)
  }
  // Earlier swaps stay on record: an undo can bring any of them back.
  private record(made:Swap[]){
    const {id}=this.bench.project(),list=[...swaps.get(this.saved)??[]]
    for(const swap of made){
      const same=list.findIndex(s=>s.to===swap.to&&s.from.id===swap.from.id)
      if(same<0)list.push(swap)
      else list[same]={...swap,ids:new Set([...list[same].ids,...swap.ids])}
    }
    swaps.set(id,list)
  }
  // Only the pieces that had it. Others may have come with the set.
  putBack({from,to,ids}:Swap){
    const error=this.bench.replace(to,from.id,ids)
    if(error)return this.tell(error)
    this.edited('Put back '+pieces(ids.size)+'.',from.id)
  }
  private closeTray(){
    this.tray?.close()
    this.tray=undefined
    this.host.classList.remove('swapping')
  }
  remove(removal:Removal){
    const error=removal.apply()
    if(!error)this.edited('Removed from your set.','')
    return error
  }
  undo(){
    if(!this.edits)return
    this.bench.undo()
    this.edited('Change undone.','',-1)
  }
  private edited(text:string,active:string,change=1){
    this.edits+=change
    this.order=this.bench.order()
    const {id,name}=this.bench.project()
    if(id!==this.saved)text+=' Saved as “'+name+'” in Sets.'
    this.saved=id
    // The first edit makes a copy of a ready-made set. Take a price that still holds along.
    if(this.check&&this.state('service')==='valid')
      savedQuotes.remember(this.bench.project().id,this.market,this.order,this.check.skip,this.check.quote)
    this.plans=undefined
    this.files=noFiles()
    this.loadIssues()
    this.filter='all'
    this.query=''
    this.active=active
    this.blind=false
    // Look at the finished edit without the tray's preview.
    this.tag.hidden=!active
    this.go('parts')
    if(active)this.highlight(active)
    else this.bench.clear()
    this.note={text,...change>0?{label:'Undo',action:()=>this.undo()}:{}}
    this.drawNote()
    this.view.reveal?.()
    if(active)this.host.querySelector<HTMLElement>('.buy-item.open .buy-row')?.focus({preventScroll:true})
  }
  // Quantities already owned changed in the parts list.
  refresh(){
    this.order=this.bench.order()
    this.plans=undefined
    this.files=noFiles()
    if(!this.rows.some(r=>r.part.id===this.active)&&this.active)this.select('')
    if(this.step!=='parts')this.go('parts')
    else this.draw()
  }

  // Brick Service takes a pasted list of BrickLink numbers. It has no page for one part.
  copy(lines:Line[]){
    const {lots}=wantedLots({rows:lines})
    const text=lots.map(l=>[l.code,l.color,l.count].join(',')).join('\n')
    const what=lots.length===1?text:partCount(lots.length)
    navigator.clipboard.writeText(text).then(
      ()=>this.tell('Copied '+what+'. On their quote page, choose “Paste a list instead”.'),
      ()=>this.tell('Your browser blocked copying.'+(lots.length===1?' Enter '+text+' on their quote page.':'')))
  }
  say(text:string){$('#buy-live',this.host).textContent=text}
  tell(text:string){
    this.note={text}
    this.drawNote()
  }
  private drawNote(){
    const host=$('.buy-note',this.host),{note}=this
    host.innerHTML=note?`<span>${escape(note.text)}</span>${note.action?`<button type="button" class="link" id="note-action">${note.label}</button>`:''}`:''
    if(note?.action)$('#note-action',host).onclick=note.action
  }
  // A redraw replaces the controls. Keep the keyboard where it was.
  private keepFocus(){
    const el=document.activeElement as HTMLElement|null
    if(!el||!this.host.contains(el))return ()=>{}
    const {step,filter}=el.dataset,row=el.closest<HTMLElement>('[data-item]')?.dataset.item
    const same=el.id?'#'+el.id:step?`[data-step="${step}"]`:filter?`[data-filter="${filter}"]`:
      el.matches('[name=store-choice]')?`[value="${(el as HTMLInputElement).value}"]`:row?`[data-item="${row}"] .buy-row`:''
    const caret=el.id==='buy-search'?(el as HTMLInputElement).selectionStart:null
    return ()=>{
      if(el.isConnected&&!el.matches(':disabled'))return
      const next=(same?this.host.querySelector<HTMLElement>(same+':not(:disabled)'):null)??
        this.host.querySelector<HTMLElement>(this.step==='parts'||this.review?'.buy-row[tabindex="0"]':'.buy-steps [aria-current]')
      next?.focus({preventScroll:true})
      if(caret!==null&&next?.id==='buy-search')(next as HTMLInputElement).setSelectionRange(caret,caret)
    }
  }
  draw(){
    if(!this.host.isConnected||this.host.hidden)return
    this.closeTray()
    clearTimeout(this.expiry)
    const refocus=this.keepFocus()
    const {host,step}=this
    const nav=$('.buy-steps',host),body=$('.buy-body',host)
    const names={parts:'Parts',stores:'Stores',order:'Order'}
    const at=this.steps.indexOf(step)
    nav.innerHTML=this.steps.map((key,i)=>{
      const open=i<=at||this.ready&&(key==='order'&&this.steps.includes('stores')?this.basket:i===at+1||this.plans)
      return `<button type="button" data-step="${key}" ${i===at?'aria-current="step"':''} ${i<at?'class="passed"':''} ${open?'':'disabled'}>
        ${i<at?icon('done',15):'<b>'+(i+1)+'</b>'}${names[key]}</button>`
    }).join('')
    nav.style.setProperty('--steps',String(this.steps.length))
    for(const button of nav.querySelectorAll<HTMLButtonElement>('button'))button.onclick=()=>this.go(button.dataset.step as Step)
    host.classList.toggle('outdated',this.stale)
    if(!this.rows.length){
      body.innerHTML='<div class="buy-empty"><h2>Nothing left to buy</h2><p>You own every piece of this set.</p></div>'
      this.view={}
    }else this.view=(step==='parts'||this.review?partsView:step==='stores'?storesView:orderView)(body,this)
    this.drawNote()
    this.foot()
    refocus()
    const left=this.expires-Date.now()
    if(this.checked&&!this.busy&&left>0&&left<day)this.expiry=window.setTimeout(()=>{
      this.draw()
      this.say('Prices expired.')
    },left+1)
  }
  private foot(){
    const foot=$('.buy-foot',this.host)
    const {step,sells}=this
    const checks=sells.lego||sells.service
    const button=(id:string,label:string,off=false)=>`<button type="button" class="primary" id="${id}" ${off?'disabled':''}>${label}</button>`
    const next=' '+icon('right',16)
    let info='',primary=''
    if(!this.rows.length)info='<button type="button" class="link" id="buy-owned">Edit what I have</button>'
    else if(this.review){
      primary=button('buy-back',icon('left',16)+' Back to order')
    }else if(this.busy){
      info='<span>Checking '+partCount(this.rows.length)+'…</span>'
      primary=button('buy-check','Checking prices…',true)
    }else if(step==='order'&&(this.blind||this.ready)){
      info=this.total()
    }else if(!checks){
      info=`<span><strong>${pieces(this.order.needed)}</strong><button type="button" class="link" id="buy-owned">I already have some</button></span>`
      primary=button('buy-list','Get LEGO list'+next)
    }else if(!this.checked){
      info=`<span><strong>${pieces(this.order.needed)}</strong><button type="button" class="link" id="buy-owned">I already have some</button></span>`
      primary=button('buy-check','Check prices for '+escape(this.country))
    }else if(this.failed){
      info=sells.lego?'<button type="button" class="link" id="buy-list">Order at LEGO without prices</button>':''
      primary=button('buy-check','Try again')
    }else if(!this.ready){
      info='<span>'+(this.expired?'Prices expired':'Your parts changed')+'</span>'
      primary=button('buy-check','Recheck prices')
    }else{
      info=`<span>Prices valid until ${clock(this.expires)}<button type="button" class="link" id="buy-refresh">Refresh</button></span>`
      primary=step==='parts'&&this.steps.includes('stores')?button('buy-next','Compare stores'+next):
        button('buy-next','Review order'+next,step==='stores'&&!this.basket)
    }
    foot.innerHTML=info+primary
    const on=(id:string,action:()=>void)=>{
      const el=foot.querySelector<HTMLButtonElement>('#'+id)
      if(el)el.onclick=action
    }
    on('buy-owned',()=>this.bench.owned())
    on('buy-list',()=>this.goBlind())
    on('buy-check',()=>void this.look())
    on('buy-refresh',()=>void this.look(true))
    on('buy-back',()=>this.go('order'))
    on('buy-next',()=>this.go(this.steps[this.steps.indexOf(step)+1]))
  }
  private total(){
    const {lego,service,asked,choice}=this.purchase
    const sum=(lines:Line[])=>lines.reduce((n,l)=>n+l.need,0)
    const orders=Number(lego.length>0)+Number(service.length>0)
    const detail=pieces(sum(lego)+sum(service))+' · '+(orders===1?'1 order':orders+' orders')+
      (asked.length?' · '+number(sum(asked))+' without a price':'')
    return `<span class="buy-total">${choice?`<strong>${amount(this,choice)}</strong>`:''}${detail}</span>`
  }

  // Step back one level at a time, and never lose the list by accident.
  escape(){
    if(this.tray)return this.tray.cancel()
    if(this.view.back?.())return
    if(this.review)return this.go('order')
    const at=this.steps.indexOf(this.step)
    if(at>0)return this.go(this.blind?'parts':this.steps[at-1])
    this.bench.exit()
  }
  move(delta:number){this.view.step?.(delta)}
  close(){
    this.leave()
    this.bench.close()
  }
  leave(){
    this.run++
    clearTimeout(this.expiry)
    clearTimeout(this.hold)
    this.closeTray()
    this.tag.remove()
    this.host.hidden=true
    this.host.replaceChildren()
  }
}

const usable=({quote}:Check)=>Date.now()-quote.checked<reviewWindow&&!quote.blocked&&!quote.matches.some(m=>m.alternative)
