import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { design,designKit,designFormat,facts,searchParts,beacon,personOptions } from '../src/build/design.ts'
import { sku } from '../src/catalog/parts.ts'
import { designFragment,readFragment } from '../src/project/proposal.ts'
import { shopping } from '../src/build/shopping.ts'
import { parse } from '../src/project/transfer.ts'

const part={item:'300121',x:0,z:0}
const plan=(...parts)=>({format:designFormat,name:'Sunset harbor',target:100,stages:[{name:'Dock',parts}]})
test('harbor beacon is a connected, editable, locally priced design',()=>{
  const model=design(beacon())
  const info=facts(model)
  assert.equal(info.pieces,24)
  assert.equal(info.groups,1)
  assert.equal(info.steps,3)
  assert.equal(info.elementIds,11)
  assert.equal(info.estimatedUSCents,400)
  assert.equal(info.singleStudBranches,0)
  assert.deepEqual(parse(model).pieces,model.pieces)
  assert.notEqual(design(beacon()).id,model.id)
  const kit=designKit('  A greenhouse  ',311)
  assert.equal(kit.request,'A greenhouse')
  assert.equal(kit.target,311)
  assert.ok(!('project' in kit))
  assert.equal(kit.catalog.length,884)
  assert.deepEqual(searchParts('#6451128'),searchParts('2577 medium stone grey'))
  assert.equal(searchParts('#6451128')[0].cents,61)
})
test('validate the full external format, reject invented elements, instructions and pricing',()=>{
  assert.throws(()=>design({...plan(part),price:0}),/Unrecognized/)
  assert.throws(()=>design(plan({...part,cents:1})),/Unrecognized/)
  assert.throws(()=>design(plan({...part,item:'unknown'})),/Stage 1 .*instruction 1.*[Uu]nknown/)
  assert.throws(()=>design(plan({...part,item:'person:1:2:3:4'})),/Invalid character/)
  assert.throws(()=>design(plan({...part,lit:true})),/lighting/)
  assert.throws(()=>design(plan({...part,r:4})),/stages.0.parts.0.r/)
  assert.throws(()=>design(plan({...part,x:254})),/Outside the build table/)
  assert.throws(()=>design(plan({...part,y:15})),/Needs support/)
  assert.throws(()=>design(plan(part,{...part,y:0})),/instruction 2.*Overlaps/)
  assert.throws(()=>design(plan({item:'drawbridge',x:0,z:0},{...part,x:2,z:5,y:11})),/Overlaps/)
  assert.throws(()=>design(plan({...part,repeat:{high:500,across:500,deep:500}})),/10,000/)
  assert.throws(()=>design({...beacon(),target:23}),/Piece limit/)
  assert.equal(facts(design({...beacon(),target:20,limit:false})).overTarget,4)
  assert.equal(facts(design(plan({...part,repeat:{across:1}}))).pieces,1)
})
test('an assistant cannot slip a later stage under an installed overhang',()=>{
  const p=plan({...part,item:sku('3005',4)},part)
  p.stages.push({name:'Hidden tile',parts:[{item:sku('3070b',15),x:3,z:0,y:0}]})
  assert.throws(()=>design(p),/overhang/)
})
test('real half ends and individual figure components count towards the target',()=>{
  const wall={...part,repeat:{across:4,high:4,stagger:true}}
  const person={item:'person:'+personOptions.map(s=>s.options[0].id).join(':'),x:5,z:0}
  const p=design(plan(wall,person))
  assert.equal(shopping(p).count,22)
  assert.equal(p.pieces.at(-1).y,12)
  assert.equal(facts(p).groups,1)
  assert.equal(shopping(p).rows.find(l=>l.part.id==='300121').count,14)
  assert.throws(()=>design({...plan(wall,person),target:21,limit:true}),/Piece limit/)
})
test('only proposals travel in a shareable local preview fragment',async()=>{
  const doc={...beacon(),name:'海の灯台 🧱'}
  const hash=await designFragment(doc)
  assert.match(hash,/^#design=[a-zA-Z0-9_-]+$/)
  assert.deepEqual(await readFragment(hash),doc)
  await assert.rejects(readFragment('#design=broken string'))
  await assert.rejects(readFragment('#design=broken'))
  await assert.rejects(readFragment('#preview=hello'))
})
test('local MCP tools return only catalog matches and a validated proposal link',async()=>{
  const client=new Client({name:'brickyard-integration',version:'0.1.0'})
  const transport=new StdioClientTransport({command:process.execPath,args:['connector/index.mjs']})
  try{
    await client.connect(transport)
    const {tools}=await client.listTools()
    assert.deepEqual(tools.map(t=>t.name).sort(),['design_guide','propose_set','search_bricks'])
    const call=(name,data)=>client.callTool({name,arguments:data})
    const read=result=>JSON.parse(result.content[0].text)
    const example=read(await call('design_guide',{figures:true}))
    assert.equal(example.figureSlots.length,4)
    assert.deepEqual(example.example,beacon())
    const matches=read(await call('search_bricks',{query:'6451128'}))
    assert.equal(matches.total,1)
    assert.equal(matches.choices[0].legoColor,'Medium Stone Grey')
    const proposal=read(await call('propose_set',{design:beacon(),includeParts:true}))
    const url=new URL(proposal.localPreview)
    assert.equal(url.origin,'http://127.0.0.1:5191')
    assert.equal(url.search,'')
    assert.deepEqual(await readFragment(url.hash),beacon())
    assert.equal(proposal.elementIdAndQuantity.reduce((n,[,qty])=>n+qty,0),24)
    const rejected=await call('propose_set',{design:plan({...part,item:'not-a-part'})})
    assert.equal(rejected.isError,true)
    assert.match(read(rejected).issue,/catalog item/)
  } finally {await client.close()}
})
