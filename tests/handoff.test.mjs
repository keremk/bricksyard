import test from 'node:test'
import assert from 'node:assert/strict'
import { place } from '../src/start/launch.ts'
import { apps,online } from '../src/start/apps.ts'
import { changes,summary } from '../src/live/changes.ts'
import { items } from '../src/catalog/parts.ts'

const area=(left,top,width,height)=>({left,top,width,height})

test('The AI app opens in the free space next to the window',()=>{
  const screen=area(0,25,2560,1415)
  const right=place(screen,area(0,25,1500,1400))
  assert.equal(right.left,1500)
  assert.equal(right.covered,0)
  const left=place(screen,area(900,25,1660,1400))
  assert.equal(left.left+left.width,900)
  assert.equal(left.covered,0)
})

test('Without free space it covers the right edge and says how much',()=>{
  const full=place(area(0,25,1512,920),area(0,25,1512,920))
  assert.equal(full.left+full.width,1512)
  assert.equal(full.covered,full.width)
  assert.ok(full.covered<1512/2,'Most of the set stays in sight')
  // A narrower window is only partly covered.
  const part=place(area(0,25,1512,920),area(100,60,1200,800))
  assert.equal(part.covered,1300-part.left)
  assert.ok(part.covered>0&&part.covered<part.width)
})

test('The AI app stays on the screen that this window is on',()=>{
  const screen=area(-1920,0,1920,1080)
  const p=place(screen,area(-1920,0,1920,1080))
  assert.ok(p.left>=-1920&&p.left+p.width<=0)
  const low=place(screen,area(-1500,400,1000,900))
  assert.ok(low.top+low.height<=1080)
})

test('Only websites get a window, and every request ends the link',()=>{
  assert.deepEqual(apps.filter(online).map(a=>a.id),['claude','chatgpt'])
  for(const app of apps)assert.match(app.open,/\?(q|prompt)=$/)
})

test('Changes are counted in real pieces, and a new color is not a new piece',()=>{
  const at=(id,item,x)=>({id,item,x,y:0,z:0,r:0})
  const brick=color=>[...items.values()].find(p=>p.code==='3003'&&p.color===color).id
  const white=brick(15),yellow=brick(14)
  const before=[at(1,white,0),at(2,white,2),at(3,white,4)]
  assert.equal(summary(changes(before,before)),'')
  const after=[at(1,white,0),at(2,yellow,2),at(8,white,6),at(9,white,8)]
  const c=changes(before,after)
  assert.deepEqual([c.added,c.changed,c.removed],[2,1,1])
  assert.deepEqual([...c.fresh],[2,8,9])
  assert.equal(summary(c),'2 added · 1 changed · 1 removed')
  // An agent may number the same bricks anew.
  assert.equal(changes(before,before.map(p=>({...p,id:p.id+50}))).fresh.size,0)
})
