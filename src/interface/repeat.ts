import { item,shade } from '../catalog/parts.ts'
import { halfBrick,initialPattern,repeat } from '../build/repeat.ts'
import { turntable } from '../render/turntable.ts'
import { $,check,closeDialog,dialogOpen,money,number,openDialog,picker,type UiCheckboxElement,type UiSelectElement } from './controls.ts'
import { icon } from './icons.ts'
import type { Builder } from './builder.ts'

export function pattern(b:Builder){
  const selection=b.selected
  if(!selection.length)return
  const draft=b.draft,model=draft.model
  const cap=selection.length===1?halfBrick(selection[0]):undefined
  const count=(label:string,id:string,value:number)=>`<label class="field">${label}
    <input type="number" id="${id}" min="1" max="512" step="1" value="${value}" required>
  </label>`
  openDialog('Repeat selection',`<form id="repeat">
    <div class="turntable"><div id="preview-part"></div>
      <div class="spin-help">${icon('orbit',15)} Drag to rotate</div>
      <button type="button" class="icon" aria-label="Reset preview" id="reset-part">${icon('home',17)}</button>
    </div>
    <p>Counts include the original. Directions are relative to the front of the set.</p>
    <div class="repetition">
      ${count('Across','across',initialPattern.across)}
      ${count('Deep','deep',initialPattern.deep)}
      ${count('Layers','high',initialPattern.high)}
      <label class="field">Gap in studs<input type="number" id="gap" value="0" min="0" max="64" required></label>
    </div>
    <div class="directions">
      <label class="field">Across${picker('horizontal','Across',[['right','To the right'],['left','To the left']])}</label>
      <label class="field">Depth${picker('vertical','Depth',[['front','To the front'],['back','To the back']])}</label>
    </div>
    ${cap?`<div id="overlap">${check('stagger','Stagger joints on alternate layers')}</div>
      <div id="stagger-info"></div>`:''}
    <div id="pattern-audit" aria-live="polite"></div>
    <div class="actions">
      <button type="button" class="soft" data-action="close">Cancel</button>
      <button class="primary" type="submit">Add copies</button>
    </div>
  </form>`,'examine repeat')
  const host=$('#preview-part')
  const table=turntable(b.stage.molds,item(selection[0].item),host)
  $('#reset-part').onclick=table.reset
  const form=$<HTMLFormElement>('#repeat')
  const state=$('#pattern-audit')
  const apply=$<HTMLButtonElement>('#repeat [type=submit]')
  const stagger=form.querySelector<UiCheckboxElement>('#stagger')
  const value=(key:string)=>$<HTMLInputElement>('#'+key,form).valueAsNumber
  let next=repeat(draft,selection,initialPattern)
  let frame=0
  function update(){
    frame=0
    const across=value('across'),deep=value('deep'),high=value('high'),gap=value('gap')
    if(cap&&stagger){
      const on=high>1&&gap===0&&(cap.along==='x'?across:deep)>1
      stagger.disabled=!on
      if(!on)stagger.checked=false
      const end=item(cap.id)
      const parallel=(cap.along==='x'?deep:across)>1
      $('#stagger-info').textContent=on?
        (stagger.checked?'':'Stagger to tie neighboring stacks together. ')+
        (parallel?'Span parallel rows with crosswise bricks or plates. ':'')+
        `End bricks use ${end.name.toLowerCase()} in ${shade(end.color).toLowerCase()} · #${cap.id}`:
        `Use two layers and two bricks ${cap.along==='x'?'across':'deep'} with no gap.`
    }
    const left=$<UiSelectElement>('#horizontal').value==='left'
    const back=$<UiSelectElement>('#vertical').value==='back'
    next=repeat(draft,selection,{across,deep,high,gap,left,back,stagger:!!stagger?.checked})
    const parts=[...selection,...next.additions]
    table.array(parts)
    apply.disabled=!!next.error
    const groups=next.groups>1?number(next.groups)+' separate assemblies':'One connected assembly'
    if(next.error){
      state.className='error'
      state.textContent=next.error
    }else{
      state.className='repeat-result'
      state.innerHTML=`<strong>+${number(next.count)} ${next.count===1?'piece':'pieces'} · ${money(next.cents)} est.</strong>
        <span>${number(draft.count+next.count)} pieces in set · ${groups}</span>`
    }
  }
  form.oninput=()=>{
    if(!frame)frame=requestAnimationFrame(update)
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if(frame){cancelAnimationFrame(frame);update()}
    const err=draft.model!==model?'Reopen Repeat after the current edit.':next.error||draft.group(next.additions,'insert')
    if(err){state.className='error';state.textContent=err;return}
    const made=draft.model.pieces.slice(-next.additions.length)
    closeDialog()
    b.highlight(new Set([...selection,...made].map(p=>p.id)))
  }
  const observer=new MutationObserver(()=>{
    if(!dialogOpen()||!host.isConnected){
      cancelAnimationFrame(frame)
      table.dispose()
      observer.disconnect()
    }
  })
  observer.observe($('#dialog'),{childList:true,attributes:true,subtree:true})
  update()
}
