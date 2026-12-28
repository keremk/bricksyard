import type { Project } from '../project/format.ts'
import type { Organization } from '../build/bags.ts'
import { shade,storeShade } from '../catalog/parts.ts'
import { markets,pickABrick,shopping } from '../build/shopping.ts'
import { pref } from '../project/store.ts'
import { $,escape,number,openDialog,picture } from './controls.ts'
import { icon } from './icons.ts'

// Sorting the physical order into bags is separate from marking a step built
// and from deducting owned parts. Retain the match only for this exact count.
export function prepare(model:Project,guide:Organization,index:number){
  const bag=guide.bags[index]
  const bill=shopping(bag)
  const key='sorted.'+model.id+'.'+index
  const sorted=new Map<string,number>()
  try{
    const stash=JSON.parse(pref.get(key)??'{}')
    for(const {part,count} of bill.rows)if(stash?.[part.id]===count)sorted.set(part.id,count)
  }catch{/* No saved sorting progress. */}
  const region=pref.get('country')??'en-us'
  const market=markets.some(m=>m[0]===region)?region:'en-us'
  openDialog(`Bag ${index+1} · ${bag.name}`,`<div id="packing">
    <div class="pack-caption"><strong id="sorted-count" aria-live="polite"></strong>
      <label class="check"><input type="checkbox" id="unsorted">Hide ready</label></div>
    <progress max="${bill.count}" value="0" aria-label="Pieces sorted"></progress>
    <div class="pick-list scroller">${bill.rows.map(({part:p,count})=>`
      <div class="pick-row">
        <button type="button" class="pick-card" data-sort="${p.id}" aria-pressed="${sorted.has(p.id)}">
          <span class="pick-top"><b>×${number(count)}</b><span>${icon('done',13)}</span></span>
          ${picture(p.id)}
          <strong>${escape(p.name)}</strong>
          <small title="LEGO · ${escape(storeShade(p.color))}">${escape(shade(p.color))}</small>
        </button>
        <a href="${pickABrick(market,p.id)}" target="_blank" rel="noopener">#${p.id} ${icon('open',11)}</a>
      </div>`).join('')}
      <div class="all-ready" hidden>${icon('done',24)}Ready to build</div>
    </div>
    <div class="actions"><span>Tap each group as you sort. This won’t change your order.</span>
      <button type="button" class="primary" data-action="close">Done</button>
    </div>
  </div>`,'packing')
  const rows=Array.from(document.querySelectorAll<HTMLElement>('#packing .pick-row'))
  const buttons=rows.map(row=>$('.pick-card',row))
  const filter=$<HTMLInputElement>('#unsorted')
  const meter=$<HTMLProgressElement>('#packing progress')
  const draw=()=>{
    meter.value=[...sorted.values()].reduce((a,b)=>a+b,0)
    $('#sorted-count').textContent=`${number(meter.value)} / ${number(bill.count)} pieces ready`
    for(const [j,l] of bill.rows.entries()){
      const ready=sorted.has(l.part.id)
      buttons[j].setAttribute('aria-pressed',String(ready))
      rows[j].hidden=ready&&filter.checked
    }
    $('.all-ready').hidden=!filter.checked||meter.value!==bill.count
  }
  for(const [j,l] of bill.rows.entries())buttons[j].onclick=()=>{
    if(sorted.has(l.part.id))sorted.delete(l.part.id)
    else sorted.set(l.part.id,l.count)
    pref.set(key,JSON.stringify(Object.fromEntries(sorted)))
    draw()
  }
  filter.onchange=draw
  draw()
}
