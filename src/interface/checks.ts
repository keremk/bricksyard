import { boxOf,review } from '../build/board.ts'
import { assemblies,carried } from '../build/connectivity.ts'
import { structure,structureLabels } from '../build/structure.ts'
import { plan,type Step } from '../build/guide.ts'
import { item } from '../catalog/parts.ts'
import type { Project } from '../project/format.ts'
import { $,closeDialog,escape,number,openDialog,picture } from './controls.ts'
import { icon } from './icons.ts'

export function checks(model:Project,select:(ids:Set<number>)=>void){
  const {pieces}=model
  if(!pieces.length){
    openDialog('Build checks','<p>Place some bricks to check their connections and the size of your set.</p>')
    return
  }
  const b=boxOf(pieces)
  const audit=review(model)
  const clusters=audit.groups>1?assemblies(pieces):[]
  let order:Step[]=[],sequenceIssue=''
  try{order=plan(model).steps}catch(e){sequenceIssue=(e as Error).message}
  const {weak:slender,warnings}=structure(pieces,order)
  const joints=pieces.filter(p=>item(p.item).kind==='bridge')
  const byId=new Map(pieces.map(p=>[p.id,p]))
  const dimensions=[b.w*8,b.d*8,b.h*3.2]
  const size=(n:number)=>dimensions.map(v=>(v/n).toFixed(1)).join(' × ')
  const row=(id:number,label:string,span:string,action:string)=>
    `<button type="button" class="check-row" ${action}>
      ${picture(byId.get(id)!.item)}
      <span><strong>${escape(label)}</strong><small>${escape(span)}</small></span>${icon('target',17)}</button>`
  const support=slender.map(({above,count})=>{
    const p=byId.get(above)!
    return row(above,model.stages[p.stage]+' · '+number(count)+' pieces',item(p.item).name+` at (${p.x}, ${p.z})`,'data-carried="'+above+'"')
  }).join('')
  const advice=warnings.map(({kind,ids,x,z,y,message,step},i)=>{
    const stage=model.stages[byId.get(ids[0])!.stage]
    return row(ids[0],structureLabels[kind]+' · '+stage,
      (step?'Step '+step+' · ':'')+'('+[x,z,y].join(', ')+') · '+message,'data-advice="'+i+'"')
  }).join('')
  openDialog('Build checks',`
    <div class="summary-check"><div>${icon('brick',21)} <b>${number(audit.pieces)} ${audit.pieces===1?'piece':'pieces'}</b></div>
      <div>${icon('cube',21)} <b>${b.w} × ${b.d} studs</b></div>
    </div>
    <p>Approximate model dimensions, width × depth × height<br>${size(10)} cm &nbsp;·&nbsp; ${size(25.4)} in</p>
    <div class="review">
      <h3>${icon('done',18)} ${audit.groups===1?'One connected assembly':number(audit.groups)+' separate assemblies'}</h3>
      <p>${audit.issues.length?'Review '+audit.issues.length+' connection issues.':'No overlaps or unsupported parts detected on the stud grid.'}</p>
      ${sequenceIssue?'<p>'+escape(sequenceIssue)+'</p>':''}
    </div>
    ${clusters.length?`<details open><summary>Separate assemblies · ${number(clusters.length)}</summary>
      <p>Keep them separate or select an assembly to move or connect it.</p>
      <div class="check-rows">${clusters.map(({ids,count},n)=>{
        const id=ids.values().next().value!
        return row(id,`Assembly ${n+1} · ${number(count)} ${count===1?'piece':'pieces'}`,item(byId.get(id)!.item).name,'data-island="'+n+'"')
      }).join('')}</div></details>`:''}
    ${joints.length?`<details><summary>Moving assemblies · ${joints.length}</summary>
      <p>Space is reserved for the deck to lift. Test axle insertion and movement before enclosing the sides. Hold the deck when raised.</p>
      <div class="check-rows">${joints.map(p=>row(p.id,item(p.item).name,model.stages[p.stage],'data-carried="'+p.id+'"')).join('')}</div></details>`:''}
    <details ${slender.length&&!clusters.length?'open':''}>
      <summary>Single-stud connections · ${number(slender.length)}</summary>
      <p>These groups of eight or more pieces rely on one stud. Only the lowest joint in each chain is listed. Select a row to inspect the group.</p>
      <div class="check-rows">${support||'<p>No groups meet this threshold.</p>'}</div>
    </details>
    <details ${warnings.length&&!slender.length&&!clusters.length?'open':''}>
      <summary>Structural advisories · ${number(warnings.length)}</summary>
      <p>Select a row to highlight the pieces. Coordinates show x and z in studs, then height in plates. These suggestions do not block building.</p>
      <div class="check-rows">${advice||'<p>No structural advisories for this layout.</p>'}</div>
    </details>
    <p>These checks use the connection layout. They cannot establish grip, balance, load capacity, finger access or exact molded clearances. Test those with real pieces.</p>
    <div class="actions"><button type="button" class="outline" data-action="ldraw">${icon('export',15)} Export LDraw</button>
       <button type="button" class="primary" data-action="close">Done</button></div>`,'build-checks')
  $('#modal-content').querySelectorAll<HTMLButtonElement>('.check-row').forEach(button=>{
    button.onclick=()=>{
      const ids=button.dataset.advice!==undefined?new Set(warnings[Number(button.dataset.advice)].ids):
        button.dataset.island!==undefined?clusters[Number(button.dataset.island)].ids:
        carried(pieces,[Number(button.dataset.carried)])
      closeDialog()
      select(ids)
    }
  })
}
