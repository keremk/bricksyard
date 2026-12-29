import { asset } from '../assets.ts'
import { boxOf,review } from '../build/board.ts'
import { quantity } from '../project/draft.ts'
import { maximum, type Project, type Piece } from '../project/format.ts'
import { baseControls,setupBase } from './base.ts'
import type { Molds } from '../render/molds.ts'
import { $,check,closeDialog,divider,escape,number,openDialog,row,type UiCheckboxElement } from './controls.ts'
import { icon } from './icons.ts'
import { samples } from '../sets/samples.ts'

export function projectMenu(copy=false) {
  return row('new','New set','newFile','<kbd>⌘ N</kbd>')+row('open','My sets','folder')+
    row('design','Design with AI','idea')+row('modify','Modify this set with AI','tools')+
    row('settings','Set details','tune')+row('stages','Build stages','build')+row('checks','Build checks','checkList')+row('copy-set','Duplicate set','copy')+
    (copy?row('paste','Paste selection','add','<kbd>⌘ V</kbd>'):'')+divider+
    row('export','Download project','export')+row('import','Open project file','upload')+row('portable','Save interactive guide','book')+row('ldraw','Export LDraw model','cube')+
    row('booklet','Printable guide','book')+row('plan','Build plan CSV','list')+row('photo','Save image','photo')+
    divider+samples.map(s=>row(s.key,s.name,s.id==='alderwick'?'castle':s.id==='porto-lume'?'addScenery':'home')).join('')+
    row('assist','Import a design file','upload')+row('help','Help & shortcuts','help','<kbd>?</kbd>')
}
export function settings(p:Project|undefined,save:(name:string,target:number,limit:boolean,pieces:Piece[])=>string,group=false,molds?:Molds) {
  const count=p?quantity(p):0
  const report=p?review(p):undefined
  const box=p?boxOf(p.pieces):undefined
  const dims=box&&count?`${box.w} × ${box.d} studs`:''
  openDialog(group?'Save selection as a set':p?'Set details':'New set',`
    <form id="settings">
      <label class="field">Set name<input maxlength="80" name="name" id="set-name" value="${escape(p?.name??'Untitled set')}" type="text" required autofocus></label>
      <label class="field">Piece target<input name="target" id="target" value="${p?.target??500}" type="number" min="1" max="${maximum}" step="1" required></label>
      <div class="presets">${[250,500,1000,2500,5000].map(n=>`<button type="button" class="outline" data-target="${n}">${number(n)}</button>`).join('')}</div>
      ${check('limit','Stop adding pieces at the target',p?.limit)}
      <p>Every brick and figure component counts. You can change the target while building.</p>
      ${molds?baseControls:''}
      ${report&&count?`<div class="review">
        <h3>${icon('done',18)} ${number(count)} pieces · ${dims}</h3>
        <p>${report.groups===1?'One connected assembly':number(report.groups)+' separate assemblies'}. No detected overlaps or unsupported parts.</p>
        <p>Stud connections are checked digitally. Confirm strength, balance, and moving clearances in a test build.</p>
        ${group?'':'<button type="button" class="element" data-action="checks">View build checks '+icon('right',13)+'</button>'}
      </div>`:''}
      <div role="alert" class="error"></div>
      <div class="actions">${p?'':`<button type="button" class="element" data-action="design">${icon('idea',16)} Design with AI</button><div class="spacer"></div>`}<button type="button" class="soft" data-action="close">Cancel</button><button type="submit" class="primary">${group?'Save set':p?'Save changes':'Create set'}</button></div>
    </form>`)
  const form=$<HTMLFormElement>('#settings')
  const foundation=molds?setupBase(molds):()=>[]
  form.querySelectorAll<HTMLButtonElement>('[data-target]').forEach(button=>{
    button.onclick=()=>{$<HTMLInputElement>('#target').value=button.dataset.target!}
  })
  form.onsubmit=e=>{
    e.preventDefault()
    const fd=new FormData(form)
    const err=save(String(fd.get('name')).trim(),Number(fd.get('target')),$<UiCheckboxElement>('#limit').checked===true,foundation())
    if(err)$('#settings .error').textContent=err
    else closeDialog()
  }
  window.setTimeout(()=>document.querySelector<HTMLInputElement>('#set-name')?.select(),80)
}
export function help(){
  const shortcuts=[
    ['Orbit the set','Drag'],['Pan','Right drag'],['Zoom','Scroll'],['Focus on a part','Double-click'],
    ['Select / pan','V / H'],['Paint / pick part / erase','B / I / E'],
    ['Rotate / move / duplicate','R / M / D'],['Nudge a selected brick','Arrow keys'],['Remove a selected brick','Delete'],
    ['Select more / select all','Shift-click / ⌘ A'],['Copy / paste','⌘ C / ⌘ V'],
    ['Select supported parts above','U'],
    ['Show layers / lower / raise','X / [ / ]'],
    ['Return to selection','Esc'],['Reset view / top view','F / T'],['Light or dark theme / grid','L / G'],
    ['Undo / redo','⌘ Z / ⇧ ⌘ Z'],['Focus mode','Shift F'],['Search the library','/'],
  ]
  openDialog('Help & shortcuts',`
    <h3>Change a set</h3><p>Choose <strong>Modify with AI</strong> to describe your changes, or edit the bricks yourself. Your first change to a ready-made set saves a copy in <strong>My sets</strong>. The original stays as it is.</p>
    <h3>Start building</h3><p>Choose <strong>New set</strong> and set a piece target. Leave the table empty or start with a studded base. Pick a width, depth and color to see the plate count and price. All of these pieces count toward the target.</p>
    <p>Click a part, choose a color and click the table to place it. Press R to rotate before placing. Drag a part from the library for a single copy. Search by shape, color or element number, such as <strong>#6451128</strong> for a gray round corner.</p>
    <p>Green previews snap to the highest available studs. A red preview explains what needs to change. Select a piece to move, copy, recolor or remove it. Select a figure to customize its four components.</p>
    <p>Open the paint menu and choose <strong>Replace a color in set</strong> to preview a different palette. Only matching shapes change. Expand the list to see unavailable colors. Use <strong>Recolor matching parts</strong> on one part, or <strong>Replace color in selection</strong> on a group.</p>
    <p>Press X to see inside a set. Slide through the heights where bricks start. Higher layers are hidden, but still checked for collisions and included in your order.</p>
    <p>The button at the top right switches between the light and the dark theme. In the dark theme it is dusk around the set, and windows and transparent parts can glow. The glow is a visual effect. It adds no electrical components.</p>
    <p>Choose <strong>Miniature focus</strong> in the camera menu to soften the foreground and background. Double-click a subject to center it. Instructions stay sharp.</p>
    <p>On touchscreens, drag to orbit and use two fingers to pan or zoom. Tap a placed piece for its controls.</p>
    <h3>Plan the build</h3>
    <p>Open <strong>Build checks</strong> in the project menu. Under <strong>Structural advisories</strong>, select a row to highlight the affected pieces. Check whether each wall holds together before you add the roof. Cross long seams with a brick or plate and alternate which wall reaches each corner.</p>
    <p>Choose <strong>Build stages</strong> in the project menu to name each section of your instructions. Add a stage before you start the next section, or select bricks and move them into a stage. Keep supporting parts in the same or an earlier stage.</p>
    <p>Open <strong>Instructions</strong> and choose a numbered bag or tap a brick on the model. Tap the bag icon to gather the pieces. The guide places covered parts before a roof or overhang. Earlier layers appear pale.</p>
    <p><strong>Play step</strong> shows each part landing on its studs. Turn on <strong>One at a time</strong> for an exact row, column and height. <strong>View part</strong> shows the shape, ID and cost for this step, bag and set. Open the assembly guide for a window, figure or hinge.</p>
    <p>Check off completed steps or whole bags. Sorting a bag and building it are tracked separately in this browser. <strong>Save interactive guide</strong> creates an offline HTML copy that others can open and edit.</p>
    <p>Choose the pencil next to <strong>Play step</strong> or <strong>Isolate</strong> to select those parts in the editor. Save the selection as a new set or recolor just that group. Include its supporting parts if the selection can’t stand on its own.</p>
    <h3>Reuse a design</h3>
    <p>Choose <strong>Repeat selection</strong> in the selection toolbar to lay a floor, build a wall or copy a group in rows. For straight walls with a matching half-length brick, choose <strong>Stagger joints</strong> to bind one layer to the next.</p>
    <p>Shift-click more parts or press + in the selection panel. Include the supporting bricks. Copy and paste in any open set, or choose <strong>Save as set</strong> to keep your design. Later, open <strong>My sets</strong> and choose <strong>Insert</strong> to reuse it. Every part remains editable.</p>
    <p>Use <strong>Design with AI</strong> to describe a new set in your AI app. <strong>Modify with AI</strong> hands off a private copy that includes your edits. Your agent shares a preview link in chat. Keep it open during checks. Live drafts expire after 30 days without changes. Save a local project file to keep a backup.</p>
    <p><strong>Import a design file</strong> opens the offline design kit and the small harbor beacon example. Check the preview before inserting it.</p>
    <div class="keys">${shortcuts.map(([a,b])=>`<div><span>${a}</span><kbd>${b}</kbd></div>`).join('')}</div>
    <p>On Windows and Linux, use Ctrl in place of ⌘.</p>
    <h3>Before you order</h3>
    <p>Use <strong>Parts list</strong> to enter quantities you own. Click <strong>Estimate</strong> to see the largest expenses first. Click a number under <strong>Used</strong> to see how many go in each bag. Select a bag to jump to the first step that uses the part.</p>
    <p>Import a CSV with <strong>elementId</strong> and <strong>quantity</strong> columns, or fill out the Owned column of a downloaded checklist. The preview skips other IDs and excess quantities. Each set has its own list in this browser.</p>
    <p>In <strong>Buy bricks</strong>, choose your store and delivery country. <strong>Brick Service</strong> checks eligible part numbers, colors and quantities through the online editor. A quote does not reserve stock. <strong>Outside quote</strong> shows every piece left out and why.</p>
    <p>The online editor checks remaining element IDs at <strong>LEGO Pick a Brick</strong> for your destination. Choose a warning to see affected pieces. Listings cannot confirm quantities. Upload your CSV at LEGO and use <strong>Import LEGO issues</strong> to flag problems.</p>
    <p><strong>Compare prices</strong> shows LEGO alone and both ways to split a build between stores. <strong>Best price</strong> favors the most pieces, then the lowest checked cost including delivery and fees. Select a row to see the breakdown and any missing pieces.</p>
    <p>Choose <strong>Show in model</strong> or <strong>Try replacement</strong> to preview catalog pieces. Compare with <strong>Original</strong> before changing every use, including any you own. Recheck prices after edits.</p>
    <p><strong>Checkout preview</strong> simulates the quoted pieces only. In live mode, creating an unpaid order requires explicit confirmation. Payment happens at the supplier.</p>
    <p>The editor checks grid alignment, collisions and vertical stud support. It does not simulate weight, clutch strength, or every possible assembly sequence. Test complex structures and hinges in real bricks. Minifigure prints are illustrative. Export the LDraw model for fit review. Use the parts list for the exact order IDs.</p>
    <p>Bricks Yard is independent of the LEGO Group. The library uses selected shape and color listings from LEGO Pick a Brick and Rebrickable. Library estimates use US prices. Buy bricks checks regional prices. Review stock and quantities at the store.</p>
    <p>Shaped geometry is adapted from the LDraw.org Parts Library. <a target="_blank" rel="noopener" href="${asset('ldraw-credits.txt')}">LDraw authors & licenses</a> · <a target="_blank" rel="noopener" href="${asset('third-party.txt')}">Software credits</a></p>`,'help')
}
