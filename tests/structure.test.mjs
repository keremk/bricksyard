import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {bounds,item,library} from '../src/catalog/parts.ts'
import {Board,cells,review} from '../src/build/board.ts'
import {assemblies} from '../src/build/connectivity.ts'
import {facts} from '../src/build/design.ts'
import {plan} from '../src/build/guide.ts'
import {workshop,Unavailable} from '../src/build/kit.ts'
import {structure} from '../src/build/structure.ts'
import {report} from '../src/live/check.ts'
import {samples} from '../src/sets/samples.ts'

test('different rows must have different interior joints, including previously bonded blue walls',()=>{
  for(const [color,span] of [[15,10],[19,14],[1,5]]){
    const {api:k}=workshop('Wall',30)
    k.wall(color,0,0,0,span,2)
    const starts=y=>k.pieces().filter(q=>q.y===y&&q.x>0).map(q=>q.x)
    assert.ok(starts(0).every(x=>!starts(3).includes(x)))
    if(color===15)assert.deepEqual([...starts(0),...starts(3)].sort(),[2,8])
  }
})

test('walls interlock in both directions across the stock sweep without a shared base',()=>{
  const colors=new Set(library.filter(s=>s.kind==='brick'&&s.d===1&&s.h===3).flatMap(s=>s.variants.map(v=>v.color)))
  for(const axis of ['x','z']){
    let filled=0,connected=0
    for(const color of colors)for(let span=5;span<=32;span++){
      const {api:k,finish}=workshop('Wall',1000)
      try{k.wall(color,-2,-3,0,span,4,axis)}
      catch(e){if(e instanceof Unavailable)continue;throw e}
      const audit=review(finish())
      assert.deepEqual(audit.issues,[])
      for(let y=0;y<12;y+=3){
        const row=k.pieces().filter(p=>p.y===y)
        assert.equal(row.reduce((n,p)=>n+bounds(p)[axis==='x'?'w':'d'],0),span)
      }
      filled++
      if(audit.groups===1)connected++
    }
    // With this catalog 103 widths/colors cannot make two seam-free rows.
    assert.deepEqual([filled,connected],[677,574])
  }
})

test('corners and edge runs connect the entire perimeter without a floor or roof',()=>{
  for(let w=3;w<=32;w++)for(let d=3;d<=32;d++){
    const {api:k,finish}=workshop('Perimeter',500)
    assert.equal(k.shell(15,0,0,0,w,d,4),12)
    const p=finish(),audit=review(p)
    assert.deepEqual(audit.issues,[])
    assert.equal(audit.groups,1,w+' × '+d)
    assert.equal(new Board(p.pieces).columns.size,2*w+2*d-4)
  }
})

test('symmetric strips and panels can cross lower seams even when mirroring would repeat them',()=>{
  for(const [kind,color,w,d,count] of [['brick',19,12,1,5],['brick',15,4,4,4],['plate',15,8,8,8]]){
    const {api:k,finish}=workshop('Panel',count)
    const y=k[kind](color,0,0,0,w,d)
    k[kind](color,0,0,y,w,d)
    assert.equal(k.count(),count)
    assert.ok(report(finish(),'exact').ok)
  }
  // With no room for an additional part, keep the low-count layout.
  const {api:k}=workshop('Limited stock',8)
  k.wall(19,0,0,0,12,4)
  assert.equal(k.count(),8)
  assert.ok(k.pieces().every(q=>bounds(q).w===6))
})

test('the first course respects actual supports, including a partial ledge',()=>{
  const {api:k,finish}=workshop('Ledge',4)
  k.part(3005,15,2,0,0)
  k.part(3005,15,7,0,0)
  k.wall(15,0,0,3,10,1)
  assert.ok(k.pieces().filter(q=>q.y===3).every(q=>bounds(q).w>=3))
  assert.deepEqual(review(finish()).issues,[])
})

