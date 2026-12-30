import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile,readdir } from 'node:fs/promises'

const read=file=>readFile(new URL('../'+file,import.meta.url),'utf8')
const exact=/^\d+\.\d+\.\d+(-[\w.]+)?$/
const lines=text=>text.split('\n').filter(l=>l.trim()&&!l.trim().startsWith('#'))
// The entries of one block, without its indentation.
const block=(text,name)=>{
  const all=lines(text),at=all.indexOf(name+':')
  if(at<0)return []
  const end=all.findIndex((l,i)=>i>at&&!/^[ -]/.test(l))
  return all.slice(at+1,end<0?undefined:end).map(l=>l.trim())
}

test('dependency rules stay strict',async()=>{
  const rules=await read('pnpm-workspace.yaml'),set=lines(rules)
  for(const rule of ['minimumReleaseAge: 10080','minimumReleaseAgeStrict: true','minimumReleaseAgeIgnoreMissingTime: false',
    'trustLockfile: false','blockExoticSubdeps: true'])assert.ok(set.includes(rule),rule)
  assert.doesNotMatch(set.join('\n'),/dangerouslyAllowAllBuilds|strictDepBuilds: false/)
  // An exception covers one reviewed version, never a whole package.
  for(const entry of block(rules,'minimumReleaseAgeExclude'))
    assert.match(entry,/^- '?(@[\w.-]+\/)?[\w.-]+@\d+\.\d+\.\d+(-[\w.]+)?'?$/,entry)
  // Add a package here only after reading its install script.
  assert.deepEqual(block(rules,'allowBuilds').filter(l=>!l.endsWith(': false')),[])
})

test('pnpm and every direct dependency are pinned',async()=>{
  const {packageManager,dependencies,devDependencies}=JSON.parse(await read('package.json'))
  const [,major,minor]=packageManager.match(/^pnpm@(\d+)\.(\d+)\.\d+\+sha512\.[\da-f]{128}$/)??assert.fail(packageManager)
  // Version 10.14 ignores the rules. 11.11 fixes packages writing outside their folder.
  assert.ok(+major===11&&+minor>=11||+major===12&&+minor>=10,'pnpm '+major+'.'+minor)
  for(const [name,version] of Object.entries({...dependencies,...devDependencies}))assert.match(version,exact,name)
})

test('the lockfile takes every package from the registry with a checksum',async()=>{
  const text=await read('pnpm-lock.yaml')
  const sources=[...text.matchAll(/^ +resolution: (.*)$/gm)].map(m=>m[1])
  assert.ok(sources.length>100)
  for(const source of sources)assert.match(source,/^\{integrity: sha512-[\w+/=]+\}$/)
})

test('the browser never lets zod test for eval',async()=>{
  const files=(await readdir(new URL('../src',import.meta.url),{recursive:true})).filter(f=>f.endsWith('.ts'))
  for(const file of files)if(file!=='build/zod.ts')assert.doesNotMatch(await read('src/'+file),/from ['"]zod/,file)
  await import('../src/build/design.ts')
  assert.equal(globalThis.__zod_globalConfig.jitless,true)
})
