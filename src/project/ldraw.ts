import type { Project } from './format.ts'
import { plan } from '../build/guide.ts'
import { geometry } from '../parts/layout.ts'

// Color numbers in the two catalogs coincide except for these shades.
const ldrawColors:Record<number,number>={41:43,179:315,182:57,326:330}
export function ldraw(model:Project){
  const list=[
    '0 '+model.name.replace(/[\x00-\x1f]/g,' '),
    '0 Name: scene.ldr',
    '0 Author: Brickyard',
    '0 !LDRAW_ORG Unofficial_Model',
    '0 // LDraw geometry for fit review. Use the separate CSV for exact ordering.',
    '0 // Figure prints are simplified. Arms, legs and hands belong to supplied assemblies.',
    '0 // BRICKYARD records the exact element ID, position ID and component index.',
  ]
  const {steps}=plan(model)
  for(const [j,step] of steps.entries()) {
    if(j)list.push('0 STEP')
    list.push('0 // '+step.name.replace(/[\x00-\x1f]/g,' '))
    for(const p of step.pieces){
      let component=0
      for(const q of geometry(p)){
        // When expanding a figure, consecutive body meshes share a single order ID.
        if(!['3816c','3817c','3818','3819','3820'].includes(q.ref)){
          list.push(`0 !BRICKYARD ${q.part.id} ${p.id} ${component++}`)
        }
        list.push([1,ldrawColors[q.color]??q.color,...q.offset,...q.matrix,q.ref+'.dat'].join(' '))
      }
    }
  }
  return list.join('\r\n')+'\r\n'
}