test('a shell can start with the other corners when its side walls only rest on the ends',()=>{
  const {api:k,finish}=workshop('Corner supports',30)
  for(const [x,z] of [[0,0],[5,5],[2,0],[2,5]])k.part(3005,15,x,z,0)
  k.shell(15,0,0,3,6,6,3)
  const p=finish()
  assert.deepEqual(review(p).issues,[])
  assert.equal(assemblies(p.pieces.filter(q=>q.y>=3)).length,1)
})

test('manual joints above a common plate stay advisory and point to the step before a later tie',()=>{
  const {api:k,finish}=workshop('Stacks',8)
  k.part(3460,15,-4,0,0)
  for(const y of [1,4,7]){
    k.part(3010,15,-4,0,y)
    k.part(3010,19,0,0,y)
  }
  const audit=report(finish(),'at-most')
  assert.ok(audit.ok)
  assert.deepEqual([audit.groups,audit.weak,audit.advisoryCount],[1,0,1])
  const [joint]=audit.advisories
  assert.deepEqual([joint.kind,joint.x,joint.z,joint.y],['seam',0,0,1])
  assert.match(joint.message,/below only/)
  assert.deepEqual(facts(finish()).advisories,[joint])
  k.section('Roof')
  k.part(3460,15,-4,0,10)
  const capped=report(finish(),'exact')
  assert.ok(capped.ok)
  assert.equal(capped.advisories[0].kind,'temporary')
  assert.equal(capped.advisories[0].step,1)
  assert.equal(capped.advisories[0].base,1)
  assert.equal(capped.advisories[0].cap,8)
  assert.match(capped.advisories[0].message,/tie in step 2/)
  assert.deepEqual(capped.advisories[0].ids,[2,3,4,5,6,7])
  assert.deepEqual(structure(k.pieces()).warnings,[])
})

test('a joint stitched through the backing row is already bonded',()=>{
  const {api:k}=workshop('Double wall',10)
  for(const x of [-4,0])k.part(3001,15,x,0,0)
  for(const x of [-4,0])k.part(3010,15,x,0,3)
  k.part(3008,15,-4,1,3)
  for(const x of [-4,0])k.part(3001,15,x,0,6)
  assert.deepEqual(structure(k.pieces()).warnings,[])
})

test('a corner needs a bond, while a repeated free-standing pillar has no neighboring seam',()=>{
  const {api:k,finish}=workshop('Return',20)
  for(const y of [0,3,6,9])k.part(3010,15,0,0,y)
  assert.deepEqual(structure(k.pieces()).warnings,[])
  for(const y of [0,3,6,9])k.part(3010,15,0,1,y,1)
  const r=report(finish(),'at-most')
  assert.equal(r.groups,2)
  assert.equal(r.advisories[0].kind,'corner')
  assert.equal(r.advisories[0].ids.length,8)
})

test('a long thin panel needs bracing even with staggered seams',()=>{
  const {api:k}=workshop('Panel',50)
  k.wall(15,0,0,0,12,6)
  assert.deepEqual(structure(k.pieces()).warnings.map(a=>a.kind),['bracing'])
  k.wall(15,6,1,0,4,6,'z')
  assert.ok(structure(k.pieces()).warnings.some(a=>a.kind==='bracing'))
  // Tie the perpendicular rib into the top row instead of butting it against the wall.
  k.remove(k.pieces().filter(q=>q.y===15).map(q=>q.id))
  k.brick(15,0,0,15,6,1)
  k.brick(15,6,0,15,1,5)
  k.brick(15,7,0,15,5,1)
  assert.ok(!structure(k.pieces()).warnings.some(a=>a.kind==='bracing'))
})

test('a long lever can matter even if the single-stud branch is only one part',()=>{
  const {api:k,finish}=workshop('Lever',3)
  k.part(3005,71,0,0,0)
  k.part(2465,72,0,0,3)
  const r=report(finish(),'at-most')
  assert.ok(r.ok)
  assert.equal(r.weak,0)
  assert.deepEqual(r.advisories.map(w=>w.kind),['overhang'])
  assert.match(r.advisories[0].message,/x = 15/)
  k.part(3005,71,15,0,0)
  assert.deepEqual(report(finish(),'exact').advisories,[])
})

