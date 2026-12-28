import '@ui-sdk/web/dialog'
import type { UiDialogElement } from '@ui-sdk/web/dialog'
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
export function row(action:string,title:string,key:Icon,after='') {
  return `<button type="button" class="option" data-action="${action}">${icon(key,18)}<span>${escape(title)}</span>${after}</button>`
}
export function search(id:string,placeholder:string) {
  return `<label class="search">${icon('search',18)}<input id="${id}" autocomplete="off" type="search" aria-label="${placeholder}" placeholder="${placeholder}"></label>`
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
  $<UiDialogElement>('#dialog').open=true
}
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
