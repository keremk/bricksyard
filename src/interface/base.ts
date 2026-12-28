import { base,dimensions,initialBase,surfaces } from '../build/base.ts'
import { shade } from '../catalog/parts.ts'
import type { Molds } from '../render/molds.ts'
import { studio } from '../render/photographer.ts'
import { $,check as checkbox,dot,number,money,picker,type UiCheckboxElement,type UiSelectElement } from './controls.ts'

const sizes=dimensions.map(n=>[String(n),String(n)] as const)
export const baseControls=`<div id="base-toggle">${checkbox('start-base','Start with a studded base')}</div>
  <div id="base-settings" hidden>
    <div class="base-dimensions">
      <label class="field">Width in studs${picker('base-width','Width in studs',sizes,String(initialBase.width))}</label>
      <label class="field">Depth in studs${picker('base-depth','Depth in studs',sizes,String(initialBase.depth))}</label>
    </div>
    <div class="base-caption">Surface <strong id="base-color"></strong></div>
    <div class="base-swatches">${surfaces.map(c=>`<button type="button" aria-label="${shade(c)}" data-base-color="${c}" data-tip="${shade(c)}">${dot(c)}</button>`).join('')}</div>
    <div id="base-review" aria-live="polite"></div>
  </div>`

export function setupBase(molds:Molds){
  const check=$<UiCheckboxElement>('#start-base')
  const width=$<UiSelectElement>('#base-width'),depth=$<UiSelectElement>('#base-depth')
  const panel=$('#base-settings')
  const swatches=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-base-color]'))
  const error=$('#settings .error')
  const surface=$('#base-color')
  let color=initialBase.color
  let chosen:ReturnType<typeof base>|undefined
  const update=()=>{
    panel.hidden=!check.checked
    error.textContent=''
    if(!check.checked){chosen=undefined;return}
    const settings={width:Number(width.value),depth:Number(depth.value),color}
    surface.textContent=shade(color)
    for(const button of swatches)button.setAttribute('aria-pressed',String(Number(button.dataset.baseColor)===color))
    chosen=base(settings)
    const {pieces,cents,layers}=chosen
    const mm=(studs:number)=>(studs*.8).toFixed(1)
    $('#base-review').innerHTML=`<img src="${studio(molds).group(pieces)}" alt="">
      <div><strong>${number(pieces.length)} ${pieces.length===1?'plate':'plates'} · ${money(cents)} est.</strong>
        <small>About ${mm(settings.width)} × ${mm(settings.depth)} cm</small>
        <small>${layers===1?'One full plate':'Two interlocking layers'}</small>
      </div>`
  }
  check.onchange=width.onchange=depth.onchange=update
  for(const button of swatches)button.onclick=()=>{
    color=Number(button.dataset.baseColor)
    update()
  }
  return ()=>chosen?.pieces??[]
}
