// Pack a project file downloaded from Bricks Yard as one of the shipped sets.
// node tools/pack-set.mjs <project.brickyard.json> <id>
import assert from 'node:assert/strict'
import { readFile,writeFile } from 'node:fs/promises'
import { parse } from '../src/project/parse.ts'
import { unpack } from '../src/sets/packed.ts'
import { report } from '../src/live/check.ts'

const [source,id]=process.argv.slice(2)
assert.ok(source&&/^[a-z][a-z-]*$/.test(id??''),'Usage: node tools/pack-set.mjs <project.brickyard.json> <id>')
const model=parse(JSON.parse(await readFile(source,'utf8')))
const {name,stages,shots=[],target,pieces}=model
const rows=pieces.map(({item,x,z,y,r,stage,lit})=>[item,x,z,y,r,stage,...(lit===undefined?[]:[+lit])])
const packed={name,stages,shots,target,rows}
const copy=unpack(packed)
// Renumbering from 1 must leave every placement as it was.
assert.deepEqual(copy.pieces,pieces.map((q,i)=>({...q,id:i+1})))
const {ok,notes,count,positions,groups,weak,steps,lots,width,depth,height}=report(parse(copy),'about')
assert.ok(ok,notes.join('\n'))
await writeFile('src/sets/'+id+'-data.json',JSON.stringify(packed)+'\n')
console.log({name,count,positions,groups,weak,steps,lots,width,depth,height})
