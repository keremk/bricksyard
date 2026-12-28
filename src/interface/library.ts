import { library,lookup,matches,sections,item,shade,colorNames,type Shape,type Item } from '../catalog/parts.ts'
import { example } from '../catalog/pictures.ts'
import { pref } from '../project/store.ts'
import { $, choose, dot, escape, money, picture, type UiSelectElement } from './controls.ts'
import { icon } from './icons.ts'

const popular=['3001','3003','3004','3010','3005','3009','3020','3022','3023','3039','98283','3062b','16577','lattice','guard']
const groupAll='All categories'
const available=[...new Set(library.flatMap(d=>d.variants.filter(v=>v.kind!=='figure'&&v.kind!=='bridge').map(v=>v.color)))]
export function paintOptions(selected:number,all=false,allowed=available){
  const list=available.filter(c=>allowed.includes(c))
  return `<div class="picker-head">${all?'Filter by color':'Paint color'}</div>
    ${all?`<button class="option" data-color="-1"><i class="swatch spectrum"></i>All colors${selected<0?icon('done',16):''}</button>`:''}
    <div class="palette">${list.map(c=>`<button data-color="${c}" data-tip="${colorNames(c)}" aria-label="${shade(c)}" aria-pressed="${c===selected}">${dot(c)}</button>`).join('')}</div>
    <div class="color-caption">${selected<0?'All colors':shade(selected)}</div>`
}
const filterName=(c:number)=>c===-1?'<i class="swatch spectrum"></i> All colors':dot(c)+' '+shade(c)
const favorites='Favorites'

export class Library {
  color=-1
  category=groupAll
  private panel=$('#catalog')
  private search=$<HTMLInputElement>('#search')
  private sorts=$<UiSelectElement>('#category')
  private current=''
  private stars=new Set((pref.get('stars')??'').split(',').filter(Boolean))
  private closed=new Set<string>()
  private chosen=new Map<string,string>()
  constructor(){
    this.search.addEventListener('input',()=>this.draw())
    choose(this.sorts,[groupAll,favorites,...sections].map(s=>[s,s]),this.category)
    this.sorts.addEventListener('change',()=>{
      this.category=String(this.sorts.value)
      this.draw()
    })
    this.draw()
  }
  filter(c:number){
    this.color=c
    this.draw()
  }
  options(){
    const choices=this.matches(false)
    return paintOptions(this.color,true,choices.flatMap(d=>d.variants.filter(v=>matches(this.search.value,v,v.color)).map(v=>v.color)))
  }
  toggle(code:string){
    if(this.stars.has(code))this.stars.delete(code)
    else this.stars.add(code)
    pref.set('stars',[...this.stars].join(','))
    this.draw(false)
  }
  fold(section:string) {
    if(this.closed.has(section))this.closed.delete(section)
    else this.closed.add(section)
    this.draw(false)
  }
  clear(){
    this.search.value=''
    this.color=-1
    this.category=groupAll
    this.closed.clear()
    this.draw()
  }
  active(id:string){
    if(id===this.current)return
    this.current=id
    if(id){
      const shape=item(id)
      if(!id.startsWith('person:'))this.chosen.set(shape.code,id)
    }
    this.draw(false)
  }
  private matches(colors=true){
    return library.filter(d=>
      (this.category===groupAll||this.category===d.category||this.category===favorites&&this.stars.has(d.code))&&
      lookup(this.search.value,d,colors?this.color:-1))
  }
  draw(reset=true) {
    const s=this.search.value.trim().toLowerCase()
    const unfiltered=!s&&this.category===groupAll&&this.color===-1
    const list=this.matches()
    const groups:[string,Shape[]][]=[]
    if(unfiltered){
      groups.push(['Essentials',popular.map(c=>list.find(d=>d.code===c)!)])
    }
    if(this.category===favorites)groups.push([favorites,list])
    else if(s)groups.push([`${list.length} ${list.length===1?'result':'results'}`,list])
    else for(const category of sections){
      groups.push([category,list.filter(d=>d.category===category)])
    }
    const card=(d:Shape)=>{
      const variants=d.variants.filter(v=>matches(s,v,this.color))
      const choice=variants.find(v=>v.id===this.chosen.get(d.code))??
        variants.find(v=>v===example(d))??variants[0]
      const picked=choice.id===this.current
      const title=choice.name.replace('Round brick','Round').replace(/^(Brick|Plate|Tile) (\d)/,'$2')
      const desc=choice.name+' · '+(choice.kind==='figure'||choice.kind==='bridge'?countOf(choice):shade(choice.color))+' · '+money(choice.cents)+(choice.components.length===1?' · #'+choice.id:'')
      const star=this.stars.has(d.code)
      return `<div class="card-wrap">
        <button type="button" class="part" data-id="${choice.id}" draggable="true" aria-label="${desc}" data-tip="${desc}" aria-pressed="${picked}">
          <span class="tray">${picture(choice.id)}</span>
          <span class="part-label">${escape(unfiltered&&popular.includes(d.code)?choice.name.replace('Round brick','Round'):title)}</span>
        </button>
        <button type="button" class="star" data-star="${d.code}" aria-label="${star?'Unfavorite':'Favorite'} ${choice.name}" aria-pressed="${star}">${icon('star',13)}</button></div>`
    }
    const old=this.panel.scrollTop
    this.panel.innerHTML=groups.map(([name,shapes])=>{
      if(!shapes.length)return ''
      const closed=this.closed.has(name)
      return `<section><button class="group" data-fold="${name}" aria-expanded="${!closed}">
        <span>${name}</span>${s?'':`<span class="items">${shapes.length}</span>`}<span class="spacer"></span>${icon('down',15)}</button>
        <div class="cards"${closed?' hidden':''}>${shapes.map(card).join('')}</div></section>`
    }).join('')||`<div class="empty">${icon('search',25)}<strong>${this.category===favorites&&!this.stars.size?'No favorites yet':'No matching parts'}</strong>
      <p>${this.category===favorites&&!this.stars.size?'Star a part to keep it here.':'Try another color, name or ID.'}</p>
      <button class="outline" type="button" data-action="clear">Show all parts</button></div>`
    this.panel.scrollTop=reset?0:old
    this.sorts.value=this.category
    $('#filter').innerHTML=filterName(this.color)
    $('.filters>:last-child .picker').classList.toggle('chosen',this.color>=0)
    $('.picker',this.sorts).classList.toggle('chosen',this.category!==groupAll)
  }
}
function countOf(i:Item){return i.components.length+' pcs'}
