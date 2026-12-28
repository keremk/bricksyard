import * as T from 'three'
import { item, size } from '../catalog/parts.ts'
import type { Piece } from '../project/format.ts'
import { workspace } from '../project/format.ts'
import table from '../shaders/table.glsl?raw'

export function workSurface(scene:T.Scene) {
  const sizePx=workspace*2
  const pixels=new Uint8Array(sizePx*sizePx)
  const texture=new T.DataTexture(pixels,sizePx,sizePx,T.RedFormat)
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  const uniforms={
    footprint:{value:texture},
    tableCenter:{value:new T.Vector2()},
    gridStrength:{value:1}
  }
  const material=new T.ShadowMaterial({transparent:false,color:0xefefea})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec2 vTable;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vTable=(modelMatrix*vec4(position,1.)).xz;'
    )
    shader.fragmentShader='varying vec2 vTable; uniform vec2 tableCenter; uniform float gridStrength; uniform sampler2D footprint;\n'+
      shader.fragmentShader.replace(/gl_FragColor = vec4\( color, opacity [^;]*;/,table)
  }
  const ground=new T.Mesh(new T.PlaneGeometry(20000,20000),material)
  ground.rotation.x=-Math.PI*.5
  ground.position.y=-.023
  ground.receiveShadow=true
  scene.add(ground)
  function stamp(pieces:Piece[],x:number,z:number){
    pixels.fill(0)
    for(const p of pieces)if(!p.y){
      const shape=size(item(p.item),p.r)
      for(let j=0;j<shape.d;j++) {
        const pos=(p.z+j+workspace)*sizePx+p.x+workspace
        pixels.fill(255,pos,pos+shape.w)
      }
    }
    texture.needsUpdate=true
    uniforms.tableCenter.value.set(x,z)
  }
  return {
    stamp,grid:(n:number)=>{uniforms.gridStrength.value=n},
    tint:(color:number)=>material.color.set(color)
  }
}
