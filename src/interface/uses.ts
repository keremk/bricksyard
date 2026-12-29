import { distribution,organize } from '../build/bags.ts'
import type { Project } from '../project/format.ts'
import { escape,number } from './controls.ts'
import { icon } from './icons.ts'

// Only plan the model when a builder asks for a distribution. The project
// object is immutable. New edits get their own plan and do not reuse old IDs.
const books=new WeakMap<Project,ReturnType<typeof organize>>()
export function places(model:Project,id:string){
  let book=books.get(model)
  if(!book){book=organize(model);books.set(model,book)}
  return distribution(book,id)
}
export function uses(model:Project,id:string){
  const rows=places(model,id)
  if(!rows.length)return ''
  return `<div class="uses">${rows.map(row=>`<button type="button" data-guide-piece="${row.first}"
      title="Open the first step using this element in bag ${row.index+1}">
      <span>Bag ${row.index+1} · ${escape(row.name)}</span><b>×${number(row.count)}</b>${icon('right',13)}
    </button>`).join('')}</div>`
}
