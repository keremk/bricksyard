import { item,shade } from '../catalog/parts.ts'
import { colorGroups,targetColors,replaceColor,type Replacement } from '../build/palette.ts'
import { net } from './order.ts'
import { turntable } from '../render/turntable.ts'
import { $,closeDialog,dialogOpen,dot,escape,money,number,openDialog,picture } from './controls.ts'
import { icon } from './icons.ts'
import type { Builder } from './builder.ts'

export function palette(b:Builder,scope:'all'|'matching'|'selection'='all'){
  const draft=b.draft,model=draft.model
  const restricted=scope==='selection'
  const source=restricted?b.selected:model.pieces
  const groups=colorGroups(source)
  if(!groups.length){
    openDialog('Replace color',`<p>Place a brick with a color option first. To change a figure, select it and choose <strong>Customize figure</strong>.</p>
      <div class="actions"><button type="button" class="primary" data-action="close">Done</button></div>`)
    return
  }
  const picked=scope==='matching'&&b.active?item(b.active.item):undefined
  const ids=restricted?new Set(source.map(p=>p.id)):undefined
  const before=net(model)
  openDialog(restricted?'Replace color in selection':'Replace color in set',`<form id="repaint">
    <div class="turntable"><div id="preview-part"></div>
      <button type="button" id="compare-color" class="soft" aria-pressed="false">Show original</button>
      <button type="button" class="icon" aria-label="Reset preview" id="reset-part">${icon('home',17)}</button>
    </div>
    <div class="repaint-scope">
      <label class="field">From<select id="old-color">${groups.map(g=>`<option value="${g.color}">${escape(shade(g.color))} · ${number(g.count)}</option>`).join('')}</select></label>
      <label class="field">Shape<select id="match-shape"></select></label>
    </div>
    <div class="base-caption">To <strong id="new-color"></strong></div>
    <div id="targets" role="group" aria-label="New color"></div>
    <div id="color-summary" aria-live="polite"></div>
    <div class="actions">
      <button type="button" class="soft" data-action="close">Cancel</button>
      <button type="submit" class="primary">Apply changes</button>
    </div></form>`,'examine recolor')
  const host=$('#preview-part')
  const table=turntable(b.stage.molds,item(source[0].item),host)
  $('#reset-part').onclick=table.reset
  const form=$<HTMLFormElement>('#repaint')
  const from=$<HTMLSelectElement>('#old-color')
  const shape=$<HTMLSelectElement>('#match-shape')
  const targets=$('#targets')
  const apply=$<HTMLButtonElement>('#repaint [type=submit]')
  const summary=$('#color-summary')
  const compare=$<HTMLButtonElement>('#compare-color')
  let choice:Replacement
  let next=source
  let to=-1
  const view=(original=false)=>{
    compare.setAttribute('aria-pressed',String(original))
    compare.textContent=original?'Show changes':'Show original'
    table.array(original?source:next)
  }
  compare.onclick=()=>view(compare.getAttribute('aria-pressed')!=='true')
  const group=()=>groups.find(g=>g.color===Number(from.value))!
  const preview=()=>{
    choice={from:group().color,to,ids,shape:shape.value||undefined}
    $('#new-color').textContent=to<0?'No other colors available':shade(to)
    for(const button of targets.querySelectorAll<HTMLButtonElement>('[data-replace]'))
      button.setAttribute('aria-pressed',String(Number(button.dataset.replace)===to))
    const result=replaceColor(model.pieces,choice)
    next=ids?result.pieces.filter(q=>ids.has(q.id)):result.pieces
    const {changed,skipped,unavailable}=result
    apply.disabled=compare.disabled=!changed
    view()
    const after=net({...model,pieces:result.pieces})
    const amount=(n:number)=>number(n)+(n===1?' part':' parts')
    summary.innerHTML=changed?`<div><strong>${amount(changed)} will change</strong>
      <span>To buy · ${money(before.balance)} → ${money(after.balance)}</span></div>
      ${skipped?`<details><summary>${amount(skipped)} will stay ${escape(shade(choice.from))}</summary>
        <p>These shapes have no matching catalog entry in ${escape(shade(to))}.</p>
        ${[...unavailable].map(([i,n])=>`<div>${picture(i.id)} ${escape(i.name)} <b>×${number(n)}</b></div>`).join('')}</details>`:''}`:
      '<p>Choose another shape or source color. Every replacement needs a matching catalog element.</p>'
  }
  const render=()=>{
    const options=targetColors(group().entries,shape.value||undefined)
    if(!options.some(([color])=>color===to))to=options[0]?.[0]??-1
    targets.innerHTML=options.map(([c,n])=>`<button type="button" data-replace="${c}" title="${escape(shade(c))} · ${number(n)}" aria-label="${escape(shade(c))}">${dot(c)}</button>`).join('')
    for(const button of targets.querySelectorAll<HTMLButtonElement>('[data-replace]'))
      button.onclick=()=>{to=Number(button.dataset.replace);preview()}
    preview()
  }
  const start=(code='')=>{
    shape.innerHTML='<option value="">All shapes</option>'+group().entries.map(([i,n])=>`<option value="${i.code}">${escape(i.name)} · ${number(n)}</option>`).join('')
    if(code&&group().entries.some(([i])=>i.code===code))shape.value=code
    render()
  }
  if(picked&&groups.some(g=>g.color===picked.color))from.value=String(picked.color)
  from.onchange=()=>start()
  shape.onchange=render
  form.onsubmit=e=>{
    e.preventDefault()
    if(apply.disabled)return
    const err=draft.model!==model?'Reopen Replace color after the current edit.':draft.repaint(choice)
    if(err){summary.textContent=err;return}
    closeDialog()
    if(ids)b.highlight(new Set(ids))
    else b.choose()
  }
  const observer=new MutationObserver(()=>{
    if(!dialogOpen()||!host.isConnected){table.dispose();observer.disconnect()}
  })
  observer.observe($('#dialog'),{childList:true,attributes:true,subtree:true})
  start(picked?.code)
}
