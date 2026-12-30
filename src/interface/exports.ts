import type { Project } from '../project/format.ts'
import { closeDialog,openDialog } from './controls.ts'
import { icon,type Icon } from './icons.ts'

// Every file a set can be saved as, by what it is for. The desk runs the
// action of the chosen row, as it does for any other button.
export function exportFiles(model:Project){
  const empty=!model.pieces.length
  const file=(action:string,symbol:Icon,title:string,about:string,disabled=false,next:Icon='export')=>
    `<button type="button" class="export-file" data-action="${action}"${disabled?' disabled':''}>
      ${icon(symbol,20)}<span><strong>${title}</strong><small>${about}</small></span>${icon(next,17)}</button>`
  openDialog('Export '+model.name,`
    <h3>Build from it</h3>
    <div class="export-group">
      ${file('portable','book','Interactive guide',empty?'Add a brick first.':'Every step in 3D, in one HTML file. Works offline.',empty)}
      ${file('booklet','list','Printable guide',empty?'Add a brick first.':'One step per page. Print it or save it as a PDF.',empty,'right')}
    </div>
    <h3>Share it</h3>
    <div class="export-group">${file('photo','photo','Picture','A PNG of the current view, without the grid.')}</div>
    <h3>Keep a copy</h3>
    <div class="export-group">
      ${file('export','save','Project file','Your backup. Open it again from My sets.')}
      ${file('ldraw','cube','LDraw model','For checking the fit in other brick design apps.')}
    </div>`,'export-files')
  // The printable guide continues in this dialog. The others save right away.
  for(const row of document.querySelectorAll<HTMLButtonElement>('.export-file:not([data-action=booklet])'))row.onclick=closeDialog
}
