import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {alderwick} from '../src/sets/alderwick.ts'
import {parse} from '../src/project/transfer.ts'
import {review} from '../src/build/board.ts'
import {branches} from '../src/build/connectivity.ts'
import {plan} from '../src/build/guide.ts'
import {grid,placementList} from '../src/build/locations.ts'
import {shopping,pickFiles,checklist} from '../src/build/shopping.ts'
import {wanted} from '../src/build/wanted.ts'
import {ldraw} from '../src/project/ldraw.ts'
import {checked} from '../src/catalog/stock.ts'
import {evidence} from './offers.mjs'
import {tower} from './tower.mjs'

const model=alderwick()
model.id='set-000000000000000000000001'
const saved=JSON.stringify(model)
const restored=parse(JSON.parse(saved),false)
assert.deepEqual(restored,model)
const audit=review(restored)
assert.deepEqual(audit.issues,[])
assert.equal(audit.groups,1)
const bill=shopping(restored)
assert.equal(bill.count,2500)
const files=pickFiles(bill)
const market=wanted(bill)
assert.equal(files.length,1)
const {steps,placements}=plan(restored)
const world=grid(restored)
const count=branches(restored.pieces).length
const dest='output/alderwick'
await mkdir(dest,{recursive:true})
const list=`# Alderwick Castle

Open \`alderwick.brickyard.json\` from Brickyard’s project menu. Each import creates an editable copy. The set has **${bill.count.toLocaleString('en-US')} physical pieces**, ${placements.length.toLocaleString('en-US')} placements, ${model.stages.length} stages and ${steps.length} steps. It fits on a ${world.width} × ${world.depth} stud base.

Choose **Buy bricks** in the guide to look up exact LEGO element IDs, download the Pick a Brick CSV or preview a change on the model. Check quantities and stock on LEGO.com. The online editor also checks regional LEGO listings, including the remaining IDs after a Brick Service quote. Checkout simulation creates no order.

The included [Brick Service CSV](alderwick-castle-brick-service-2462.csv) contains the 2,462 pieces priced through the official quote interface for Spain on 29 December 2026. The [remaining 38 pieces](alderwick-castle-lego-remaining-38.csv) complete the original castle with no owned pieces. LEGO Spain listed one printed head (#6223923) as out of stock. The [37-piece request](alderwick-castle-lego-listed-37.csv) leaves it out. Use only one LEGO file and check current quantities. These files supersede an earlier website upload example with different parts. Avoid combining files from different versions or adding the full list below. For an edited creation or a new price, check your own project in the online editor.

- **alderwick-pick-a-brick.csv** is the full shopping file for LEGO Pick a Brick or the Brick Owl comparison tool. The ${bill.rows.length} lines include every window insert, figure part and hinge component. You do not need to order those again. To deduct your own bricks, use Parts list in the app.
- **alderwick-checklist.csv** includes names, colors, element IDs, design IDs and US price estimates from ${checked}. The full parts estimate is **$${(bill.total/100).toFixed(2)}** before tax, shipping and fees. Verify the accepted quantities and prices at checkout.
- **alderwick-sourcing.csv** gives each element’s LEGO lookup link and original US listing, price in cents, date, and Rebrickable part and color. The stock column describes that day’s observation. It cannot confirm today’s supply or available quantities.
- **alderwick-placements.csv** follows the illustrated guide, one editable placement per row. Count columns from the left and rows from the back, starting at 1. The gate faces the front. Height starts at zero on the table and three plates make one brick. Rotation is clockwise from the part’s initial orientation in the editor. Each occurrence of an element ID counts once.
- **alderwick.ldr** is for independent geometry review. Figure decoration is simplified and some purchased parts expand into multiple meshes. Use the shopping file for exact ordering.
- **alderwick-bricklink.xml** is a new-condition Wanted List. Paste the contents into the BrickLink XML tab. Its ${market.distinct} lines use the marketplace’s own part and color codes. Check the ${market.review.length} lines flagged in the sourcing CSV for print or mold variants.

Open [the interactive guide](alderwick-interactive.html) in a browser with WebGL 2. Choose a numbered bag to sort its pieces. Tap **Play step** to watch them land on their studs. Use **Back to building** to edit the set. The earlier long PDF is preserved separately in the original workspace.

**Bag 6, step 1** starts the round towers. Each layer uses four standard [LEGO 4 × 4 quarter-circle bricks](https://www.lego.com/en-us/pick-and-build/pick-a-brick?query=6451128), design 2577, Medium Stone Grey. There are 12 in the step, 120 in bag 6 and 136 in the whole set. The US estimate for all 136 was $82.96. Check seller limits before relying on one shipment.

The digital grid check finds one connected assembly. ${count} groups of at least eight pieces rely on a single stud. Open **Build checks** to inspect them. The 38-piece drawbridge is hand-lifted. Assemble the axle before mounting it. Test support, clearance and moving joints with real parts before a large purchase. No physical build or store checkout has been performed.
`
for(const [name,data] of Object.entries({
  'alderwick.brickyard.json':saved+'\n',
  'alderwick-pick-a-brick.csv':files[0],
  'alderwick-bricklink.xml':market.xml,
  'alderwick-checklist.csv':checklist(bill),
  'alderwick-sourcing.csv':evidence(bill),
  'alderwick-placements.csv':placementList(restored),
  'alderwick.ldr':ldraw(restored),
  'README.md':list
}))await writeFile(dest+'/'+name,data)
console.log('Verified '+bill.count+' pieces and '+steps.length+' steps. Wrote the purchase and build files in '+dest+'.')
await tower(restored)
