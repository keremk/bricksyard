import type { Project } from './format.ts'
import { parse } from './transfer.ts'

// The standalone copy contains only the release build and the active set.
// Reconstitute it from the two fixed language blocks when already offline.
// Never serialize the running DOM, which can include unrelated local projects,
// stock counts, notes, extension markup, temporary UI and user-input fields.
const marker='<script id="embedded-set" type="application/json">null</script>'
export function portablePage(js:string,css:string,icon:string) {
  if(!/^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/.test(icon))throw Error('Missing app icon.')
  const code=js.replace(/<\/script/gi,'<\\/script')
  const styles=css.replace(/<\/style/gi,'<\\/style')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ffffff"><title>Bricks Yard</title>
<link rel="icon" type="image/svg+xml" href="${icon}">
<style id="workshop-styles">${styles}</style></head>
<body style="margin:0"><main id="app"></main>
${marker}
<script type="module" id="workshop-code">${code}</script>
</body></html>`
}
export function attachModel(template:string,model:Project){
  if(!template.startsWith('<!doctype html>')||!template.includes(marker)||!template.includes('id="workshop-code"'))
    throw Error('The offline edition is unavailable. Download the project instead.')
  const clean=parse(model)
  // Script raw text must never contain a closing HTML tag or comment.
  const text=JSON.stringify(clean).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
  return template.replace(marker,()=>marker.replace('>null<',()=>'>'+text+'<'))
}
export function embeddedProject(){
  const raw=document.getElementById('embedded-set')?.textContent
  if(!raw||raw==='null')return
  return parse(JSON.parse(raw),false)
}
export async function makePortable(model:Project){
  const js=document.getElementById('workshop-code')?.textContent
  const css=document.getElementById('workshop-styles')?.textContent
  const icon=document.querySelector<HTMLLinkElement>('link[rel=icon]')?.href
  if(js&&css&&icon)return attachModel(portablePage(js,css,icon),model)
  // Vite normally transforms .html on the dev server. Use the plain byte
  // copy produced alongside the normal release for local previews.
  const response=await fetch(import.meta.env.DEV?'./.local/brickyard.dat':'./brickyard.html',{credentials:'same-origin'})
  if(!response.ok)throw Error('Build the offline edition first with pnpm build.')
  return attachModel(await response.text(),model)
}
