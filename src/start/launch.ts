// An AI app opens beside this window, and this window goes on to show the set.
import type { App } from '../project/connected.ts'
import type { Shot } from '../project/format.ts'
import { clamp } from '../math.ts'

// Kept in this tab only. The request has a one-time code, so it goes as soon as
// the agent has used it.
export interface Launch {
  draft:string
  app:App
  request?:string
  photo?:boolean
  // False when the browser blocked the window, or when a desktop app is next
  opened:boolean
  // The set on the table, how it was being looked at and where to go back to
  source?:string
  shot?:Shot
  back?:string
  // How much of this window the new one covers, from the right
  covered:number
}
const key='brickyard.launch'
export function keepLaunch(launch:Launch){
  try{sessionStorage.setItem(key,JSON.stringify(launch))}catch{/* The live page works without it. */}
}
export function launchOf(draft:string):Launch|undefined{
  try{
    const launch=JSON.parse(sessionStorage.getItem(key)??'null') as Launch|null
    return launch?.draft===draft?launch:undefined
  }catch{return}
}

interface Area {left:number;top:number;width:number;height:number}
// Use the free space next to this window. Otherwise cover its right edge, so that
// the set on its left stays in sight.
export function place(screen:Area,own:Area):Area&{covered:number}{
  const width=Math.round(clamp(screen.width*.36,430,620))
  const right=own.left+own.width,end=screen.left+screen.width
  const left=end-right>=width?right:own.left-screen.left>=width?own.left-width:end-width
  const top=Math.max(screen.top,own.top)
  return {left,top,width,height:Math.min(own.height,screen.top+screen.height-top),
    covered:left>=own.left?Math.max(0,right-left):0}
}
export function openBeside(name:string){
  const area=screen as Screen&{availLeft?:number;availTop?:number}
  const {left,top,width,height,covered}=place(
    {left:area.availLeft??0,top:area.availTop??0,width:area.availWidth,height:area.availHeight},
    {left:screenX,top:screenY,width:outerWidth,height:outerHeight})
  // A phone has no windows next to each other, so it gets a tab. The height is
  // that of the page, without the title bar.
  const beside=matchMedia('(hover: hover)').matches
  // Open it during the click. A browser blocks a window that waits for an answer first.
  const opened=window.open('','_blank',beside?`popup,left=${left},top=${top},width=${width},height=${height-60}`:'')
  if(!opened)return
  try{
    const {document}=opened,{backgroundColor,color}=getComputedStyle(window.document.documentElement)
    document.title=name
    document.body.textContent='Opening '+name+'…'
    Object.assign(document.body.style,{margin:'0',height:'100vh',display:'grid',placeItems:'center',font:'500 15px system-ui,sans-serif',backgroundColor,color})
  }catch{/* It only stays empty for a moment. */}
  opened.opener=null
  return {
    covered:beside?covered:0,
    go(url:string){opened.location.replace(url)},
    close(){opened.close()}
  }
}
