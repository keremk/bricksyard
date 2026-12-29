// UI SDK runs the controls that are hard to get right, as in Trainset: lists,
// menus, popovers, check boxes, sliders and dialogs. app.css styles their parts.
import '@ui-sdk/web/checkbox'
import '@ui-sdk/web/dialog'
import '@ui-sdk/web/menu'
import '@ui-sdk/web/popover'
import '@ui-sdk/web/select'
import '@ui-sdk/web/slider'
import type { UiCheckboxElement } from '@ui-sdk/web/checkbox'
import type { UiDialogElement } from '@ui-sdk/web/dialog'
import type { UiSelectElement } from '@ui-sdk/web/select'
import type { UiSliderElement } from '@ui-sdk/web/slider'
import { icon,type Icon } from './icons.ts'
import { imageStyle } from '../catalog/pictures.ts'
import { finish,item,shade,type Item } from '../catalog/parts.ts'

export const $=<E extends HTMLElement=HTMLElement>(s:string,root:ParentNode=document)=>{
  const element=root.querySelector<E>(s)
  if(!element)throw Error('Missing control '+s)
  return element
}
export const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
export const money=(cents:number)=>usd.format(cents/100)
export const number=(n:number)=>n.toLocaleString('en-US')
export function button(action:string,label:string,symbol:Icon,cls='',size=20) {
  return `<button type="button" class="icon ${cls}" data-action="${action}" data-tip="${escape(label)}" aria-label="${escape(label)}">${icon(symbol,size)}</button>`
}
export function pager(subject:string,previous:string,counter:string,next:string){
  return `<button type="button" class="icon" id="${previous}" aria-label="Previous ${escape(subject)}">${icon('left',16)}</button>
    <span class="pager-count" id="${counter}"></span>
    <button type="button" class="icon" id="${next}" aria-label="Next ${escape(subject)}">${icon('right',16)}</button>`
}
let portrait:((id:string)=>string)|undefined
export function usePortraits(draw:(id:string)=>string){portrait=draw}
export function picture(id:string) {
  if(portrait&&id.startsWith('person:'))return `<span class="picture" style="background:center/contain no-repeat url(${portrait(id)})" aria-hidden="true"></span>`
  const bg=imageStyle(id)
  return bg?`<span class="picture" style="${bg}" aria-hidden="true"></span>`:
    `<span class="picture custom" aria-hidden="true">${icon('cube')}</span>`
}
export function dot(c:number){
  return `<i class="swatch" style="--swatch:${finish(c)}"></i>`
}
export function colors(i:Item) {
  return i.variants.map(v=>`<button type="button" data-variant="${v.id}" data-tip="${shade(v.color)} · ${money(v.cents)}" aria-label="${shade(v.color)}" aria-pressed="${v.id===i.id}">${dot(v.color)}</button>`).join('')
}
export type { UiCheckboxElement,UiSelectElement,UiSliderElement }
export type { UiMenuElement } from '@ui-sdk/web/menu'
export type { UiPopoverElement } from '@ui-sdk/web/popover'
export const divider='<ui-menu-separator></ui-menu-separator>'
export function row(action:string,title:string,key:Icon,after='') {
  return `<ui-menu-item value="${action}">${icon(key,18)}<span>${escape(title)}</span>${after}</ui-menu-item>`
}
// Their contents follow the set, so the desk fills them when they open.
export const menu=(id:string,align='start')=>
  `<ui-menu id="${id}"><ui-menu-content class="pop" align="${align}" side-offset="7"></ui-menu-content></ui-menu>`
export const popover=(id:string)=>
  `<ui-popover id="${id}"><ui-popover-content class="pop" align="start" side-offset="7"></ui-popover-content></ui-popover>`
export type Choice=readonly [value:string,label:string]
export const options=(list:readonly Choice[])=>
  list.map(([value,label])=>`<ui-select-item value="${escape(value)}">${escape(label)}</ui-select-item>`).join('')
