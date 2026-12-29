import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir,readFile } from 'node:fs/promises'

// Catch controls that look fine in one browser but miss the shared menu,
// focus, keyboard or theme behavior elsewhere.
test('editor screens use the shared pickers, checkboxes, search fields and sliders',async()=>{
  const root=new URL('../src/',import.meta.url)
  const files=await readdir(root,{recursive:true})
  const bypass=/<select\b|<input\b[^>]*\btype\s*=\s*["'](?:checkbox|range|search)["']|<ui-(?:select|checkbox|slider)\b/i
  for(const file of files){
    if(!file.endsWith('.ts')||file==='interface/controls.ts')continue
    const code=await readFile(new URL(file,root),'utf8')
    assert.doesNotMatch(code,bypass,file+' should use the helpers in src/interface/controls.ts')
  }
})
