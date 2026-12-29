// Bundle the verified output of the public MCP workflow. The sample viewer
// never evaluates assembly source and never stores a private project link.
import assert from 'node:assert/strict'
import { readFile,writeFile,readdir,mkdir } from 'node:fs/promises'
import { parse } from '../src/project/parse.ts'
import { workshop } from '../src/build/kit.ts'
import { inventory,report } from '../src/live/check.ts'
import { shopping,pickFiles,checklist } from '../src/build/shopping.ts'
import { wanted } from '../src/build/wanted.ts'
import { placementList } from '../src/build/locations.ts'
import { ldraw } from '../src/project/ldraw.ts'
import { evidence } from './offers.mjs'
import { checked } from '../src/catalog/stock.ts'

const dir='.local/porto-lume',destination='output/porto-lume'
const json=async path=>JSON.parse(await readFile(path,'utf8'))
const {title,target,policy}=await json('examples/porto-lume/layout.json')
const model=parse(await json(dir+'/mcp.json'))
const trusted=workshop(title,target)
for(const name of (await readdir('examples/porto-lume')).filter(n=>n.endsWith('.js')).sort()){
  const source=await import('../examples/porto-lume/'+name)
  source.default(trusted.api)
}
assert.deepEqual(model,{...parse(trusted.finish()),id:model.id})
assert.deepEqual(inventory(model),await json(dir+'/mcp-bom.json'))
const audit=report(model,policy)
assert.deepEqual(audit,await json(dir+'/mcp-check.json'))
assert.ok(audit.ok&&audit.count===2500)
const {name,stages,shots,pieces}=model
const rows=pieces.map(p=>[p.item,p.x,p.z,p.y,p.r,p.stage,...(p.lit===undefined?[]:[Number(p.lit)])])
await writeFile('src/sets/porto-data.json',JSON.stringify({name,stages,shots,target,rows})+'\n')
const bill=shopping(model),files=pickFiles(bill),market=wanted(bill)
assert.equal(bill.count,2500)
assert.equal(files.reduce((sum,csv)=>sum+csv.trim().split('\n').slice(1).reduce((n,line)=>n+Number(line.split(',')[1]),0),0),2500)
model.id='set-000000000000000000000002'
await mkdir(destination,{recursive:true})
for (const [file,value] of Object.entries({
  'porto-lume.brickyard.json':JSON.stringify(model)+'\n',
  ...Object.fromEntries(files.map((file,i)=>['porto-lume-pick-a-brick-'+(i+1)+'.csv',file])),
  'porto-lume-checklist.csv':checklist(bill),'porto-lume-bricklink.xml':market.xml,
  'porto-lume-placements.csv':placementList(model),'porto-lume.ldr':ldraw(model),'porto-lume-sourcing.csv':evidence(bill),
  'README.md':`# Porto Lume

Open [the set](https://bricksyard.app/?sample=porto-lume) or open the interactive HTML file in a WebGL 2 browser. Use Instructions to build a section. Choose Edit for individual pieces. The project JSON opens as a new editable copy in My sets.

Choose **Buy bricks** in the guide to look up exact LEGO element IDs, download the Pick a Brick CSV or preview a change on the model. Check quantities and stock on LEGO.com. The online editor also checks regional LEGO listings, including the remaining IDs after a Brick Service quote. Checkout simulation creates no order.

The model has ${audit.count.toLocaleString('en-US')} real components in ${audit.positions.toLocaleString('en-US')} editable placements. The ten minifigures, window panes and other kits are already counted. The footprint is ${audit.width} × ${audit.depth} studs. The digital checks found one connected structure, no flagged single-stud branches of eight or more pieces, and a valid insertion order. Stability under load, access by hand and real-world fit need physical testing.

The ${files.length} Pick a Brick CSV files together contain ${bill.rows.length} distinct element IDs. Use all the files for the full set. The checklist and sourcing file use the US catalog snapshot of ${checked}, with an estimated total of $${(bill.total/100).toFixed(2)} before tax, shipping and fees. Stock and prices can change. Check seller quantities, mold variants and prints before ordering. The BrickLink XML has ${market.distinct} lines, with ${market.review.length} items marked for review in the sourcing file. The LDraw model is for geometry review. Character decorations in 3D are illustrative.
`
}))await writeFile(destination+'/'+file,value)
console.log('Verified the live MCP download, inventory, construction modules and report. Wrote the sample and exports.')