export function picker(id:string,label:string,list:readonly Choice[]=[],value=list[0]?.[0]??'',cls=''){
  return `<ui-select id="${id}" value="${escape(value)}"><ui-select-trigger>
    <button type="button" class="picker ${cls}" aria-label="${escape(label)}"><ui-select-value></ui-select-value>${icon('down',15)}</button>
    </ui-select-trigger><ui-select-content class="pop" side-offset="5">${options(list)}</ui-select-content></ui-select>`
}
// Fill a list again after its choices change.
export function choose(list:UiSelectElement,choices:readonly Choice[],value:string){
  $('ui-select-content',list).innerHTML=options(choices)
  list.value=value
}
export function check(id:string,label:string,on=false,more=''){
  return `<label class="check"${more}>${box(`id="${id}"`,on)}${label}</label>`
}
export function box(attributes:string,on=false){
  return `<ui-checkbox ${attributes}${on?' default-checked':''}><ui-checkbox-indicator aria-hidden="true">${icon('tick',12)}</ui-checkbox-indicator></ui-checkbox>`
}
export function slider(id:string,label:string,min:number,max:number,value=min){
  return `<ui-slider id="${id}" min="${min}" max="${max}" step="1" value="${value}" thumb-alignment="edge"><ui-slider-control><ui-slider-track>
    <ui-slider-indicator></ui-slider-indicator><ui-slider-thumb aria-label="${escape(label)}"></ui-slider-thumb></ui-slider-track></ui-slider-control></ui-slider>`
}
// A list, menu or popover has the keyboard while it is open. A list also picks
// options by typing while it only has focus.
export const keyboardTaken=(e:KeyboardEvent)=>
  !!document.querySelector(':is(ui-dialog-content,ui-menu-content,ui-select-content,ui-popover-content)[data-open]')||
  e.target instanceof Element&&!!e.target.closest('ui-select')
const stepping=/^(Arrow|Page|Home|End)/
export const movesSlider=(e:KeyboardEvent)=>e.target instanceof Element&&!!e.target.closest('ui-slider')&&stepping.test(e.key)
export function search(id:string,placeholder:string,label=placeholder) {
  return `<label class="search">${icon('search',18)}<input id="${id}" autocomplete="off" type="search" aria-label="${escape(label)}" placeholder="${escape(placeholder)}"></label>`
}
export function pieceQuantity(kind:'owned'|'found',key:string,label:string,max:number,value?:number){
  return `<input class="piece-quantity" type="number" inputmode="numeric" min="0" max="${max}" step="1"
    value="${value??''}" placeholder="—" data-${kind}="${escape(key)}" aria-label="${escape(label)}">`
}
export function countLabel(id:string) {
  const i=item(id)
  return i.components.length>1?i.components.length+' pcs':'#'+id
}
export const modal=`<ui-dialog id="dialog"><ui-dialog-backdrop hidden></ui-dialog-backdrop>
  <ui-dialog-content class="modal" initial-focus="content" hidden>
    <div class="modal-head"><ui-dialog-title></ui-dialog-title>
    <ui-dialog-close><button class="icon" aria-label="Close dialog">${icon('close')}</button></ui-dialog-close></div>
    <div id="modal-content"></div>
  </ui-dialog-content></ui-dialog>`
export function openDialog(title:string,html:string,style='',focus='content') {
  $('ui-dialog-title').textContent=title
  $('ui-dialog-content').className='modal '+style
  $('ui-dialog-content').setAttribute('initial-focus',focus)
  $('#modal-content').innerHTML=html
  reopenDialog()
}
export function reopenDialog(){$<UiDialogElement>('#dialog').open=true}
export function dialogOpen(){return $<UiDialogElement>('#dialog').open}
export function closeDialog(){$<UiDialogElement>('#dialog').open=false}
export function tips(){
  const tip=$('#tip')
  let timer=0,active:HTMLElement|null=null
  function hide(){clearTimeout(timer);tip.hidden=true;active=null}
  document.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return
    const el=(e.target as Element).closest<HTMLElement>('[data-tip]')
    if(!el||dialogOpen()||el.hasAttribute('disabled')){hide();return}
    if(el===active)return
    hide()
    active=el
    timer=window.setTimeout(()=>{
      if(!el.isConnected||!el.matches(':hover'))return
      tip.textContent=el.dataset.tip!
      tip.hidden=false
      const r=el.getBoundingClientRect()
      const left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,r.left+(r.width-tip.offsetWidth)/2))
      const top=r.bottom+tip.offsetHeight+12<innerHeight?r.bottom+7:r.top-tip.offsetHeight-7
      tip.style.transform=`translate(${left}px,${top}px)`
    },420)
  })
  document.addEventListener('pointerdown',hide,true)
  document.addEventListener('scroll',hide,true)
  window.addEventListener('blur',hide)
}
