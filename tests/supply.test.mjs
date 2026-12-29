import test from 'node:test'
import assert from 'node:assert/strict'
import { parts } from '../src/catalog/parts.ts'
import { legoSupply,reach,serviceSupply } from '../src/build/supply.ts'

const helmet=parts.get('6037507'),head=parts.get('6223923')
const line=(part,need)=>({part,need,count:need,owned:0,owner:0})
const quote=(match,extra={})=>({matches:new Map(match?[[match.id,match]]:[]),skip:new Set(),...extra})

test('LEGO shows a line total only for a listed part, and a rejection only counts for the quantity it was about',()=>{
  const prices=new Map([[helmet.id,47]])
  const at=(status,issue,need=4)=>legoSupply(line(helmet,need),status&&new Map([[helmet.id,status]]),prices,issue)
  assert.deepEqual([at('available').state,at('available').cents],['ok',188])
  assert.equal(at('soldOut').state,'none')
  assert.equal(at('soldOut').cents,undefined)
  assert.equal(at('unmatched').label,'Not listed')
  assert.equal(at('unknown').state,'unknown')
  assert.equal(at().state,'unchecked')
  const issue={id:helmet.id,quantity:4,error:'Quantity limited',requested:4,imported:Date.now()}
  assert.match(at('available',issue).detail,/rejected 4: Quantity limited/)
  assert.equal(at('available',issue,2).state,'ok')
})

test('Brick Service never implies a full quantity, a stale quantity or a different part',()=>{
  const at=(match,need=4,extra)=>serviceSupply(line(helmet,need),quote(match,extra))
  const id=helmet.id
  assert.deepEqual([at({id,qty:4,priced:4,cents:200}).state,at({id,qty:4,priced:4,cents:200}).cents],['ok',200])
  const some=at({id,qty:4,priced:2,cents:100})
  assert.deepEqual([some.state,some.count,some.cents,some.label],['partial',2,100,'2 of 4'])
  assert.equal(at({id,qty:4,priced:4,cents:200},5).state,'unchecked','A changed quantity needs a new price')
  assert.equal(at({id,qty:4,priced:0,reason:'no_price'}).label,'No price')
  assert.equal(at({id,qty:4,priced:0,alternative:{part:'x',name:'x',qty:4,why:''}}).detail,'Only offers a different part')
  assert.equal(at(undefined,4,{skip:new Set([id])}).state,'none')
  assert.equal(at({id,qty:4,priced:4,cents:200},4,{blocked:'No delivery'}).detail,'No delivery')
  assert.equal(serviceSupply(line(head,1)).detail,'Doesn’t sell printed parts','Known without asking the store')
  assert.equal(serviceSupply(line(helmet,4)).state,'unchecked')
})

test('a part counts as missing only after every store has answered for it',()=>{
  const [ok,none,some,open]=['ok','none','partial','unchecked'].map(state=>({state,count:0,label:'',detail:''}))
  assert.equal(reach(none,open),'open')
  assert.equal(reach(none,none),'neither')
  assert.equal(reach(none,some),'short')
  assert.equal(reach(ok,some),'lego')
  assert.equal(reach(none,ok),'service')
  assert.equal(reach(ok,ok),'both')
  assert.equal(reach(undefined,ok),'both','A store that does not sell here leaves no gap')
  assert.equal(reach(none),'neither')
  assert.equal(reach(),'open')
})
