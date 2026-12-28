import { parts,shade,colorNames } from '../catalog/parts.ts'
import { markets,shopping,pickABrick,checklist,brickOwl,pickFiles,priceDate, type Line } from '../build/shopping.ts'
import { inventoryLimit,matchInventory,readInventory,type Quantities } from '../build/inventory.ts'
import { brickLink,brickLinkUpload,brickLinkPage,brickLinkHelp,wanted } from '../build/wanted.ts'
import { pref } from '../project/store.ts'
import type { Project } from '../project/format.ts'
import { download,filename } from '../project/transfer.ts'
import { $,closeDialog,escape,money,number,openDialog,search,picture } from './controls.ts'
import { icon } from './icons.ts'
import { uses } from './uses.ts'

const key=(p:Project)=>'owned.'+p.id
function load(p:Project){
  const res:Record<string,number>={}
  try{
    const data=JSON.parse(pref.get(key(p))??'{}')
    for(const [id,n] of Object.entries(data))if(parts.has(id)&&typeof n==='number'&&Number.isSafeInteger(n)&&n>0)res[id]=n
  }catch{/* An empty collection is fine. */}
  return res
}
export function net(p:Project){return shopping(p,load(p))}
export function orders(p:Project,onChange:()=>void,locate:(id:number)=>void,initial=''){
  let owned=load(p)
  let current=shopping(p,owned)
  let market=pref.get('country')??'en-us'
  if(!markets.some(m=>m[0]===market))market='en-us'
  const code=filename(p)
  const headings=['Part & element ID','Used','Owned','Need','Estimate']
  const columns=['name','count','owned','need','cost'] as const
  let sort:typeof columns[number]='count',desc=true
  function compare(a:Line,b:Line){
    const delta=sort==='name'?a.part.name.localeCompare(b.part.name):
      sort==='cost'?a.need*a.part.cents-b.need*b.part.cents:a[sort]-b[sort]
    return (desc?-delta:delta)||a.part.id.localeCompare(b.part.id)
  }
  openDialog('Parts list',`<div class="summary"></div>
    <div class="order-main">
      <div class="order-table">
        <div class="table-tools">${search('find-part','Search name, color or ID')}
          <label class="check"><input type="checkbox" id="needed"> Still needed</label></div>
        <div class="headings line">${columns.map((c,n)=>`<button type="button" data-orderby="${c}">${headings[n]}</button>`).join('')}</div>
        <div id="rows" class="scroller"></div>
      </div>
      <aside class="buy">
        <div id="incoming" aria-live="polite" hidden></div>
        <div id="purchase">
        <h3>Order your bricks</h3>
        <p>Enter what you own. Shopping files include only the rest.</p>
        <input type="file" id="collection-file" accept=".csv,text/csv" hidden>
        <button id="collection" type="button" class="action outline">${icon('upload',15)} Import owned CSV</button>
        <div id="adjustment" aria-live="polite"></div>
        <label class="field">Supplier<select id="supplier">
          <option value="lego">LEGO Pick a Brick</option><option value="bricklink">BrickLink</option><option value="owl">Brick Owl</option>
        </select></label>
        <label id="market-field" class="field">Store region<select id="market">${markets.map(([val,name])=>`<option value="${val}" ${market===val?'selected':''}>${name}</option>`).join('')}</select></label>
        <label id="condition-field" class="field" hidden>Condition<select id="condition"><option value="new">New only</option><option value="either">New or used</option></select></label>
        <div id="batches"></div>
        <a class="action outline" id="source" target="_blank" rel="noopener"></a>
        <div id="order-note"></div>
        <button id="checklist" type="button" class="text-btn">${icon('export',15)} Full checklist CSV</button>
        <p class="footnote">LEGO US estimates from ${priceDate}. Check accepted quantities, prices, fees and shipping at the store. Regional availability varies.</p>
        </div>
      </aside>
    </div>`,'order')
  const rows=$('#rows')
  const missing=$<HTMLInputElement>('#needed')
  const term=$<HTMLInputElement>('#find-part')
  let expanded=current.rows.some(l=>l.part.id===initial)?initial:''
  if(expanded)term.value='#'+expanded
  const supplier=$<HTMLSelectElement>('#supplier')
  const condition=$<HTMLSelectElement>('#condition')
  const source=$<HTMLAnchorElement>('#source')
  const sorting=columns.map(c=>$<HTMLButtonElement>('[data-orderby='+c+']'))
  function sortLabels(){
    for(const [n,button] of sorting.entries()){
      const active=columns[n]===sort
      button.dataset.direction=active?desc?'down':'up':''
      const label='Sort by '+headings[n]+(active?(desc?', currently descending':', currently ascending'):'')
      button.setAttribute('aria-label',label)
      button.title=label
    }
  }
  for(const [n,button] of sorting.entries())button.onclick=()=>{
    desc=sort===columns[n]?!desc:columns[n]!=='name'
    sort=columns[n]
    sortLabels()
    draw()
    rows.scrollTop=0
  }
  sortLabels()
  let variants=false
  const wantedList=()=>wanted(current,condition.value==='new'?'new':'either')
  function handoff(){
    const bl=supplier.value==='bricklink',owl=supplier.value==='owl'
    $('#market-field').hidden=owl||bl
    $('#condition-field').hidden=!bl
    source.href=bl?brickLinkUpload:owl?brickOwl:pickABrick(market)
    source.innerHTML=(bl?'Open Wanted List':owl?'Compare at Brick Owl':market?'Open Pick a Brick':'Choose LEGO region')+' '+icon('open',15)
    const box=$('#batches'),hint=$('#order-note')
    if(!current.needed){
      box.innerHTML='<strong>Nothing left to buy</strong>'
      hint.replaceChildren()
      source.hidden=true
      return
    }
    source.hidden=false
    if(bl){
      const {review}=wantedList()
      box.innerHTML=`<button type="button" class="primary" data-wanted="copy">${icon('copy',16)} Copy XML</button>
        <button type="button" class="text-btn" data-wanted="save">${icon('export',16)} Download XML</button>`
      hint.innerHTML=`<p>Paste into <a target="_blank" rel="noopener" href="${brickLinkHelp}">Upload BrickLink XML format</a>. Review the item matches before adding.</p>
        ${review.length?`<button type="button" id="variants" aria-pressed="${variants}">${variants?'Show all parts':`Check ${review.length} ${review.length===1?'variant':'variants'}`} ${icon('right',13)}</button><p class="variant-note">These marketplace codes can cover several versions.</p>`:''}`
      if(review.length)$('#variants').onclick=()=>{
        variants=!variants
        term.value=''
        handoff()
        draw()
        if(variants)rows.scrollIntoView({block:'nearest'})
      }
    }else{
      const n=pickFiles(current).length
      box.innerHTML=Array.from({length:n},(_,idx)=>
        `<button type="button" class="primary" data-file="${idx}">${icon('export',16)} Download CSV${n>1?` ${idx+1} of ${n}`:''}</button>`).join('')
      hint.innerHTML=`<p>${owl?'Upload the CSV to compare new parts across Brick Owl stores.':'Use Upload list at Pick a Brick. Review the quantities it accepts.'}
        ${n>1?'Check each batch separately. The seller may limit quantities or require separate orders.':''}</p>`
    }
  }
  const inventory=()=>{
    $('.summary').innerHTML=`<span><b>${number(current.count)}</b> pieces</span><span><b>${current.rows.length}</b> unique elements</span>
      <span><b>${number(current.needed)}</b> needed</span><span><b>${money(current.balance)}</b> est. USD</span>`
    if(!current.rows.some(l=>l.need&&brickLink(l.part).check))variants=false
    handoff()
  }
  function line(l:Line) {
    const {part:a}=l
    const label=a.name+' · '+shade(a.color)
    const image=picture(a.id)
    const bl=supplier.value==='bricklink'?brickLink(a):undefined
    const name=bl?bl.name:colorNames(a.color)
    return `<div class="line" data-eid="${a.id}">
      <div class="identity">
        <button class="find-piece" aria-label="Find ${escape(label)} in the set" title="Find in model" data-locate="${l.owner}">${image}</button>
        <div><strong>${escape(a.name)}</strong><small title="${escape(name)}">${escape(name)}</small>
          <a target="_blank" rel="noopener" href="${bl?brickLinkPage(a):pickABrick(market,a.id)}">#${a.id}${bl?' · BL '+bl.code+' / '+bl.color:''} ${icon('open',11)}</a></div>
      </div><button type="button" class="used" data-allocation="${a.id}" aria-expanded="${expanded===a.id}"
        aria-label="Find ${l.count} uses of ${a.id} in instructions" title="Split by bag and find in instructions">${l.count}</button>
      <input type="number" min="0" max="${l.count}" step="1" value="${l.owned}" data-owned="${a.id}" aria-label="Owned ${a.id}">
      <span class="need">${l.need}</span><b>${money(l.need*a.cents)}</b></div>
      ${expanded===a.id?uses(p,a.id):''}`
  }
  function draw(){
    const normalize=(s:string)=>s.toLowerCase().replaceAll('grey','gray')
    const s=normalize(term.value.trim()).replace(/^#/,'').replace(/\s*x\s*(?=\d)/g,' × ')
    rows.innerHTML=current.rows.filter(({part:a,need})=>(!missing.checked||need>0)&&(!variants||need&&brickLink(a).check)&&
      normalize(a.name+' '+a.id+' '+a.design+' '+colorNames(a.color)+' '+brickLink(a).code).includes(s)
    ).sort(compare).map(line).join('')||'<div class="empty">No matching parts</div>'
  }
  const file=$<HTMLInputElement>('#collection-file')
  const adjustment=$('#adjustment')
  const incoming=$('#incoming'),purchase=$('#purchase')
  const collection=$('#collection')
  function apply(next:Quantities){
    owned=next
    current=shopping(p,owned)
    pref.set(key(p),JSON.stringify(owned))
    adjustment.replaceChildren()
    inventory()
    draw()
    onChange()
  }
  function preview(active:boolean){
    incoming.hidden=!active
    purchase.hidden=active
    rows.inert=active
    if(!active)collection.focus()
    else incoming.scrollIntoView({block:'nearest'})
  }
  collection.onclick=()=>file.click()
  file.onchange=async()=>{
    const csv=file.files?.[0]
    if(!csv)return
    file.value=''
    try{
      if(csv.size>inventoryLimit)throw Error('Use a CSV smaller than 5 MB.')
      const amounts=readInventory(await csv.text())
      if(!incoming.isConnected)return
      incoming.innerHTML=`<h3>Review owned bricks</h3><p class="filename">${escape(csv.name)}</p>
        <label class="field">Owned quantities<select id="import-mode">
          <option value="add">Add to existing</option><option value="replace">Replace all in this set</option>
        </select></label><div id="match-count"></div>
        <button type="button" class="primary" id="apply-collection">Apply quantities</button>
        <button type="button" class="text-btn" id="cancel-collection">Cancel</button>`
      const mode=$<HTMLSelectElement>('#import-mode')
      const accept=$<HTMLButtonElement>('#apply-collection')
      function estimate(){
        const replace=mode.value==='replace'
        const {next,matched,ignored,surplus,covered,balance}=matchInventory(current,owned,amounts,replace)
        const left=current.count-covered
        $('#match-count').innerHTML=`<p>${number(matched)} matching IDs · ${number(ignored)} skipped<br>${number(surplus)} surplus pieces ignored</p>
          ${matched?`<p>${replace?'This clears quantities for any IDs missing from the file.':'Quantities will be added to what you already entered.'}</p>
          <p>After import<br><b>${number(covered)} owned · ${number(left)} needed</b><br>Estimated total <b>${money(balance)}</b></p>`:
          '<p>No matching element IDs in this set. Your quantities will stay the same.</p>'}`
        accept.disabled=!matched
        accept.onclick=()=>{
          const before=owned
          apply(next)
          adjustment.innerHTML=`<span>Quantities updated</span><button type="button" id="undo-collection">Undo</button>`
          $('#undo-collection').onclick=()=>{apply(before);collection.focus()}
          preview(false)
        }
      }
      mode.onchange=estimate
      $('#cancel-collection').onclick=()=>preview(false)
      estimate()
      preview(true)
      mode.focus()
    }catch(error){
      incoming.innerHTML=`<h3>Check your CSV</h3><p>${escape(error instanceof Error?error.message:'Unable to open the file.')}</p>
        <p>Your quantities haven’t changed.</p><button class="action outline" id="dismiss-import">Back to parts list</button>`
      preview(true)
      const close=$('#dismiss-import')
      close.onclick=()=>preview(false)
      close.focus()
    }
  }
  rows.oninput=e=>{
    const input=e.target as HTMLInputElement
    const id=input.dataset.owned!
    if(!id)return
    adjustment.replaceChildren()
    const row=input.closest<HTMLElement>('.line')!
    const n=Math.max(0,Math.min(Math.floor(Number(input.value)||0),Number(input.max)))
    owned[id]=n
    current=shopping(p,owned)
    const l=current.rows.find(l=>l.part.id===id)!
    $('.need',row).textContent=String(l.need)
    $('b',row).textContent=money(l.need*l.part.cents)
    pref.set(key(p),JSON.stringify(owned))
    inventory()
    onChange()
  }
  rows.onchange=e=>{
    const field=e.target as HTMLInputElement
    if(field.dataset.owned)field.value=String(owned[field.dataset.owned]??0)
    if(missing.checked||supplier.value==='bricklink'||!['count','name'].includes(sort))draw()
  }
  rows.onclick=e=>{
    const btn=(e.target as Element).closest<HTMLElement>('[data-allocation]')
    if(btn){
      const id=btn.dataset.allocation!
      expanded=expanded===id?'':id
      draw()
      const anchor=$('[data-allocation="'+id+'"]',rows)
      anchor.focus({preventScroll:true})
      const group=anchor.closest('.line')!.nextElementSibling
      if(expanded&&group&&group.clientHeight<rows.clientHeight-70)group.scrollIntoView({block:'nearest'})
      anchor.scrollIntoView({block:'nearest'})
      return
    }
    const target=(e.target as Element).closest<HTMLElement>('[data-locate]')
    if(target){closeDialog();locate(Number(target.dataset.locate))}
  }
  $('#batches').onclick=async e=>{
    const method=(e.target as Element).closest<HTMLElement>('[data-wanted]')?.dataset.wanted
    if(method){
      const {xml}=wantedList()
      const save=()=>download(xml,code+'-bricklink.xml','application/xml')
      if(method==='save')save()
      else{
        const button=$('[data-wanted=copy]')
        try{
          await navigator.clipboard.writeText(xml)
          button.innerHTML=icon('done',16)+' Copied'
        }catch{
          save()
          button.textContent='XML downloaded'
        }
      }
      return
    }
    const button=(e.target as Element).closest<HTMLElement>('[data-file]')
    if(!button)return
    const idx=Number(button.dataset.file),files=pickFiles(current)
    download(files[idx],code+'-pick-a-brick'+(files.length>1?'-'+(idx+1):'')+'.csv','text/csv')
  }
  $('#market').onchange=e=>{
    market=(e.target as HTMLSelectElement).value
    pref.set('country',market)
    handoff()
    draw()
  }
  supplier.onchange=()=>{
    variants=false
    handoff()
    draw()
  }
  condition.onchange=handoff
  $('#checklist').onclick=()=>download(checklist(current),code+'-checklist.csv','text/csv')
  term.oninput=draw
  missing.onchange=draw
  inventory()
  draw()
}
