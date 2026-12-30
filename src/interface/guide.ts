import { organize,Built,type Organization } from '../build/bags.ts'
import { bagList } from './bag-list.ts'
import { Board } from '../build/board.ts'
import { repeatedLayer } from '../build/guide.ts'
import { studio } from '../render/photographer.ts'
import { playback } from './playback.ts'
import { prepare } from './prepare.ts'
import { grid,type Grid } from '../build/locations.ts'
import { item,shade } from '../catalog/parts.ts'
import { $,button,check,escape,number,picker,picture,slider,type UiCheckboxElement,type UiSelectElement,type UiSliderElement } from './controls.ts'
import { icon } from './icons.ts'
import { map } from './map.ts'
import type { Project } from '../project/format.ts'
import { pref } from '../project/store.ts'
import { quantity } from '../project/draft.ts'
import { track } from '../analytics/analytics.ts'
import type { Stage } from '../render/stage.ts'

export class Guide {
  index=0
  private model:Project
  private stage:Stage
  private guide:Organization
  private bags?:ReturnType<typeof bagList>
  private player?:ReturnType<typeof playback>
  private board:Board
  private images=new Map<number,string>()
  private built:Built
  private progress:number
  private total:number
  private world:Grid
  private isolated=false
  private follow=true
  private individual=false
  private inner=0
  private key:string
  private lastId=0
  // Draws the plan of this step again, in the colors of the theme.
  redraw=()=>{}
  constructor(model:Project,stage:Stage){
    this.model=model
    this.stage=stage
    this.guide=organize(model)
    this.board=new Board(model.pieces)
    this.built=new Built(model,pref.get('built.'+model.id))
    this.progress=this.built.count
    this.total=quantity(model)
    this.world=grid(model)
    this.key='guide.'+model.id
    let start=0,inner=0
    try {
      const o=JSON.parse(pref.get(this.key)??'null')
      if(o&&o.revision===model.revision&&Number.isInteger(o.index)&&Number.isInteger(o.inner)){
        start=o.index;inner=o.inner;this.individual=!!o.individual
      }
    }catch{/* No bookmark for this set. */}
    this.index=Math.max(0,Math.min(start,this.last))
    this.inner=Math.max(0,Math.min(inner,this.guide.steps[this.index].pieces.length-1))
    this.overview()
  }
  get browsing(){return !!this.bags}
  get currentParts(){
    if(this.bags)return
    const index=this.guide.bagOf[this.index]
    return {bagNumber:index+1,bag:this.guide.bags[index].pieces,step:this.guide.steps[this.index].pieces}
  }
  editing(bag?:number){
    if(bag!==undefined)return this.guide.bags[bag]?.pieces??[]
    const step=this.guide.steps[this.index].pieces
    return this.individual?[step[this.inner]]:step
  }
  reveal(id:number){
    const step=this.guide.stepOf.get(id)
    if(step===undefined)return
    const parts=this.guide.steps[step].pieces
    this.show(step,parts.findIndex(p=>p.id===id))
    this.stage.select(id)
    this.stage.nav.fit([parts.find(p=>p.id===id)!],'build',true)
  }
  get demonstrating(){return !!this.player?.running}
  stopPlayback(){this.player?.stop()}
  private record=()=>{
    pref.set('built.'+this.model.id,this.built.save())
    // How far along the set is, in quarters
    if(this.built.count>this.progress)track('steps_built',{share:Math.floor(4*this.built.count/this.total)*25+'%'},true)
    this.progress=this.built.count
  }
  overview(at?:number){
    this.player?.close()
    this.player=undefined
    this.bags?.close()
    this.bags=bagList(this.stage,this.guide,this.built,this.index,this.images,
      n=>this.show(n,n===this.index?this.inner:0),this.record,this.prepareBag)
    if(at!==undefined)this.bags.select(at)
  }
  get last(){return this.guide.steps.length-1}
  private prepareBag=(n:number)=>prepare(this.model,this.guide,n)
  openBag(index:number,step=0){
    const bag=this.guide.bags[index]
    if(bag)this.show(Math.min(bag.end,bag.start+Math.max(0,step)))
  }
  advance(change:number){
    if(this.bags){this.bags.shift(change);return}
    const steps=this.guide.steps
    if(this.individual){
      const offset=this.inner+change
      if(offset>=0&&offset<steps[this.index].pieces.length){this.show(this.index,offset);return}
      if(offset<0&&this.index>0){this.show(this.index-1,steps[this.index-1].pieces.length-1);return}
    }
    const next=this.index+change
    if(next>=0&&next<=this.last)this.show(next)
  }
  show(step:number,inner=0){
    this.player?.close()
    this.bags?.close()
    this.bags=undefined
    const {steps,placements}=this.guide
    this.index=step=Math.min(steps.length-1,Math.max(0,step))
    const {pieces,count,start}=steps[step]
    const bagIndex=this.guide.bagOf[step]
    const bag=this.guide.bags[bagIndex]
    const {name}=bag
    const numberInBag=step-bag.start+1
    const totalInBag=bag.end-bag.start+1
    const one=this.individual
    this.lastId=0
    this.inner=inner=one?Math.min(pieces.length-1,Math.max(0,inner)):0
    const selected=pieces[inner]
    const adding=one?[selected]:pieces
    const layer=repeatedLayer(adding)
    const begin=start+inner
    const first=!step&&!inner
    const last=step===this.last&&(!one||inner===pieces.length-1)
    const nextBag=step===bag.end&&(!one||inner===pieces.length-1)
    const shown=placements.slice(this.isolated?begin:0,begin+adding.length)
    const counts=new Map<string,number>()
    for(const p of adding)counts.set(p.item,1+(counts.get(p.item)??0))
    const loc=this.world.locate(selected)
    const note=one?`Placement ${inner+1} of ${pieces.length}`:`${count} ${count===1?'piece':'pieces'} in this step`
    // The insertion plan can bring details forward from a later section so
    // they are still accessible from above. Explain why the bag includes them.
    const early=adding.some(p=>p.stage>steps[step].section)
    $('#guide').hidden=false
    $('#guide').classList.toggle('individual',one)
    $('#guide').classList.toggle('single-layer',!!layer&&counts.size===1)
    $('#steps').hidden=false
    $('#guide').innerHTML=`<div class="guide-head">
      <div class="heading"><button type="button" class="to-bags">${icon('left',16)}All bags</button><div class="spacer"></div>${button('guide','Exit instructions','close','muted',18)}</div>
      <div class="bag-count"><button type="button" class="prepare-bag" data-tip="See the pieces in this bag">${icon('bag',15)}Bag ${bagIndex+1} of ${this.guide.bags.length}</button><span>Step ${numberInBag} of ${totalInBag}</span></div>
      <progress value="${numberInBag}" max="${totalInBag}" aria-label="Step in bag"></progress>
      <h2>${escape(name)}</h2>
      <span class="muted">${note}</span>
      ${early?`<span class="access-note">${one?'Place this piece':'Add the lower pieces'} now, before the next layer blocks access.</span>`:''}</div>
      <div class="guide-cards">
      ${[...counts].map(([id,n])=>{
        const i=item(id)
        const label=i.components.length===1?`${shade(i.color)} · #${id}`:i.components.length+' components'
        return `<div class="step-wrap" data-item="${id}"><button type="button" class="step-part" data-find="${adding.find(p=>p.item===id)!.id}">
          ${picture(id)}<span><strong>${escape(i.name)}</strong><small>${label}</small></span><b>×${n}</b>
          </button><button type="button" class="element" data-examine="${id}">${i.components.length>1?icon('book',15)+'Assembly guide':'View part'} ${icon('right',14)}</button></div>`
      }).join('')}
      ${layer?`<div class="layer-example">
        <img src="${studio(this.stage.molds).group(layer.base,.2)}" alt="Pieces arranged in one layer">
        <div><b>×${layer.times}</b><strong>${layer.count} ${layer.count===1?'piece':'pieces'}<br>per layer</strong></div>
      </div>`:''}
      ${one?`<div class="where">
        <canvas id="plan" aria-label="Placement relative to the back left of the set"></canvas>
        <div><strong>Column ${loc.col}<br>Row ${loc.row}</strong>
          <small>${loc.plates===0?'On the table':`Base at ${loc.plates} ${loc.plates===1?'plate':'plates'}`}</small>
          <small>${loc.w} × ${loc.d} studs</small></div>
      </div>
      <p class="datum">Count from the top left of the plan. Three plates equal one brick in height.</p>`:''}
      </div>
      <div class="guide-foot">
        ${check('built',one?'Placed':'Step built',this.built.complete({pieces:adding}),' id="step-built"')}
        ${check('one','One at a time',one)}
        ${check('follow','Follow step',this.follow)}
        ${check('isolate',one?'Isolate part':'Show only new parts',this.isolated)}
        <p>Earlier pieces appear pale. ${one?'':'Tap a part to find each copy.'}</p>
        <button class="outline" type="button" data-action="guide">Back to building</button>
      </div>`
    $('#steps').innerHTML=`<button class="icon" data-action="prev" aria-label="Previous step" ${first?'disabled':''}>${icon('left',18)}</button>
      <div class="jump">${picker('jump','Jump to bag',this.guide.bags.map((s,i)=>[String(s.start),i+1+' · '+s.name]),String(bag.start),'quiet')}</div>
      ${totalInBag===1?'':slider('scrub','Step in bag '+(bagIndex+1),1,totalInBag,numberInBag)}
      <span class="step-number"><input type="number" id="step-number" value="${numberInBag}" inputmode="numeric" min="1" max="${totalInBag}" aria-label="Go to step in bag ${bagIndex+1}" style="width:3.3ch" ${totalInBag===1?'readonly':''}> / ${number(totalInBag)}</span>
      <button class="primary" data-action="${last?'guide':'next'}">${last?'Done':nextBag?'Next bag':'Next'}${icon('right',16)}</button>`
    this.redraw=()=>{
      const plan=document.querySelector<HTMLCanvasElement>('#plan')
      if(plan)map(plan,this.world,shown,selected)
    }
    this.redraw()
    $('.to-bags').onclick=()=>this.overview(bagIndex)
    $('.prepare-bag').onclick=()=>this.prepareBag(bagIndex)
    $('#built').onchange=e=>{
      this.built.mark({pieces:adding},(e.target as UiCheckboxElement).checked===true)
      this.record()
    }
    $('#one').onchange=()=>{
      this.individual=!one
      this.show(step)
    }
    $('#follow').onchange=()=>{
      this.follow=!this.follow
      if(this.follow)this.stage.nav.fit(adding,'build',true)
    }
    $('#isolate').onchange=()=>{
      this.isolated=!this.isolated
      this.show(step,inner)
    }
    $('#jump').onchange=()=>this.show(Number($<UiSelectElement>('#jump').value))
    const scrub=document.querySelector<UiSliderElement>('#scrub')
    if(scrub)scrub.onchange=()=>this.openBag(bagIndex,Number(scrub.value)-1)
    const go=$<HTMLInputElement>('#step-number')
    go.onfocus=()=>go.select()
    go.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go.blur()}}
    go.onchange=()=>{
      if(Number.isInteger(go.valueAsNumber))this.openBag(bagIndex,go.valueAsNumber-1)
      else go.value=String(numberInBag)
    }
    this.stage.guideRefit=()=>{if(this.follow)this.stage.nav.fit(adding,'build',true)}
    this.stage.guideRefit()
    this.stage.show(shown.map((p,i)=>({...p,stage:i<shown.length-adding.length?0:1})),1)
    if(one)this.stage.select(selected.id)
    this.player=playback(this.stage,this.board,adding,one?selected.id:0)
    pref.set(this.key,JSON.stringify({revision:this.model.revision,index:last?0:step,inner:last?0:inner,individual:one}))
  }
  find(id:number){
    this.player?.stop()
    const group=this.guide.steps[this.index].pieces
    const primary=group.find(p=>p.id===id)
    if(!primary)return
    const copies=group.filter(p=>p.item===primary.item)
    const n=copies.findIndex(p=>p.id===this.lastId)
    const active=this.individual?primary:copies[(n+1)%copies.length]
    this.lastId=active.id
    this.stage.select(active.id)
    this.stage.nav.fit([active],'build',true)
  }
  close(){
    this.player?.close()
    this.bags?.close()
    this.stage.guideRefit=undefined
    $('#guide').hidden=$('#steps').hidden=true
    this.stage.show(this.model.pieces)
    this.stage.select(0)
    this.stage.fit()
  }
}
