import { clamp } from '../math.ts'

let current:ViewTransition|undefined
// Move to another way of working on the same set. The header stays, the side
// panel grows into the next one and the set glides to its new place.
// Size is how large the set is drawn, before and after the change.
export function glide(change:()=>void,size:()=>number){
  if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){
    change()
    return
  }
  const root=document.documentElement,before=size()
  root.classList.add('gliding')
  const move=current=document.startViewTransition(()=>{
    change()
    root.style.setProperty('--zoom',String(clamp(size()/before,.3,3)))
  })
  // A hidden page skips the motion, never the change.
  move.ready.catch(()=>{})
  void move.finished.finally(()=>{
    if(current===move)root.classList.remove('gliding')
  })
}
