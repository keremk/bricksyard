import type { Grid } from '../build/locations.ts'
import { cells } from '../build/board.ts'
import { item,size } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'

// Top-down guide, fixed relative to the set even while its camera orbits.
// Draw whole footprints at the scale of the model, with the current part
// marked in orange and a reticle when it covers only a few pixels.
export function map(host:HTMLCanvasElement,world:Grid,all:Piece[],p:Piece){
  const n=300,g=host.getContext('2d')!
  const theme=getComputedStyle(host),color=(name:string)=>theme.getPropertyValue('--map'+name)
  host.width=host.height=n
  const unit=(n-24)/Math.max(world.width,world.depth)
  const x=12+(n-24-world.width*unit)/2,z=12+(n-24-world.depth*unit)/2
  g.fillStyle=color('')
  g.fillRect(0,0,n,n)
  g.translate(x,z)
  g.scale(unit,unit)
  g.lineWidth=1/unit
  g.fillStyle=color('-base')
  g.fillRect(0,0,world.width,world.depth)
  g.strokeStyle=color('-edge')
  g.strokeRect(0,0,world.width,world.depth)
  g.translate(-world.left,-world.back)
  for(const entry of all){
    if(entry===p)continue
    const {w,d}=size(item(entry.item),entry.r)
    g.fillStyle=color('-piece')
    g.fillRect(entry.x,entry.z,w,d)
    g.strokeStyle=color('-seam')
    g.strokeRect(entry.x,entry.z,w,d)
  }
  const i=item(p.item)
  const {w,d}=size(i,p.r)
  const cx=p.x+w*.5,cz=p.z+d*.5
  g.strokeStyle='#e14819'
  g.lineWidth=2/unit
  g.setLineDash([6/unit,6/unit])
  g.beginPath()
  g.moveTo(world.left,cz);g.lineTo(cx,cz);g.lineTo(cx,world.back);g.stroke()
  g.setLineDash([])
  for(const c of cells(i,p.r)){
    if((i.kind==='figure'||i.kind==='door')&&!c.socket)continue
    g.fillStyle='#fd5827'
    g.fillRect(p.x+c.x,p.z+c.z,1,1)
    if(c.stud&&unit>7){
      g.beginPath()
      g.fillStyle='#ffba88'
      g.arc(p.x+c.x+.5,p.z+c.z+.5,.25,0,Math.PI*2);g.fill()
    }
  }
  if(Math.max(w,d)*unit<24){
    g.beginPath()
    g.arc(cx,cz,14/unit,0,2*Math.PI);g.lineWidth=3/unit;g.stroke()
  }
  g.fillStyle=color('-corner')
  g.fillRect(world.left-4/unit,world.back-4/unit,8/unit,8/unit)
}
