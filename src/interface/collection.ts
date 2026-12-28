import type { Project,Piece } from '../project/format.ts'
import type { Projects } from '../project/store.ts'
import { quantity } from '../project/draft.ts'
import { boxOf } from '../build/board.ts'
import { studio } from '../render/photographer.ts'
import type { Molds } from '../render/molds.ts'
import { $,dialogOpen,escape,number,openDialog,search } from './controls.ts'
import { icon } from './icons.ts'
import { samples } from '../sets/samples.ts'

// Edits create fresh arrays, so cached previews cannot outlive their model.
// Photos are produced locally on demand. No additional project files are stored.
const photos=new WeakMap<Piece[],string>()
export function projects(store:Projects,active:Project|undefined,molds:Molds){
  const own=store.list()
  // The ready-made sets follow the owner's. They have no date and can't be deleted.
  const entries:{model:Project;saved?:number}[]=[...own,...samples.map(s=>({model:s.make()}))]
  const date=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'})
  const recovery=store.recovery.map((q,i)=>`<button class="option" data-recovery="${i}">${icon('export',16)} Download for review · ${escape(q.name)}</button>`).join('')
  openDialog('My sets',`<div class="collection-tools">
      ${search('set-filter','Find a saved set')}
      <button class="outline" data-action="import">${icon('upload',16)}Open file</button>
      <button class="primary" data-action="new">${icon('add',17)}New set</button>
    </div>
    ${recovery}
    <div class="project-list scroller">${entries.map(({model:m,saved},index)=>{
      const count=quantity(m),box=boxOf(m.pieces)
      const current=m.id===active?.id
      const info=count?`${number(count)} ${count===1?'piece':'pieces'} · ${box.w} × ${box.d} studs`:'Empty table'
      const name=escape(m.name)
      return (index===own.length?'<h3 class="ready-made">Ready-made sets</h3>':'')+`<article class="project" data-entry="${index}">
        <button type="button" data-load="${m.id}" title="Open ${name}">
          <span class="set-picture">${icon(count?'cube':'grid',28)}</span>
          <strong>${name}</strong><small>${info}</small>
        </button>
        <div class="set-options">
          ${current?`<span class="current-set">${icon('done',14)} Current</span>`:
            `${count&&active?`<button type="button" class="outline" data-insert="${m.id}" aria-label="Insert ${name}">${icon('add',14)}Insert</button>`:'<span></span>'}
            ${saved?`<button type="button" aria-label="Delete set" title="Delete ${name}" class="icon danger" data-erase="${m.id}">${icon('delete',16)}</button>`:''}`}
          ${saved?`<small>${date.format(saved)}</small>`:''}
        </div></article>`
    }).join('')}</div>
    <div class="empty" id="no-sets" hidden>No matching sets</div>
    <p class="collection-note">${store.canSave?'Saved in this browser.':'Browser storage unavailable. Download your sets before closing this tab.'} ${active?'Open a set to edit it, or use Insert to add a copy to your current build.':'Open a set to edit it. Your first change to a ready-made set saves a copy.'}</p>`,'collection')
  const host=$('.project-list')
  const cards=[...host.querySelectorAll<HTMLElement>('.project')]
  const filter=$<HTMLInputElement>('#set-filter')
  const empty=$('#no-sets')
  filter.oninput=()=>{
    const term=filter.value.trim().toLowerCase()
    for(const [j,card] of cards.entries())card.hidden=!entries[j].model.name.toLowerCase().includes(term)
    $('.ready-made',host).hidden=!cards.slice(own.length).some(c=>!c.hidden)
    host.scrollTop=0
    empty.hidden=cards.some(c=>!c.hidden)
  }
  const queue=new Set<HTMLElement>()
  let frame=0
  const stop=()=>{
    lazy.disconnect()
    changes.disconnect()
    cancelAnimationFrame(frame)
  }
  const render=()=>{
    frame=0
    if(!host.isConnected||!dialogOpen()){stop();return}
    const card=queue.values().next().value
    if(!card)return
    queue.delete(card)
    lazy.unobserve(card)
    const {pieces}=entries[Number(card.dataset.entry)].model
    if(!card.hidden&&pieces.length){
      const src=photos.get(pieces)??studio(molds).group(pieces)
      photos.set(pieces,src)
      $('.set-picture',card).innerHTML=`<img src="${src}" alt="">`
    }else if(card.hidden)lazy.observe(card)
    if(queue.size)frame=requestAnimationFrame(render)
  }
  const lazy=new IntersectionObserver(events=>{
    for(const event of events){
      const card=event.target as HTMLElement
      if(event.isIntersecting)queue.add(card)
      else queue.delete(card)
    }
    if(!frame&&queue.size)frame=requestAnimationFrame(render)
  },{root:host,rootMargin:'140px'})
  for(const card of cards)lazy.observe(card)
  const changes=new MutationObserver(()=>{if(!dialogOpen()||!host.isConnected)stop()})
  changes.observe($('#dialog'),{childList:true,attributes:true,subtree:true})
}
