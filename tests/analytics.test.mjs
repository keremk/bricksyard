import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanAddress,cleanEvent } from '../src/analytics/address.ts'
import { editKind } from '../src/project/edit.ts'
import { sampleOf } from '../src/sets/samples.ts'

const known=id=>sampleOf(id)?.id
const site='https://bricksyard.app'
const clean=address=>cleanAddress(site+address,known)
const draft='harbor-1234.'+'ab'.repeat(24)

test('an address keeps the view, the ready-made set and the campaign',()=>{
  assert.equal(clean('/'),site+'/')
  assert.equal(clean('/?sample=porto-lume&light=dusk'),site+'/?sample=porto-lume')
  assert.equal(clean('/?sample=alderwick&instructions&bag=3&step=12'),site+'/?sample=alderwick&instructions')
  assert.equal(clean('/?sample=alderwick&buy#top'),site+'/?sample=alderwick&buy')
  assert.equal(clean('/?utm_source=x&gclid=1'),site+'/?utm_source=x')
})

test('the ID, key and contents of a set someone made are removed',()=>{
  assert.equal(clean('/#draft='+draft),site+'/')
  assert.equal(clean('/?assist#design=eyJuYW1lIjoiTXkgc2V0In0'),site+'/?assist')
  assert.equal(clean('/?set=harbor-1234&buy'),site+'/?set=own&buy')
  assert.equal(clean('/?set=toString'),site+'/?set=own')
  assert.equal(clean('/?sample=harbor-1234'),site+'/')
  // A flag never carries a value that someone typed.
  assert.equal(clean('/?design=My%20secret%20wish'),site+'/?design')
})

test('every address of the site in an event is cleaned, and nothing else changes',()=>{
  const secret=site+'/?set=harbor-1234#draft='+draft
  assert.deepEqual(cleanEvent({
    $current_url:secret,$referrer:'https://example.com/?q=1',count:2,
    $set_once:{$initial_current_url:secret,list:[secret]}
  },site,known),{
    $current_url:site+'/?set=own',$referrer:'https://example.com/?q=1',count:2,
    $set_once:{$initial_current_url:site+'/?set=own',list:[site+'/?set=own']}
  })
})

test('an edit is named by its kind',()=>{
  const piece={id:'a',item:'3001:red',x:0,y:0,z:0,r:0}
  const project={name:'Harbor',pieces:[piece],stages:[],shots:[]}
  const having=(...pieces)=>({...project,pieces})
  assert.equal(editKind(project,having(piece,{...piece,id:'b',x:4})),'added')
  assert.equal(editKind(project,having()),'removed')
  assert.equal(editKind(project,having({...piece,item:'3001:blue'})),'recolored')
  assert.equal(editKind(project,having({...piece,x:1})),'moved')
  assert.equal(editKind(project,having({...piece,r:1})),'moved')
  assert.equal(editKind(project,having({...piece,lit:true})),'light')
  assert.equal(editKind(having({...piece,item:'person:a'}),having({...piece,item:'person:b'})),'figure')
  assert.equal(editKind(project,{...project,stages:[{}]}),'stages')
  assert.equal(editKind(project,{...project,shots:[{}]}),'views')
  assert.equal(editKind(project,{...project,name:'Lighthouse'}),'details')
})
