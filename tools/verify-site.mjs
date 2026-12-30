// Read-only check of the public, versioned files and their routing. Compare
// bytes with a fresh local pnpm build, including lazy chunks and the portable file.
import { readFile,readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { lasting } from './headers.mjs'
const home='https://bricksyard.app'
const redirects=['http://bricksyard.app','http://www.bricksyard.app','https://www.bricksyard.app']
const suffix='/?sample=porto-lume&light=dusk'
const request=(url,options={})=>fetch(url,{signal:AbortSignal.timeout(35000),...options})

for(const origin of redirects){
  const res=await request(origin+suffix,{redirect:'manual'})
  assert.equal(res.status,301,origin)
  assert.equal(res.headers.get('location'),home+suffix)
  await res.body?.cancel()
}
console.log('  ✓ HTTP and www preserve the sample and lighting on HTTPS')
const address=await request(home+'/mcp')
assert.ok(address.ok&&(await address.text()).includes('Bricks Yard'))
const preview=await request(home+'/connect/fork',{method:'POST',body:'{}',headers:{'content-type':'application/json'}})
assert.equal(preview.status,403)
const missing=await request(home+'/not-a-bricks-yard-file')
assert.equal(missing.status,404)
// A browser must ask again for a file that was missing while a release spread.
const absent=await request(home+'/assets/not-a-bricks-yard-file.js')
assert.deepEqual([absent.status,absent.headers.get('cache-control')],[404,'no-store'])
console.log('  ✓ MCP address, same-origin check for private copies and missing-file response')
const files=(await readdir('dist',{recursive:true,withFileTypes:true}))
  .filter(e=>e.isFile()&&!e.name.startsWith('_headers')&&e.name!=='.assetsignore'&&!e.parentPath.includes('.vite'))
  .map(e=>(e.parentPath+'/'+e.name).slice('dist/'.length))
const issues=[]
let count=0,total=0
async function asset(name){
  const route=home+'/'+(name==='index.html'?'':name)
  const [res,bytes]=await Promise.all([request(route),readFile('dist/'+name)])
  assert.equal(res.status,200,name+' HTTP status')
  const h=key=>res.headers.get(key)??''
  if(name.endsWith('.js'))assert.match(h('content-type'),/javascript/)
  if(name.endsWith('.css'))assert.match(h('content-type'),/text\/css/)
  if(name.startsWith('assets/'))assert.equal(h('cache-control'),lasting)
  if(name==='box.html'){
    assert.match(h('content-security-policy'),/sandbox allow-scripts/)
    assert.match(h('content-security-policy'),/default-src 'none'/)
    assert.ok(!h('content-security-policy').includes("default-src 'self'"))
  }
  if(name==='index.html'){
    assert.equal(h('referrer-policy'),'no-referrer')
    assert.match(h('content-security-policy'),/wss:\/\/bricksyard.app/)
  }
  const actual=Buffer.from(await res.arrayBuffer())
  assert.ok(actual.equals(bytes),name+' is different from the local release')
  count++
  total+=bytes.length
}
async function check(){
  while(files.length){
    const name=files.pop()
    try{await asset(name)}
    catch(e){issues.push(e.message)}
  }
}
await Promise.all([check(),check(),check(),check()])
if(issues.length){console.error(issues);process.exitCode=1}
else console.log('  ✓ '+count+' files ('+total.toLocaleString('en-US')+' bytes) matched, including the sandbox and offline template')
