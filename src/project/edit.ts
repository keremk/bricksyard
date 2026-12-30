import type { Project } from './format.ts'

// The kind of a change to a set. The analytics learn this and never what changed.
export type EditKind='added'|'removed'|'recolored'|'figure'|'moved'|'light'|'stages'|'views'|'details'
export function editKind(before:Project,after:Project):EditKind{
  const [from,to]=[before.pieces,after.pieces]
  if(from===to)return before.stages!==after.stages?'stages':before.shots!==after.shots?'views':'details'
  if(to.length!==from.length)return to.length>from.length?'added':'removed'
  // An edit keeps the order of the pieces, so they can be compared one by one.
  const differ=(key:'item'|'x'|'y'|'z'|'r'|'lit')=>to.find((p,i)=>p[key]!==from[i][key])
  const part=differ('item')
  if(part)return part.item.startsWith('person:')?'figure':'recolored'
  return differ('x')||differ('y')||differ('z')||differ('r')?'moved':differ('lit')?'light':'stages'
}
