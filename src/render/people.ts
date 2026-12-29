import * as T from 'three'
import type { Element, Item } from '../catalog/parts.ts'

// The component index ties each mesh (including a print) to the sold element.
export type Stamp=(g:T.BufferGeometry,c:number,m:T.Matrix4,material?:T.Material,component?:number)=>void
const headPrint=new T.CylinderGeometry(.655,.655,.87,6,1,true,-3*Math.PI/8,6*Math.PI/8)
const tunic=new T.PlaneGeometry(1.895,1.58)
const inks=new Map<string,T.Material>()
const dark='#24191d'

// Illustrative character prints. The order list always uses the selected
// catalog component, including the print-specific ID.
function ink(part:Element,face=false) {
  const prior=inks.get(part.id)
  if(prior)return prior
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')!
  ctx.lineCap=ctx.lineJoin='round'
  function fill(color:string,path:string){
    ctx.fillStyle=color
    ctx.fill(new Path2D(path))
  }
  function line(color:string,width:number,path:string){
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke(new Path2D(path))
  }
  function dot(x:number,y:number,r:number,c:string){
    ctx.fillStyle=c
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fill()
  }
  if(face){
    const beard=['6434805','6224063','6538823'].includes(part.id)
    if(beard) {
      const hair=part.id==='6224063'?'#ddd5c1':'#72300d'
      fill(hair,'M39 81 Q62 123 76 129 Q121 100 178 129 Q201 112 217 81 L205 211 Q138 253 52 211Z')
      fill('#ffcf28','M82 166 Q128 121 175 166 Q151 207 128 191 Q106 206 82 166')
    }
    for(const x of [83,173]) {
      dot(x,96,16,dark)
      dot(x-4,90,4.5,'white')
    }
    const stern=part.id==='6642302'||part.id==='6538823'
    line(dark,9,stern?'M57 42 L104 61 M198 42 L151 61':'M57 58 Q79 39 104 48 M198 58 Q177 39 152 48')
    line(dark,9,stern?'M95 175 Q128 165 163 175':'M88 157 Q128 198 168 157')
    if(!beard&&Number(part.id)%2)for(const x of [56,188]) {
      dot(x,145,3.8,'#ad5623');dot(x+13,138,3.5,'#ad5623');dot(x+8,158,3,'#ad5623')
    }
  }else{
    ctx.beginPath()
    ctx.moveTo(38,14);ctx.lineTo(218,14);ctx.lineTo(255,230);ctx.lineTo(255,255)
    ctx.lineTo(1,255);ctx.lineTo(1,230);ctx.closePath()
    ctx.clip()
    const herald=['6554425','6554518','6554507'].includes(part.id)
    const field=part.id==='6554425'?'#225899':part.id==='6554518'?'#b62923':'#202b39'
    if(herald) {
      ctx.fillStyle=field
      ctx.fillRect(0,0,256,256)
      fill('#c4cbd0','M20 3 H236 L208 36 Q128 104 46 36Z')
      line(dark,7,'M20 24 Q128 123 236 24')
      for(let x=28;x<236;x+=16)dot(x,52-((128-x)**2)/310,5,dark)
      fill('#f7eee3','M83 91 L128 82 L173 91 L167 140 Q160 167 128 176 Q94 164 89 140Z')
      fill('#edb431','M97 103L113 112L128 94L143 112L159 103L150 140H106Z')
      line(dark,4,'M97 103L113 112L128 94L143 112L159 103L150 140H106Z M107 149 H149')
    }else{
      const cloth=part.id==='6554504'?'#99481e':part.color===4?'#b62718':'#1c4963'
      fill(cloth,'M26 3 L81 6 L128 107 L174 6 L227 3 L280 262 H-20Z')
      line(dark,7,'M74 4 L130 116 L188 4 M130 116 V198')
      for(const x of [47,187])for(const y of [111,140,169])dot(x,y,5,'#ebc671')
      fill('#f5c127','M85 2 H171 L128 49Z')
      line(dark,4,'M92 29 L109 56 L128 47 L146 56 L163 29')
    }
    fill(dark,'M0 184 H256 V231 H0Z')
    fill('#673614','M0 191 H256 V223 H0Z')
    fill('#e5b042','M101 184 H155 V231 H101Z')
    fill(dark,'M112 194 H144 V221 H112Z')
    line('#e5b042',6,'M129 207 H149')
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mat=new T.MeshStandardMaterial({map,alphaTest:.32,roughness:.36,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  inks.set(part.id,mat)
  return mat
}

export function prints(i:Item,emit:Stamp,filter?:(component:number)=>boolean) {
  const [,body,face]=i.components
  if(!filter||filter(2))emit(headPrint,15,new T.Matrix4().makeTranslation(0,4.2,0),ink(face,true),2)
  if(!filter||filter(1))emit(tunic,15,new T.Matrix4().makeTranslation(0,2.8,.505),ink(body),1)
}
