import assert from 'node:assert/strict'
import { base } from '../src/build/base.ts'
import { Board } from '../src/build/board.ts'
import { sku,item } from '../src/catalog/parts.ts'
import { blank,maximum } from '../src/project/format.ts'

export function largeModel(){
  const p=blank('Color study',maximum)
  const foundation=base({width:64,depth:64,color:2})
  p.pieces=foundation.pieces
  p.stages.unshift('Base')
  const rows=[sku('3005',1),sku('3005',4)]
  const board=new Board(p.pieces)
  for(let n=0;p.pieces.length<maximum;n++){
    const layer=Math.floor(n/(64*64))
    const x=n%64-32,z=Math.floor(n/64)%64-32
    const id=rows[layer%2],y=board.floor(item(id),0,x,z)
    const q={id:p.pieces.length+1,x,z,y,r:0,stage:1,item:id}
    assert.equal(y,foundation.layers+layer*3)
    assert.equal(board.inspect(q).error,'')
    board.insert(q)
    p.pieces.push(q)
  }
  return p
}
