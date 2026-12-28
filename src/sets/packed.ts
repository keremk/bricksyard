import { blank,type Shot } from '../project/format.ts'

export type Row=[string,number,number,number,number,number,number?]
export interface Packed { name:string; stages:string[]; shots:Shot[]; target:number; rows:unknown[][] }

// A shipped set stores one short row per placement. Give every fresh copy its
// own identity and history.
export function unpack(data:Packed){
  const p=blank(data.name,data.target)
  p.stages=[...data.stages]
  p.shots=structuredClone(data.shots)
  p.pieces=data.rows.map((row,index)=>{
    const [item,x,z,y,r,stage,lit]=row as Row
    return {id:index+1,item,x,z,y,r,stage,...(lit===undefined?{}:{lit:!!lit})}
  })
  return p
}
