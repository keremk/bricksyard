import data from './porto-data.json' with { type: 'json' }
import { blank,type Shot } from '../project/format.ts'

// These are the catalog placements downloaded from the MCP preview, packed by
// tools/pack-village.mjs. Give every fresh copy its own identity and history.
export function porto(){
  const p=blank(data.name,data.target)
  p.stages=[...data.stages]
  p.shots=structuredClone(data.shots) as Shot[]
  p.pieces=data.rows.map((row,index)=>{
    const [item,x,z,y,r,stage,lit]=row as [string,number,number,number,number,number,number?]
    return {id:index+1,item,x,z,y,r,stage,...(lit===undefined?{}:{lit:!!lit})}
  })
  return p
}
