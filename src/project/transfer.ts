import type { Project } from './format.ts'
export { parse } from './parse.ts'
export function download(data:string|Blob,filename:string,type='text/plain'){
  const file=typeof data==='string'?new Blob([data],{type}):data
  const link=document.createElement('a')
  link.download=filename
  link.href=URL.createObjectURL(file)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
export function filename(p:Project) {
  return p.name.replace(/[^\p{L}\p{N}]+/gu,'-').toLowerCase().replace(/^-|-$/g,'')||'my-set'
}
export function exportProject(p:Project) {
  download(JSON.stringify(p),filename(p)+'.brickyard.json','application/json')
}
