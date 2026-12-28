import type { Board } from '../build/board.ts'
import type { Piece } from '../project/format.ts'
import type { Stage } from '../render/stage.ts'
import { landing } from '../render/landing.ts'
import { $,dialogOpen } from './controls.ts'
import { icon } from './icons.ts'

// The guide owns playback. A jump, an edit, or closing instructions cancels it
// without writing anything to the project or changing the built checkmarks.
export function playback(stage:Stage,board:Board,pieces:Piece[],selection:number){
  const host=$('#demonstrate')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const total=pieces.length
  const lift=2.8
  const period=total===1?1840:1110
  let run:ReturnType<typeof landing>|undefined
  let frame=0,tick=0,pos=0,active=false
  let last=-1
  function paint(){
    const n=Math.floor(pos)
    const f=Math.min(1,Math.max(0,((pos-n)-.34)/.44))
    const dy=lift*(1-f*f*(3-2*f))
    run?.pose(n,dy)
    if(n===last)return
    last=n
    const here=pieces[n]
    for(const card of document.querySelectorAll<HTMLElement>('.step-wrap'))
      card.classList.toggle('playing',card.dataset.item===here?.item)
    $('#placement-number').textContent=`${Math.min(n+1,total)} / ${total}`
    $<HTMLButtonElement>('#prior-part').disabled=n===0
    $<HTMLButtonElement>('#after-part').disabled=n>=total
  }
  function controls(){
    const btn=$('#play-toggle')
    const action=active?'Pause':pos===total?'Replay':'Play'
    btn.setAttribute('aria-label',action+' step')
    btn.innerHTML=icon(active?'pause':pos===total?'refresh':'run',17)
  }
  function advance(now:number){
    frame=0
    if(!active)return
    if(document.hidden||dialogOpen()){
      active=false
      controls()
      return
    }
    // Never skip an entire brick after a long render or a background tab.
    pos=Math.min(total,pos+Math.max(0,Math.min(96,now-tick))/period)
    tick=now
    paint()
    if(pos<total)frame=requestAnimationFrame(advance)
    else {active=false;controls()}
  }
  function start(){
    if(!run)return
    if(pos>=total)pos=0
    active=true
    tick=performance.now()
    controls()
    paint()
    frame=requestAnimationFrame(advance)
  }
  function pause(){
    cancelAnimationFrame(frame)
    frame=0
    active=false
    controls()
  }
  function jump(delta:number){
    pause()
    pos=Math.min(total,Math.max(0,Math.floor(pos)+delta))
    paint()
    controls()
  }
  function close(){
    cancelAnimationFrame(frame)
    frame=0
    active=false
    run?.dispose()
    run=undefined
    host.hidden=true
    for(const card of document.querySelectorAll('.step-wrap.playing'))card.classList.remove('playing')
  }
  function stop(){
    if(!run)return
    close()
    stage.select(selection)
    idle()
  }
  function open(){
    stage.select(0)
    run=landing(stage,board,pieces)
    last=-1
    pos=0
    host.innerHTML=`<button type="button" class="icon" id="play-toggle"></button>
      <button type="button" class="icon" id="prior-part" aria-label="Previous placement">${icon('left',16)}</button>
      <span id="placement-number"></span>
      <button type="button" class="icon" id="after-part" aria-label="Next placement">${icon('right',16)}</button>
      <div class="rule"></div><button type="button" class="icon muted" id="stop-step" aria-label="Show completed step">${icon('close',17)}</button>`
    $('#play-toggle').onclick=()=>active?pause():start()
    $('#prior-part').onclick=()=>jump(-1)
    $('#after-part').onclick=()=>jump(1)
    $('#stop-step').onclick=stop
    if(reduced)jump(0)
    else start()
  }
  function idle(){
    host.hidden=false
    const label=selection?'Edit part':'Edit step'
    host.innerHTML=`<button type="button" id="play-step" class="soft">${icon('run',17)}${reduced?'Show placements':'Play step'}</button>
      <div class="rule"></div><button type="button" class="soft edit-section" data-action="edit-section" aria-label="${label}" data-tip="Select in the builder">${icon('edit',16)}<span>${label}</span></button>`
    $('#play-step').onclick=open
  }
  idle()
  return {close,stop,get running(){return !!run}}
}
