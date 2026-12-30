import { box } from './box.mjs'
// Follow Trainset's build twice approach. Keep the normal cacheable chunks
// and produce an independent file:// copy that never needs a local server.
import { build } from 'vite'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { dirname,resolve } from 'node:path'
import assert from 'node:assert/strict'
import { sheets,pageSize } from '../src/catalog/pictures.ts'
import { portablePage,attachModel } from '../src/project/portable.ts'
import { alderwick } from '../src/sets/alderwick.ts'
import { porto } from '../src/sets/porto.ts'
import { towerStudy } from './tower.mjs'

// The portable file and the guides made from it send and ask nothing for analytics.
const quiet={
  name:'offline-analytics',enforce:'pre',
  resolveId:(source,importer)=>importer&&resolve(dirname(importer),source)===resolve('src/analytics/analytics.ts')?
    resolve('src/analytics/analytics-offline.ts'):null
}
const { output }=await build({
  configFile:false,plugins:[box({embed:true}),quiet],publicDir:false,logLevel:'error',base:'./',
  build:{write:false,assetsInlineLimit:Number.MAX_SAFE_INTEGER,modulePreload:false,cssCodeSplit:false,
    rollupOptions:{input:'src/main.ts',output:{inlineDynamicImports:true}}}
})
const chunks=output.filter(x=>x.type==='chunk')
const css=output.filter(x=>x.fileName.endsWith('.css'))
assert.equal(chunks.length,1)
assert.equal(chunks[0].imports.length,0)
assert.equal(css.length,1)
assert.ok(!chunks[0].code.includes('i.posthog.com'),'The portable file must not contain the analytics.')
assert.equal(output.length,2,'A new resource needs to be embedded in the portable file.')
const types={webp:'image/webp',svg:'image/svg+xml',bin:'application/octet-stream',txt:'text/plain;charset=utf-8'}
const names=['mark.svg','molds.bin','inspect.bin','ldraw-credits.txt','third-party.txt',
  ...Array.from({length:Math.ceil(sheets.length/pageSize)},(_,i)=>'parts-'+i+'.webp')]
const assets={}
for(const name of names)assets[name]=[types[name.split('.').at(-1)],(await readFile('public/'+name)).toString('base64')]
const mount=`
  globalThis.brickyardAssets={}
  for(const [name,[type,source]] of Object.entries(${JSON.stringify(assets)})){
    const bytes=atob(source)
    const data=new Uint8Array(bytes.length)
    for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i)
    globalThis.brickyardAssets[name]=URL.createObjectURL(new Blob([data],{type}))
  }
`
const js=chunks[0].code.replace(/<\/script/gi,'<\\/script')
const html=portablePage(mount+'\n'+js,css[0].source,'data:image/svg+xml;base64,'+assets['mark.svg'][1])
assert.ok(html.includes(js)&&html.includes(css[0].source)&&!html.includes('src="/src/main.ts"'))
assert.ok(!css[0].source.includes('url(/assets/'))
await mkdir('dist',{recursive:true})
await writeFile('dist/brickyard.html',html)
await mkdir('.local',{recursive:true})
await writeFile('.local/brickyard.dat',html)
await mkdir('output/alderwick',{recursive:true})
const sample=alderwick()
await writeFile('output/alderwick/alderwick-interactive.html',attachModel(html,sample))
await mkdir('output/porto-lume',{recursive:true})
await writeFile('output/porto-lume/porto-lume-interactive.html',attachModel(html,porto()))
await mkdir('output/round-tower',{recursive:true})
await writeFile('output/round-tower/round-tower-interactive.html',attachModel(html,towerStudy(sample).project))
console.log('Portable file written to dist/brickyard.html ('+(Buffer.byteLength(html)/1e6).toFixed(2)+' MB).')
