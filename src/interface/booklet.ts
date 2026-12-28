import type { Project } from '../project/format.ts'
import type { Molds } from '../render/molds.ts'
import { download,filename } from '../project/transfer.ts'
import { plan } from '../build/guide.ts'
import { booklet } from '../booklet/booklet.ts'
import { $,closeDialog,dialogOpen,escape,number,openDialog } from './controls.ts'

export function printGuide(model:Project,molds:Molds,notify:(message:string)=>void,at=0) {
  const {steps}=plan(model)
  if(!steps.length){notify('Place a brick to start a guide.');return}
  const sections=new Map<number,{start:number;end:number;name:string}>()
  for(const [i,s] of steps.entries()){
    if(!sections.has(s.section))sections.set(s.section,{start:i+1,end:i+1,name:s.name})
    else sections.get(s.section)!.end=i+1
  }
  openDialog('Printable guide',`<form id="book-form">
    <p>Save an illustrated HTML file that opens offline. Print it or use your browser’s Save as PDF option. Each step has its own page, with diagrams for assemblies at the back.</p>
    <div id="book-settings">
    <label class="field">Steps<select id="chapter">
      <option value="1-${steps.length}">Full build · ${number(steps.length)} steps</option>
      ${at?`<option value="${at}-${at}">Current step · ${at}</option>`:''}
      ${Array.from(sections.values(),s=>`<option value="${s.start}-${s.end}">${s.start}–${s.end} · ${escape(s.name)}</option>`).join('')}
      <option value="range">Custom range</option>
    </select></label>
    <div class="directions">
      <label class="field">From<input type="number" min="1" max="${steps.length}" required id="first-step" value="1"></label>
      <label class="field">Through<input type="number" min="1" max="${steps.length}" required id="last-step" value="${steps.length}"></label>
    </div>
    <p>Large sets may take a little while. Choose one stage at a time for smaller files.</p></div>
    <div id="render-guide" hidden><p role="status">Preparing the part drawings…</p><progress value="0" max="1"></progress></div>
    <div class="error" role="alert"></div>
    <div class="actions">
      <button class="soft" type="button" data-action="close">Cancel</button>
      <button class="primary" type="submit">Download guide</button>
    </div>
  </form>`)
  const form=$<HTMLFormElement>('#book-form')
  const pick=$<HTMLSelectElement>('#chapter')
  const first=$<HTMLInputElement>('#first-step')
  const last=$<HTMLInputElement>('#last-step')
  const error=$('.error',form)
  const settings=$('#book-settings')
  const drawing=$('#render-guide')
  const progress=$<HTMLProgressElement>('progress',form)
  const label=$('p',drawing)
  const button=$<HTMLButtonElement>('[type=submit]',form)
  const choose=()=>{
    if(pick.value==='range')return
    const [a,b]=pick.value.split('-')
    first.value=a
    last.value=b
  }
  if(at){pick.selectedIndex=1;choose()}
  pick.onchange=choose
  first.oninput=last.oninput=()=>{pick.value='range'}
  form.onsubmit=async e=>{
    e.preventDefault()
    if(button.disabled)return
    const start=first.valueAsNumber,end=last.valueAsNumber
    if(start>end){error.textContent='Start with the earlier step.';return}
    error.textContent=''
    settings.hidden=true
    button.disabled=button.hidden=true
    drawing.hidden=false
    const active=()=>dialogOpen()&&form.isConnected
    try{
      const data=await booklet(model,molds,start,end,(n,total)=>{
        progress.max=total
        progress.value=n
        if(n)label.textContent=`Drawing your guide · ${Math.round(n/total*100)}%`
        return active()
      })
      if(!active())return
      download(data,filename(model)+'-guide-'+start+'-'+end+'.html','text/html;charset=utf-8')
      closeDialog()
      notify('Guide saved. Open it in your browser to print.')
    }catch(e){
      if(!active())return
      drawing.hidden=true
      button.disabled=button.hidden=false
      settings.hidden=false
      error.textContent=e instanceof Error?e.message:'Could not prepare that guide. Try a shorter range.'
    }
  }
}
