// Extract the exact three complete courses of the tower from the sample.
// A spare 8 × 8 plate keeps all four quarters together on a small table.
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { item,sku } from '../src/catalog/parts.ts'
import { review } from '../src/build/board.ts'
import { organize } from '../src/build/bags.ts'
import { design,designFormat } from '../src/build/design.ts'
import { repeatedLayer } from '../src/build/guide.ts'
import { shopping,pickFiles,checklist } from '../src/build/shopping.ts'
import { wanted } from '../src/build/wanted.ts'
import { ldraw } from '../src/project/ldraw.ts'
import { designFragment } from '../src/project/proposal.ts'
import { parse } from '../src/project/transfer.ts'

export function towerStudy(sample){
  const guide=organize(sample)
  const first=guide.bags[5].start
  assert.equal(first,53)
  const {pieces}=guide.steps[first]
  const layer=repeatedLayer(pieces)
  assert.equal(layer.times,3)
  assert.equal(layer.count,4)
  const left=Math.min(...pieces.map(p=>p.x)),back=Math.min(...pieces.map(p=>p.z))
  const floor=Math.min(...pieces.map(p=>p.y))
  const base=sku('41539',72)
  const id=sku('2577',71)
  assert.equal(id,'6451128')
  const proposal={
    format:designFormat,name:'Round tower study',target:13,limit:false,
    stages:[
      {name:'Test plate',parts:[{item:base,x:0,z:0}]},
      {name:'Three round layers',parts:pieces.map(p=>({item:p.item,x:p.x-left,z:p.z-back,r:p.r}))}
    ]
  }
  const project=design(proposal)
  project.id='set-000000000000000000000002'
  assert.deepEqual(JSON.parse(JSON.stringify(parse(project,false))),project)
  assert.deepEqual(project.pieces.slice(1).map(p=>[p.item,p.x,p.z,p.y,p.r]),
    pieces.map(p=>[p.item,p.x-left,p.z-back,p.y-floor+1,p.r]))
  assert.equal(review(project).groups,1)
  const bill=shopping(project)
  assert.equal(bill.count,13)
  assert.equal(bill.rows.length,2)
  assert.equal(bill.rows[0].part.id,id)
  assert.equal(bill.rows[0].count,12)
  return {project,proposal,bill,id,base}
}

export async function tower(sample){
  const {project,proposal,bill,id,base}=towerStudy(sample)
  const us=n=>'$'+(n/100).toFixed(2)
  const link='http://127.0.0.1:5191/'+await designFragment(proposal)
  const description=`# Round tower study

Open [the two-step 3D guide](round-tower-interactive.html) in a browser with WebGL 2. First place the plate. In the second bag, choose **Play step** to watch the 12 curved bricks form a tower. This file works offline.

Choose **Buy bricks** in the guide to look up exact LEGO element IDs, download the Pick a Brick CSV or preview a change on the model. Check quantities and stock on LEGO.com. The online editor also checks regional LEGO listings, including the remaining IDs after a Brick Service quote. Checkout simulation creates no order.

[Preview the study in Brickyard](${link}) on the computer running the local app. Choose **Open as new set** or **Insert**. You can also use **Open project file** with [the editable model](round-tower.brickyard.json).

This reproduces the first three layers of **Lookout & bell tower**, the arrangement on page 56 of the earlier guide. The only change is the support underneath them. A single plate replaces the large castle foundation. The 12 quarters are already counted in the full castle list.

| Quantity | Element | Estimated US cost |
| --- | --- | --- |
| 12 | [4 × 4 quarter circle, Medium Stone Grey, design 2577, #${id}](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=${id}) | ${us(12*item(id).cents)} |
| 1 | [8 × 8 plate, Dark Stone Grey, design 41539, #${base}](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=${base}) | ${us(item(base).cents)} |
| **13** | **Total** | **${us(bill.total)}** |

Prices were observed on 27 December 2026. [LEGO US](https://www.lego.com/en-us/pick-and-build/pick-a-brick?category=1&colorFamily=194) listed a $7 service fee for orders below $14. Ordered alone, the $8.42 test would be $15.42 before shipping and tax if the fee applies. Check the current terms at checkout. An existing studded plate at least 8 × 8 also works for trying the shape. Change **Owned** in the app to deduct parts you have.

[Brick Owl](https://www.brickowl.com/catalog/lego-medium-stone-gray-brick-4-x-4-round-corner-2577) lists this color and shape in LEGO’s Medieval Horse Knight Castle, set 31168. Use design 2577 and the color when comparing sellers. Use the exact element number 6451128 on LEGO Pick a Brick.

1. Put the plate on the table.
2. Place four curved bricks with their square corners meeting in the center. All four arcs face outward. The completed circle spans eight studs.
3. Add two more identical layers, each with four pieces. Avoid lifting the build by just one quarter. The test plate connects the four stacks.

Check that each quarter seats fully and that the layers stay level. This is a digital test design. It does not establish how the full tower will behave under load.

[Pick a Brick or Brick Owl CSV](round-tower-pick-a-brick.csv) · [BrickLink XML](round-tower-bricklink.xml) · [Checklist](round-tower-checklist.csv) · [LDraw](round-tower.ldr) · [Design JSON](round-tower.design.json)
`
  const path='output/round-tower'
  await mkdir(path,{recursive:true})
  const files={
    'README.md':description,
    'round-tower.design.json':JSON.stringify(proposal,null,2)+'\n',
    'round-tower.brickyard.json':JSON.stringify(project)+'\n',
    'round-tower-pick-a-brick.csv':pickFiles(bill)[0],
    'round-tower-bricklink.xml':wanted(bill).xml,
    'round-tower-checklist.csv':checklist(bill),
    'round-tower.ldr':ldraw(project),
  }
  for(const [name,body] of Object.entries(files))await writeFile(path+'/'+name,body)
  console.log('Verified the 13-piece tower study against the castle and saved it in '+path+'.')
}
