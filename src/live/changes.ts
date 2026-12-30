import { item } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'

// What a new version adds to the set, changes in place and takes away, counted in
// real pieces like the rest of the site. A new color is a change, not a new piece.
export function changes(before:Piece[],after:Piece[]){
  const spot=(p:Piece)=>[p.x,p.y,p.z,p.r].join()
  const exact=(p:Piece)=>p.item+' '+spot(p)
  const count=(list:Piece[])=>list.reduce((n,p)=>n+item(p.item).components.length,0)
  const had=new Set(before.map(exact)),has=new Set(after.map(exact))
  const fresh=after.filter(p=>!had.has(exact(p))),gone=before.filter(p=>!has.has(exact(p)))
  const left=new Set(gone.map(spot)),taken=new Set(fresh.map(spot))
  const changed=fresh.filter(p=>left.has(spot(p)))
  return {
    fresh:new Set(fresh.map(p=>p.id)),
    added:count(fresh)-count(changed),
    changed:count(changed),
    removed:count(gone.filter(p=>!taken.has(spot(p))))
  }
}
export const summary=({added,changed,removed}:ReturnType<typeof changes>)=>
  ([['added',added],['changed',changed],['removed',removed]] as const)
    .filter(([,n])=>n).map(([what,n])=>n.toLocaleString('en-US')+' '+what).join(' · ')
