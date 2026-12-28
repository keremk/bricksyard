import { pref } from '../project/store.ts'
import { $ } from './controls.ts'
import { icon } from './icons.ts'

// One light or dark choice for the website, the editor and the live preview.
// It colors the whole page and lights the model to match. The button sits at
// the end of every header. public/theme.js applies it before the first paint.
export type Theme='light'|'dark'
const system=matchMedia('(prefers-color-scheme: dark)')
// A shared link can ask for a theme without changing the visitor's own choice.
let visit=((asked:string|null):Theme|undefined=>
  asked==='dusk'||asked==='dark'?'dark':asked?'light':undefined)(new URLSearchParams(location.search).get('light'))
export function theme():Theme{
  if(visit)return visit
  const saved=pref.get('theme')
  return saved==='dark'||saved==='light'?saved:system.matches?'dark':'light'
}
export const themeButton=`<button type="button" id="theme" class="icon"></button>`
export function themes(paint:(theme:Theme)=>void){
  const button=$('#theme')
  const apply=()=>{
    const now=theme()
    document.documentElement.dataset.theme=now
    $<HTMLMetaElement>('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--panel').trim()
    button.innerHTML=icon(now==='dark'?'sun':'moon',19)
    button.dataset.tip=now==='dark'?'Light theme (L)':'Dark theme (L)'
    button.setAttribute('aria-label',now==='dark'?'Switch to light theme':'Switch to dark theme')
    paint(now)
  }
  const toggle=()=>{
    const next=theme()==='dark'?'light':'dark'
    pref.set('theme',next)
    // Keep the choice in this tab even when the browser blocks storage.
    visit=pref.get('theme')===next?undefined:next
    apply()
  }
  button.onclick=toggle
  system.addEventListener('change',apply)
  window.addEventListener('storage',e=>{if(e.key==='brickyard.theme')apply()})
  apply()
  return toggle
}
