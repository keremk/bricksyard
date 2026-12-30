import test from 'node:test'
import assert from 'node:assert/strict'
import { samples,starter,isSample,sampleOf,setLink } from '../src/sets/samples.ts'
import { beginCopy,copyOf } from '../src/project/copies.ts'
import { Draft } from '../src/project/draft.ts'
import { pref } from '../src/project/store.ts'
import { alderwick } from '../src/sets/alderwick.ts'

const saved=new Map()
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>saved.get(k)??null,setItem:(k,v)=>{saved.set(k,String(v))},removeItem:k=>{saved.delete(k)},
  key:i=>[...saved.keys()][i]??null,get length(){return saved.size}
}})
const shelf=(...models)=>({list:()=>models.map(model=>({model,saved:0})),find:id=>models.find(m=>m.id===id)})

test('ready-made sets have their own lasting ids and addresses',()=>{
  assert.equal(samples.length,4)
  assert.equal(new Set(samples.map(s=>s.key)).size,samples.length)
  for(const s of samples){
    const model=s.make()
    assert.ok(isSample(model)&&model.pieces.length)
    assert.equal(sampleOf(model.id),s)
    assert.equal(sampleOf(s.id),s)
    assert.equal(setLink(model.id),'?sample='+s.id)
  }
  assert.equal(setLink('set-1'),'?set=set-1')
  assert.equal(sampleOf(null),undefined)
  assert.ok(!isSample({id:'set-1'}))
})
test('the first change continues in a named copy, with owned parts and progress',()=>{
  const draft=new Draft(starter.make())
  pref.set('owned.'+starter.key,'{"300121":4}')
  assert.equal(draft.remove(draft.model.pieces.at(-1).id),'')
  const mine=beginCopy(draft,shelf())
  assert.ok(!isSample(mine))
  assert.equal(mine.name,'My Alderwick Castle')
  assert.equal(pref.get('owned.'+mine.id),'{"300121":4}')
  assert.ok(!pref.get('owned.'+starter.key))
  assert.equal(copyOf(starter.key,shelf(mine)),mine)
  // Undo returns the bricks, and the result is still the owner's set.
  draft.undo()
  assert.equal(draft.model.id,mine.id)
  assert.equal(draft.model.name,'My Alderwick Castle')
  assert.deepEqual(draft.model.pieces,alderwick().pieces)
  assert.deepEqual(starter.make().pieces,alderwick().pieces)
})
test('a second copy gets its own name, and a deleted copy is forgotten',()=>{
  const draft=new Draft(starter.make())
  const next=beginCopy(draft,shelf({id:'set-1',name:'My Alderwick Castle'}))
  assert.equal(next.name,'My Alderwick Castle 2')
  assert.equal(copyOf(starter.key,shelf()),undefined)
})
