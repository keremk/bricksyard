import * as T from 'three'
import { item,illuminates } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'
import { location,transform } from './assembly.ts'

// Simulated candlelight is drawn on the far side of the lattice, from either
// direction. The two one-sided light fields never enter picking or inventory.
const glass=new T.PlaneGeometry(1.71,2.01)
const light=new T.ShaderMaterial({
  vertexShader:`
    varying vec2 coord;
    varying float power;
    void main(){
      coord=uv;
      power=instanceColor.r;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec2 coord;
    varying float power;
    void main(){
      vec2 uv=coord*2.-1.;
      float edge=(1.-uv.x*uv.x)*(1.-uv.y*uv.y);
      float warmth=.7-.27*uv.y+.23*edge;
      vec3 candle=vec3(2.95,.96,.20)*power;
      gl_FragColor=vec4(candle*warmth*mix(.45,1.3,edge),1.);
    }`
})
export function windows(parts:Piece[]){
  const set=parts.filter(p=>item(p.item).kind==='glass'&&illuminates(item(p.item),p.lit))
  if(!set.length)return
  const mesh=new T.InstancedMesh(glass,light,set.length*2)
  let n=0
  for(const p of set){
    const value=(p.x*31+p.z*23+p.y*11)%23
    const scale=Math.abs(value)<4?.075:.39+Math.abs(value)*.027
    const color=new T.Color().setRGB(scale,scale,scale)
    for(const dir of [0,2]){
      const tall=item(p.item).h===9
      const t=location(p).multiply(transform(0,tall?1.9:1.3,dir===0?.12:.38,dir))
      if(tall)t.scale(new T.Vector3(1,1.56,1))
      mesh.setMatrixAt(n,t)
      mesh.setColorAt(n++,color)
    }
  }
  return mesh
}
