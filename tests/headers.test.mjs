import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { lasting,rules } from '../tools/headers.mjs'

const base=await readFile(new URL('../public/_headers',import.meta.url),'utf8')
// The cache rule of each address. A detached header drops the value of the broader rule.
const cache=text=>Object.fromEntries(text.split(/\n(?=\/)/).map(rule=>
  [rule.match(/^(?:#.*\n)*(\/\S*)/)?.[1],rule.match(/\n  Cache-Control: (.+)/)?.[1]]).filter(([,value])=>value))

test('only files that exist may stay in a browser, and a missing one is never kept',()=>{
  assert.deepEqual(cache(base),{'/assets/*':'no-store'})
  const text=rules(base,['assets/page-1.js','assets/index-2.css'])
  assert.deepEqual(cache(text),{'/assets/*':'no-store','/assets/index-2.css':lasting,'/assets/page-1.js':lasting})
  assert.ok(text.startsWith(base.trimEnd()))
  // Without this line Cloudflare joins both values.
  assert.equal(text.match(/\n  ! Cache-Control\n  Cache-Control: /g).length,2)
})
test('the build stops before Cloudflare’s limit of 100 header rules',()=>{
  const files=count=>Array.from({length:count},(_,i)=>'assets/file-'+i+'.js')
  assert.ok(rules(base,files(97)))
  assert.throws(()=>rules(base,files(98)),/101 rules/)
})
