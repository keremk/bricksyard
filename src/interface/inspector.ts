import { item,shade,choices,figureSlots,canLight,illuminates,type Item } from '../catalog/parts.ts'
import { $,button,check,dot,colors,picker,countLabel,escape,money,number,picture } from './controls.ts'
import { icon } from './icons.ts'
import type { Builder } from './builder.ts'
import { paintable } from '../build/palette.ts'

function figure(def:Item){
  return `<details class="outfit"><summary>${icon('tune',16)} Customize figure</summary>
    <div class="slots">${figureSlots.map((name,i)=>{
      const current=def.components[i]
      const options=choices[i].map(el=>[el.id,(i===3?el.name:shade(el.color))+' · '+el.id] as const)
      if(i===3)options.push(['none','None'])
      return `<label>${current?picture(current.id):'<span class="picture"></span>'}${name}
        ${picker('slot-'+i,name,options,current?.id??'none')}</label>`
    }).join('')}</div>
  </details>`
}

export function inspect(builder:Builder){
  const t=builder.tool
  $('#tools').querySelectorAll<HTMLButtonElement>('button:not([data-action=grid],[data-action=layers])').forEach(el=>{
    el.setAttribute('aria-pressed',String(t===el.dataset.action))
  })
  const p=builder.active
  const i=builder.pending??(p?item(p.item):undefined)
  const editor=$('#editor')
  const outfit=!!editor.querySelector('details[open]')
  const g=builder.group
  const multi=builder.multiple
  editor.hidden=!i&&!g&&!multi&&!['paint','erase','pick'].includes(t)
  $('#stage').classList.toggle('editing',!editor.hidden)
  const cancel=button('deselect','Cancel (Esc)','close','muted',17)
  const replace=`<button type="button" class="stage-link" data-action="replace-color">${icon('paint',15)}<span>${multi?'Replace color in selection':'Recolor matching parts'}</span>${icon('right',13)}</button>`
  const stage=p&&!builder.pending?`<button class="stage-link" data-action="stages">${icon('build',15)}
    <span>${multi?'Assign build stage':escape(builder.draft.model.stages[p.stage])}</span>${icon('right',13)}</button>`:''
  const editBar=`<div class="edit-actions">
      ${button('multi','Add or remove parts (Shift-click)','add','',18)}
      ${button('supported','Select supported parts above (U)','above','',18)}
      ${button('rotate','Rotate (R)','rotate','',19)}
      ${button('move','Move (M)','move','',18)}
      ${button('clone','Duplicate (D)','copy','',18)}
      ${button('repeat','Repeat selection','tiles','',18)}
      ${button('inspect','Focus on selection','target','',18)}
      ${button('remove','Delete (⌫)','delete','danger',18)}</div>`
  const placeBar=`<div class="edit-actions">${button('rotate','Rotate (R)','rotate','',19)}
    <small>${builder.rotation*90}°</small><span class="spacer"></span><span class="micro">${t==='move'?'Click to move':'Click to place'}</span></div>`
  if(multi||g){
    const parts=g?.parts??builder.selected
    const count=parts.reduce((n,p)=>n+item(p.item).components.length,0)
    const cost=parts.reduce((n,p)=>n+item(p.item).cents,0)
    const title=g?(t==='move'?'Move selection':g.name==='Selection'?'Place selection':'Insert '+g.name):number(parts.length)+' parts selected'
    editor.innerHTML=`<div class="part-info">${icon('cube',25)}
      <div><h3>${escape(title)}</h3><span>${number(count)} ${count===1?'piece':'pieces'} · ${money(cost)}</span></div>
      <div class="spacer"></div>${cancel}</div>
      ${g?placeBar:`<div class="group-commands">
        <button class="outline" data-action="copy">Copy</button>
        <button class="outline" data-action="save-selection">Save as set</button>
        </div>${parts.some(p=>paintable(item(p.item)))?replace:''}${stage}${editBar}`}`
  }else if(i){
    const name=i.kind==='figure'||i.kind==='bridge'?countLabel(i.id):shade(i.color)
    const details=`${escape(name)} · ${money(i.cents)}`
    const id=`<button type="button" class="element" data-examine="${i.id}">${i.components.length===1?'Element #'+i.id:'Assembly guide'} ${icon('right',12)}</button>`
    const title=builder.pending?`${t==='move'?'Move':'Place'} ${i.name}`:i.name
    const swatch=i.variants.length>1?`<div class="colors">${colors(i)}</div>`:''
    const glow=canLight(i)?`<div class="lighting-toggle" data-tip="A visual effect only. No light kit is included.">${
      check('lit','Glow in the dark theme '+icon('moon',14),illuminates(i,builder.pending?builder.pendingLight:p?.lit))}</div>`:''
    editor.innerHTML=`<div class="part-info">${picture(i.id)}
      <div><h3>${escape(title)}</h3><span>${details}</span>${id}</div>
      <div class="spacer"></div>${cancel}</div>
      ${swatch}${glow}${i.kind==='figure'?figure(i):''}
      ${p&&!builder.pending?(paintable(i)&&i.variants.length>1?replace:'')+stage+editBar:placeBar}`
    if(outfit&&i.kind==='figure')$<HTMLDetailsElement>('details',editor).open=true
  }else if(t==='paint'){
    editor.innerHTML=`<div class="part-info"><button class="paint-color" data-action="choose-paint">${dot(builder.color)} ${shade(builder.color)} ${icon('down',15)}</button>
      <div class="spacer"></div>${cancel}</div><p>Click a compatible part to recolor it.</p>
      ${builder.draft.count?`<button type="button" class="stage-link" data-action="replace-all">${icon('paint',15)}<span>Replace a color in set</span>${icon('right',13)}</button>`:''}`
  }else if(t==='erase'||t==='pick'){
    editor.innerHTML=`<div class="part-info"><h3>${t==='erase'?'Click a part to remove it':'Click a part to copy it'}</h3>${cancel}</div>`
  }else editor.replaceChildren()
  editor.querySelector('[data-action=multi]')?.setAttribute('aria-pressed',String(builder.adding))
  if(builder.adding)editor.insertAdjacentHTML('beforeend','<p>Tap parts to add or remove them.</p>')
}
