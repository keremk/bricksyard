import type { Draft } from '../project/draft.ts'
import { quantity } from '../project/draft.ts'
import { maximum,type Piece } from '../project/format.ts'
import { StageOrder } from '../build/stages.ts'
import { $,closeDialog,escape,number,openDialog } from './controls.ts'
import { icon } from './icons.ts'

export function stages(draft:Draft,selected:Piece[]){
  const order=new StageOrder(draft.model)
  let index=selected[0]?.stage??order.last
  const n=quantity({pieces:selected})
  openDialog('Build stages',`<form id="stages">
    <p>Group your instructions by section. New bricks go into the last stage. The guide moves covered pieces earlier when needed.</p>
    <div class="stage-switch">
      <select id="stage-list" aria-label="Choose stage"></select>
      <button type="button" class="outline" id="new-stage">${icon('add',16)}New stage</button>
    </div>
    <label class="field">Stage name<input id="stage-name" type="text" maxlength="80" required></label>
    <div class="stage-tools">
      <button type="button" id="earlier" class="outline">${icon('chevronUp',16)}Earlier</button>
      <button type="button" id="later" class="outline">${icon('down',16)}Later</button>
      <button type="button" id="merge-stage" class="soft"></button>
    </div>
    <div id="assign-area"></div>
    <div id="stage-note"></div>
    <div class="error" role="alert"></div>
    <div class="actions"><button type="button" data-action="close" class="soft">Cancel</button>
      <button class="primary" type="submit">Save stages</button>
    </div></form>`,'stage-modal')
  const form=$<HTMLFormElement>('#stages')
  const list=$<HTMLSelectElement>('#stage-list')
  const title=$<HTMLInputElement>('#stage-name')
  const add=$<HTMLButtonElement>('#new-stage')
  const earlier=$<HTMLButtonElement>('#earlier')
  const later=$<HTMLButtonElement>('#later')
  const merge=$<HTMLButtonElement>('#merge-stage')
  const assign=$('#assign-area')
  const error=$('.error',form)
  const note=$('#stage-note')
  function caption(){
    const last=order.list[order.last]
    note.textContent='Next bricks go into '+(last.name.trim()||'stage '+(order.last+1))+'.'
  }
  function draw(){
    const counts=order.counts()
    list.innerHTML=order.list.map(({name},i)=>`<option value="${i}">${i+1}. ${escape(name)} · ${number(counts[i])} pcs</option>`).join('')
    list.value=String(index)
    title.value=order.list[index].name
    earlier.disabled=!index
    later.disabled=index===order.last
    add.disabled=order.last>=maximum-1
    merge.disabled=!order.last
    merge.textContent=!counts[index]?'Remove empty':index?'Merge with previous':'Merge with next'
    if(selected.length){
      const assigned=selected.every(p=>order.stageOf(p.id)===order.list[index])
      const label=number(n)+(n===1?' piece':' pieces')
      assign.innerHTML=assigned?`<span>${icon('done',16)} ${label} selected in this stage</span>`:
        `<button type="button" id="assign-stage" class="outline">Move ${label} here</button>`
      if(!assigned)$('#assign-stage').onclick=()=>{order.assign(index,selected);draw()}
    }
    error.textContent=order.check(order.proposal())
    caption()
  }
  list.onchange=()=>{index=Number(list.value);draw()}
  title.oninput=()=>{
    order.list[index].name=title.value
    list.options[index].textContent=`${index+1}. ${title.value} · ${number(order.counts()[index])} pcs`
    if(error.textContent)error.textContent=order.check(order.proposal())
    caption()
  }
  add.onclick=()=>{index=order.add();draw();title.select()}
  earlier.onclick=()=>{index=order.move(index,-1);draw()}
  later.onclick=()=>{index=order.move(index,1);draw()}
  merge.onclick=()=>{index=order.merge(index);draw()}
  form.onsubmit=e=>{
    e.preventDefault()
    const issue=draft.arrange(order)
    if(issue)error.textContent=issue
    else closeDialog()
  }
  draw()
}
