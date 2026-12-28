import { cells } from '../build/board.ts'
import type { Grid } from '../build/locations.ts'
import type { Piece } from '../project/format.ts'
import { item } from '../catalog/parts.ts'

// All diagrams use the same stud datum and orientation, even on pages that
// zoom into a group of new parts. The orange marks are footprints, not studs.
export function diagram(grid:Grid,pieces:Piece[],index:number){
  const {width:w,depth:d}=grid
  const scale=202/Math.max(w,d)
  const left=23+(202-scale*w)/2,top=23+(202-scale*d)/2
  const cellsAt=new Set<number>()
  for(const p of pieces){
    const def=item(p.item)
    for(const c of cells(def,p.r)){
      if(def.kind==='figure'&&!c.socket)continue
      const x=c.x+p.x-grid.left,z=c.z+p.z-grid.back
      cellsAt.add(z*1024+x)
    }
  }
  const width=scale*w,height=scale*d
  const marks:string[]=[]
  const tick=scale>=20?1:scale>=10?2:scale>=5?4:scale>=2.4?8:scale>=1.2?16:scale>=.6?32:64
  for(let col=0;col<w;col+=tick)marks.push(`<text x="${left+(col+.5)*scale}" y="${top-6}" text-anchor="middle">${col+1}</text>`)
  for(let row=0;row<d;row+=tick)marks.push(`<text x="${left-4}" y="${top+(row+.5)*scale+3}" text-anchor="end">${row+1}</text>`)
  const unit=scale<2?tick:1
  const path=[]
  for(const key of cellsAt){
    const x=key%1024,z=Math.floor(key/1024)
    if(!cellsAt.has(key-1)||x===0){
      let span=1
      while(cellsAt.has(key+span))span++
      path.push(`M${x} ${z}h${span}v1H${x}Z`)
    }
  }
  return `<svg class="plan" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 236" role="img" aria-label="Plan for step ${index}">
    <defs><pattern id="grid${index}" width="${unit}" height="${unit}" patternUnits="userSpaceOnUse"><path d="M${unit} 0H0V${unit}" fill="none" stroke="#bcc8cd" stroke-width="${.95/scale}"/></pattern></defs>
    <rect x="${left}" y="${top}" width="${width}" height="${height}" fill="#f3f6f7" stroke="#bac5cc"/>
    <g transform="translate(${left},${top}) scale(${scale})">
      <path d="${path.join('')}" fill="#e95422" stroke="#e95422" stroke-width="${Math.max(.09,.9/scale)}"/>
      <rect width="${w}" height="${d}" fill="url(#grid${index})"/>
    </g>
    <g font-size="9" fill="#546068">${marks.join('')}</g>
  </svg>`
}
