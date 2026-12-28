import { item,shade,storeShade,partById } from '../catalog/parts.ts'
import { instructions,kitStep } from '../build/kits.ts'
import { markets,pickABrick,priceDate } from '../build/shopping.ts'
import { pref } from '../project/store.ts'
import type { Piece,Project } from '../project/format.ts'
import { uses } from './uses.ts'
import { turntable } from '../render/turntable.ts'
import type { Molds } from '../render/molds.ts'
import { $,closeDialog,dialogOpen,escape,money,number,openDialog,picture } from './controls.ts'
import { icon } from './icons.ts'

interface Context {bagNumber:number;bag:Piece[];step:Piece[]}

// Include identical loose elements inside subassemblies, just as the order file does.
function usage(id:string,model:Project,context?:Context){
  const cents=item(id).cents
  const row=(name:string,group:Piece[])=>{
    let qty=0
    for(const p of group)for(const part of item(p.item).components)if(part.id===id)qty++
    return qty?`<div><span>${name}</span><b>×${number(qty)}</b><span>${money(qty*cents)}</span></div>`:''
  }
  const all=row('Full set',model.pieces)
  if(!all)return ''
  const local=context?row('This step',context.step)+row('Bag '+context.bagNumber,context.bag):''
  return `<div class="part-usage" aria-label="Quantities and US price estimates">${local}${all}</div>
    <details class="part-uses"><summary>Find in instructions</summary>${uses(model,id)}</details>`
}

export async function examine(molds:Molds,id:string,model:Project,context?:Context) {
  const part=item(id)
  const steps=instructions(part)
  const region=pref.get('country')??'en-us'
  const market=markets.some(m=>m[0]===region)?region:'en-us'
  const kind=steps.length?'Assembly guide':'Part details'
  openDialog(part.name,`<div class="turntable"><div id="preview-part">Loading part…</div>
    <div class="spin-help">${icon('orbit',15)} Drag to rotate</div>
    <button class="icon" aria-label="Reset part view" id="reset-part">${icon('home',17)}</button>
    </div>
    <div id="assembly-step"></div>
    <div class="actions">
      <span class="assembly-cost">${money(part.cents)} ${steps.length?'est.':'each'}</span><div class="spacer"></div>
      ${steps.length>1?'<button type="button" class="outline" id="prior-kit">Previous</button>':''}
      <button type="button" class="primary" id="next-kit">Done</button>
    </div>`,'examine')
  const host=$('#preview-part')
  const detail=$('#assembly-step')
  let table:ReturnType<typeof turntable>|undefined
  let index=steps.length?0:-1
  const next=$('#next-kit')
  const prior=document.querySelector<HTMLButtonElement>('#prior-kit')
  const render=()=>{
    table?.show(index)
    const s=steps.length?kitStep(part,index):undefined
    const caption=s?.title??`${part.w} × ${part.d} ${part.w*part.d===1?'stud':'studs'} · ${part.h} ${part.h===1?'plate':'plates'} high`
    const counts=s?.counts??new Map([[part.id,1]])
    const label=steps.length?`${kind} · ${index+1} of ${steps.length}`:kind
    const bridge=part.kind==='bridge'&&index===steps.length-1
    detail.innerHTML=`<div class="assembly-label">${label}</div><h2>${escape(caption)}</h2>
      ${bridge?`<label class="raise-deck">Lift deck<input type="range" min="0" max="90" value="0" id="lift-preview"><output>0°</output></label>`:''}
      ${s?`<p>${s.description}</p>`:''}
      <div class="components">${[...counts].map(([key,n])=>{
        const el=partById(key)
        return `<a href="${pickABrick(market,key)}" target="_blank" rel="noopener">
          ${picture(key)} <strong>${n} ×</strong> <span>${escape(el.name)} · ${shade(el.color)}</span>
          <small>#${el.id} ${icon('open',12)}</small></a>`
      }).join('')}</div>
      ${!s?`<div class="store-detail"><strong>Design ${part.components[0].design}</strong><span>LEGO color · ${escape(storeShade(part.color))}</span></div>
        ${usage(id,model,context)}
        <a class="source-part" href="${pickABrick(market,id)}" target="_blank" rel="noopener">View on LEGO Pick a Brick ${icon('open',14)}</a>`:''}
      <div class="price-date">US estimate from ${priceDate}. Check local stock and quantity.</div>`
    if(bridge){
      const lift=$<HTMLInputElement>('#lift-preview')
      lift.oninput=()=>{
        $('.raise-deck output').textContent=lift.value+'°'
        table?.show(index,Number(lift.value)/90,false)
      }
    }
    if(prior)prior.disabled=index===0
    next.textContent=index<steps.length-1?'Next':'Done'
  }
  render()
  if(prior)prior.onclick=()=>{if(index>0){index--;render()}}
  next.onclick=()=>{if(index<steps.length-1){index++;render()}else closeDialog()}
  $('#reset-part').onclick=()=>table?.reset()
  const observer=new MutationObserver(()=>{
    if(!dialogOpen()||!host.isConnected){table?.dispose();observer.disconnect()}
  })
  observer.observe($('#dialog'),{childList:true,attributes:true,subtree:true})
  try{
    if(['brick','plate','tile','bridge'].includes(part.kind))await molds.full()
    if(!dialogOpen()||!host.isConnected)return
    table=turntable(molds,part,host)
    render()
  }catch(e){
    host.textContent='The 3D detail could not load. The element list is still available.'
    console.warn(e)
  }
}
