import type { Project } from '../project/format.ts'
import { sku } from '../catalog/parts.ts'

// A short-lived preview put five village figures at the bottom of the paving.
// Move them to dedicated plates while preserving IDs, custom outfits, camera
// positions, and edits elsewhere. Require the exact original path pattern.
export function upgradeCourtyard(model:Project) {
  if(model.stages[10]!=='Market day'||model.stages[14]!=='Roads & cobblestones')return model
  const figures=[[21,25,0],[19,28,3],[34,26,1],[30,29,0],[26,19,0]].map(([x,z,r],i)=>
    model.pieces.find(p=>p.id===1685+i&&p.x===x&&p.z===z&&p.y===2&&p.r===r&&p.stage===10))
  if(figures.some(p=>!p))return model
  const replacements=new Map<number,Project['pieces'][number]>()
  const pavers=[18,20,21,22,30]
  for(const [i,z] of pavers.entries()){
    const figure=figures[i]!
    const tiles=[26,28].map(x=>model.pieces.find(p=>p.x===x&&p.z===z&&p.r===0&&p.y===2&&p.stage===14))
    if(tiles.some(p=>!p))return model
    replacements.set(tiles[0]!.id,{...tiles[0]!,item:sku('2431',z%2?71:19)})
    replacements.set(tiles[1]!.id,{...figure,id:tiles[1]!.id,item:sku('3023',28)})
    replacements.set(figure.id,{...figure,y:3})
  }
  return {...model,pieces:model.pieces.map(p=>replacements.get(p.id)??p),revision:model.revision+1}
}
