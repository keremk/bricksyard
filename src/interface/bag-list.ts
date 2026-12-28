import type { Built,Organization } from '../build/bags.ts'
import type { Stage } from '../render/stage.ts'
import { studio } from '../render/photographer.ts'
import { $,box,button,dialogOpen,escape,number,type UiCheckboxElement } from './controls.ts'
import { icon } from './icons.ts'

export function bagList(stage:Stage,guide:Organization,progress:Built,last:number,images:Map<number,string>,
  go:(step:number)=>void,save:()=>void,prepare:(bag:number)=>void){
  const host=$('#guide'),footer=$('#steps')
  const {bags,bagOf,stepOf,steps,placements}=guide
  const total=bags.reduce((n,b)=>n+b.count,0)
  let active=-1,solo=false
  let imageFrame=0
  host.hidden=footer.hidden=false
  host.className='overview'
  footer.classList.add('overview-bar')
  host.innerHTML=`<div class="guide-head">
    <div class="heading"><h1>Build guide</h1><div class="spacer"></div>${button('portable','Save interactive guide','export','muted',17)}${button('guide','Exit instructions','close','muted',18)}</div>
    <div class="built-counter"></div>
    <progress max="${total}" value="${progress.count}"></progress>
    <div class="bag-caption"><strong>${bags.length} ${bags.length===1?'bag':'bags'}</strong><span>Select a bag or a brick</span></div>
    </div>
    <div id="bags" class="scroller">${bags.map((bag,j)=>`
      <div class="bag" data-index="${j}">
        <button type="button" class="bag-name" data-bag="${j}">
          <span class="bag-model">${images.has(j)?`<img src="${images.get(j)}" alt="">`:icon('cube',20)}</span>
          <span class="bag-title"><small>Bag ${j+1} · ${number(bag.count)} ${bag.count===1?'piece':'pieces'}</small><strong>${escape(bag.name)}</strong></span>
        </button>
        ${box(`class="built" data-bag-done="${j}" aria-label="Bag ${j+1} built"`)}
      </div>`).join('')}</div>
    <div class="guide-foot" id="bag-foot"></div>`
  const panel=$('#bags')
  const rows=Array.from(panel.querySelectorAll<HTMLElement>('.bag'))
  const status=$('.built-counter',host)
  const meter=$<HTMLProgressElement>('progress',host)
  const foot=$('#bag-foot')
  const completed=()=>bags.filter(b=>progress.complete(b)).length
  const redraw=()=>{
    meter.value=progress.count
    status.innerHTML=`<strong>${number(progress.count)} / ${number(total)} pieces</strong><span>${completed()} built</span>`
    for(const [j,row] of rows.entries()){
      const done=progress.complete(bags[j])
      row.classList.toggle('finished',done)
      row.classList.toggle('viewing',j===active)
      $<UiCheckboxElement>('ui-checkbox',row).checked=done
      $('[data-bag]',row).setAttribute('aria-pressed',String(j===active))
    }
    // Continue from the bookmarked step, including when a builder started
    // in the middle. Wrap only when the rest is already complete.
    const resume=steps.findIndex((s,i)=>i>=last&&!progress.complete(s))
    const next=resume<0?steps.findIndex(s=>!progress.complete(s)):resume
    const n=active===-1?bagOf[Math.max(0,next)]:active
    const bag=bags[n]
    let start=bag.start
    if(active===-1)start=Math.max(0,next)
    else while(start<bag.end&&progress.complete(steps[start]))start++
    if(progress.complete(bag))start=bag.start
    const action=active>=0?`Build bag ${active+1}`:
      progress.count===total?'Review build':start===0&&!progress.count?'Start building':`Resume bag ${n+1}`
    const needed=bag.requires.filter(n=>!progress.complete(bags[n]))
    foot.innerHTML=`${active>=0&&needed.length?`<button type="button" class="requires" data-bag="${needed[0]}">${icon('layers',15)}Uses ${needed.length===1?'bag':'bags'} ${needed.map(v=>v+1).join(', ')}${icon('right',13)}</button>`:''}
      <button type="button" class="primary" id="begin">${action} ${icon('right',16)}</button>`
    $('#begin').onclick=()=>go(start)
    const group=active>=0?bags[active]:undefined
    footer.innerHTML=group?`<button type="button" class="icon" data-all-bags aria-label="Show entire set">${icon('left',16)}</button>
        <button type="button" class="prepare-bag soft">${icon('bag',16)}Bag ${active+1} parts</button><div class="rule"></div>
        <button type="button" class="soft" id="bag-solo" aria-pressed="${solo}">${icon('cube',17)}${solo?'Show base':'Isolate'}</button>
        <button type="button" class="soft edit-section" data-action="edit-section" data-bag-index="${active}" aria-label="Edit bag" data-tip="Select these parts in the builder">${icon('edit',16)}<span>Edit bag</span></button>
        <button type="button" class="icon" data-next-bag aria-label="Next bag" ${active===bags.length-1?'disabled':''}>${icon('right',16)}</button>`:
        `<span class="point-bag">${icon('select',16)} Select a brick to find its bag</span>`
  }
  const view=(index:number,focus=true)=>{
    active=index
    const bag=bags[active]
    redraw()
    if(!bag){
      stage.guideRefit=()=>stage.nav.fit(placements,'home')
      stage.show(placements,0)
    }else{
      const set=new Set(bag.pieces)
      const shown=solo?bag.pieces:placements.slice(0,steps[bag.end].start+steps[bag.end].pieces.length)
      stage.guideRefit=()=>stage.nav.fit(bag.pieces,'current',true)
      stage.show(shown.map(p=>({...p,stage:set.has(p)?1:0})),1)
      rows[active].scrollIntoView({block:'nearest',inline:'nearest'})
    }
    if(focus)stage.guideRefit()
  }
  const click=(e:MouseEvent)=>{
    const el=(e.target as Element).closest<HTMLElement>('button')
    if(!el)return
    if(el.dataset.bag!==undefined){
      const j=Number(el.dataset.bag)
      solo=false
      view(active===j?-1:j)
    }
    if(el.hasAttribute('data-next-bag'))view(active+1)
    if(el.hasAttribute('data-all-bags')){solo=false;view(-1)}
    if(el.id==='bag-solo'){solo=!solo;view(active)}
    if(el.classList.contains('prepare-bag')&&active>=0)prepare(active)
  }
  const mark=(e:Event)=>{
    const el=e.target as UiCheckboxElement
    if(el.dataset.bagDone===undefined)return
    progress.mark(bags[Number(el.dataset.bagDone)],el.checked===true)
    save()
    redraw()
  }
  const canvas=$('#workbench')
  let start:{x:number;z:number;id:number}|undefined
  const down=(e:PointerEvent)=>{
    if(!e.isPrimary||e.button!==0){start=undefined;return}
    start={x:e.clientX,z:e.clientY,id:e.pointerId}
  }
  const up=(e:PointerEvent)=>{
    const origin=start
    start=undefined
    if(!origin||origin.id!==e.pointerId||Math.hypot(e.clientX-origin.x,e.clientY-origin.z)>5)return
    const hit=stage.hit(e.clientX,e.clientY)?.piece
    if(hit){
      const step=stepOf.get(hit.id)!
      const j=bagOf[step]
      if(active===j)go(step)
      else view(j)
    }else if(active>=0)view(-1)
  }
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointerup',up)
  host.addEventListener('click',click)
  footer.addEventListener('click',click)
  panel.addEventListener('change',mark)
  // Photograph each bag once, spreading the work across idle frames. Avoid
  // taking over the inspection turntable if a modal is already open.
  const queue=new Set<number>()
  const draw=()=>{
    imageFrame=0
    if(!queue.size||!panel.isConnected)return
    if(!dialogOpen()){
      const index=queue.values().next().value!
      queue.delete(index)
      if(!images.has(index))images.set(index,studio(stage.molds).group(bags[index].pieces))
      $('.bag-model',rows[index]).innerHTML=`<img src="${images.get(index)}" alt="">`
    }
    if(queue.size)imageFrame=requestAnimationFrame(draw)
  }
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const j=Number((entry.target as HTMLElement).dataset.index)
      if(entry.isIntersecting&&!images.has(j))queue.add(j)
      else queue.delete(j)
    }
    if(!imageFrame&&queue.size)imageFrame=requestAnimationFrame(draw)
  },{root:panel,rootMargin:'150px'})
  for(const row of rows)observer.observe(row)
  view(-1)
  const focus=bagOf[last]
  if(focus>0)rows[focus].scrollIntoView({block:'nearest',inline:'nearest'})
  return {
    select:(j:number)=>{if(j>=0&&j<bags.length)view(j)},
    shift:(delta:number)=>view(Math.min(bags.length-1,Math.max(-1,active+delta))),
    close:()=>{
      observer.disconnect()
      cancelAnimationFrame(imageFrame)
      panel.removeEventListener('change',mark)
      host.removeEventListener('click',click)
      footer.removeEventListener('click',click)
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('pointerup',up)
      footer.classList.remove('overview-bar')
      host.className=''
    }
  }
}