// Captured from the shipped sets before re-bonding. Allow rectangular
// brick and plate boundaries to move, but retain molded details, stage,
// camera, light, connector and color information on every occupied cell.
// The tuk tuk joined later. Its row is the first release, with 6 advisories.
function appearance(model){
  const grid=model.pieces.flatMap(q=>{
    const part=item(q.item)
    const shape=['brick','plate'].includes(part.kind)?part.kind:[q.item,q.r]
    return cells(part,q.r).map(c=>[c.x+q.x,c.z+q.z,q.y+c.lo,q.y+c.hi,c.socket,c.stud,part.color,q.stage,q.lit,shape].join('/'))
  })
  return createHash('sha256').update(JSON.stringify([model.stages,model.shots,grid.sort()])).digest('hex')
}
const originals={
  'porto-lume':[2500,54,'20b0206e80803c69bc441b59e9192d51ab88e2303ee9a7caeb50a819974168dc'],
  alderwick:[2500,85,'8a5174418e84f59d1cb7a445dd485501fd656fcec815f94a60ba36f9cca300ff'],
  arnavutkoy:[4321,85,'1c7010526eb505faf8bc7b35b2d062c33aee35798ce4b439d0009a30a96fbf40'],
  'bangkok-tuk-tuk':[1174,7,'853d3aad45ee4aa69506caffe9c56aadd2b310622dfb482374063c00e4e6bce7']
}
for(const {id,make,label} of samples)test(label+' keeps its appearance, physical count and legal assembly order with fewer structural advisories',()=>{
  const model=make(),[count,before,signature]=originals[id]
  const audit=review(model),guide=plan(model)
  assert.equal(appearance(model),signature)
  assert.equal(audit.pieces,count)
  assert.equal(audit.groups,1)
  assert.deepEqual(audit.issues,[])
  const board=new Board()
  for(const q of guide.placements){
    assert.equal(board.inspect(q).error,'')
    board.insert(q)
  }
  const {warnings}=structure(model.pieces,guide.steps)
  assert.ok(warnings.length<before)
  assert.ok(warnings.every(w=>w.step>=1&&w.step<=guide.steps.length))
  const groups=filter=>assemblies(model.pieces.filter(filter)).map(g=>g.count)
  if(id==='porto-lume'){
    assert.deepEqual(groups(q=>model.stages[q.stage]==='The coral apartment'&&q.z===14&&q.y>=25&&q.y<40),[12])
  }else if(id==='alderwick'){
    assert.deepEqual(groups(q=>model.stages[q.stage]==='The great hall'&&q.y>=2&&q.y<20&&q.z>=6&&q.z<=15&&
      q.x>=6&&q.x<=25&&['brick','special'].includes(item(q.item).kind)),[60])
  }else if(id==='arnavutkoy'){
    assert.deepEqual(groups(q=>q.z===28&&q.y>=75&&q.y<=87&&item(q.item).color===29&&
      ((q.x>=8&&q.x<=10)||(q.x>=17&&q.x<=19))),[10,10])
    const floors=model.pieces.filter(q=>item(q.item).kind==='plate'&&item(q.item).color===19&&
      (([32,70].includes(q.y)&&q.x>=31&&q.x<53)||(q.y===51&&q.x>=2&&q.x<26)))
    assert.equal(floors.length,50)
    assert.ok(floors.every(q=>board.anchors(q).length>=2))
    // Both bay-window lintels and floor plates used to include long
    // cantilevers with just one lower stud, hidden by later pieces.
    const long=model.pieces.filter(q=>q.y>0&&['brick','plate','tile'].includes(item(q.item).kind)&&
      Math.max(bounds(q).w,bounds(q).d)>=7)
    assert.ok(long.every(q=>board.anchors(q).length>=2))
    assert.ok(warnings.filter(w=>w.kind==='overhang').length<45)
  }
})
