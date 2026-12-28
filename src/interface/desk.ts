import { item,shade } from '../catalog/parts.ts'
import { collect,position } from '../build/selection.ts'
import { placementList } from '../build/locations.ts'
import { ldraw } from '../project/ldraw.ts'
import { Draft,quantity,area } from '../project/draft.ts'
import { blank,newId,designFormat,type Project,type LightLevel } from '../project/format.ts'
import { Projects,pref } from '../project/store.ts'
import { parse,exportProject,download,filename } from '../project/transfer.ts'
import { makePortable } from '../project/portable.ts'
import type { Stage } from '../render/stage.ts'
import type { View } from '../render/navigation.ts'
import { alderwick } from '../sets/alderwick.ts'
import { porto } from '../sets/porto.ts'
import { arnavutkoy } from '../sets/arnavutkoy.ts'
import { designWithAI } from '../start/design.ts'
import { Library,paintOptions } from './library.ts'
import { Builder,isTool } from './builder.ts'
import { Guide } from './guide.ts'
import { printGuide } from './booklet.ts'
import { stages } from './stages.ts'
import { pattern } from './repeat.ts'
import { palette } from './palette.ts'
import { Layers } from './layers.ts'
import { checks } from './checks.ts'
import { examine } from './examine.ts'
import { icon,type Icon } from './icons.ts'
import { cube } from './cube.ts'
import { $,closeDialog,dialogOpen,escape,money,number,openDialog,row,tips } from './controls.ts'
import { help,projectMenu,settings } from './projects.ts'
import { projects } from './collection.ts'
import { net,orders } from './order.ts'

const levels=['day','studio','dusk'] as const
const lighting:Record<LightLevel,[string,Icon]>={day:['Daylight','sun'],studio:['Studio','lamp'],dusk:['Dusk','moon']}
const compact=matchMedia('(max-width: 760px)')
const showCheck=(active:boolean)=>active?icon('done',16):''
export class Desk {
  private stage:Stage
  private store:Projects
  private editor:Builder
  private layers:Layers
  private lib=new Library()
  private lighting:LightLevel='day'
  private grid=true
  private menu=$('#popup')
  private lastMenu=''
  private guide?:Guide
  private priorLight:LightLevel='day'
  private toastTimer=0
  private bridge=false
  private focusMode=false
  private savingPhoto=false
  private savingGuide=false
  private prevOpen=true
  private exploring=false
  private launched=false
  private tourIndex=-1
  constructor(model:Project,stage:Stage,store:Projects) {
    this.stage=stage
    this.store=store
    this.editor=new Builder(new Draft(model,this.changed),stage,this.lib,this.notify,()=>this.updateBridge())
    this.layers=new Layers(this.editor)
    this.layers.changed=()=>this.updateBridge()
    $('#drawer').hidden=compact.matches
    compact.addEventListener('change',()=>{$('#drawer').hidden=compact.matches||!!this.guide||this.exploring})
    this.events()
    this.stage.changed=()=>{
      $('#zoom').textContent=stage.nav.zoom+'%'
      $('#cube').innerHTML=cube(stage.nav)
    }
    this.open(model)
    this.setGrid(pref.get('grid')!=='off')
    const label=levels.find(s=>s===pref.get('lighting'))
    if(label)this.light(label)
    this.stage.miniature=pref.get('miniature')==='on'
    this.stage.request()
    if(store.recovery.length)this.notify('A saved set needs review. Download it from My sets.')
    else if(store.upgraded.has(model.id))this.notify('Village paving updated for minifigure foot clearance.')
    tips()
  }
  get draft(){return this.editor.draft}
  private previewLink=()=>{
    const url=new URL(location.href)
    if(!url.hash.startsWith('#design='))return false
    const hash=url.hash
    url.hash=''
    try{history.replaceState(null,'',url)}catch{/* Some local file viewers restrict URL changes. */}
    void this.propose(undefined,hash)
    return true
  }
  private async propose(data?:unknown,hash?:string){
    const field=document.querySelector<HTMLInputElement>('#settings #target')
    const target=field?.validity.valid&&dialogOpen()?field.valueAsNumber:this.draft.model.target
    try{
      const {assist}=await import('./assist.ts')
      await assist({
        materials:this.stage.molds,target,data,hash,
        blocked:p=>this.draft.limitError(quantity(p),area(p.pieces)),
        open:p=>this.open(p),
        insert:p=>this.insert(p)
      })
    }catch(error){
      console.warn(error)
      this.notify('Unable to open the design preview. Try reloading the workbench.')
    }
  }
  private insert(p:Project){
    closeDialog()
    if(this.guide)this.instructions()
    if(this.exploring)this.mode(false)
    if(compact.matches)$('#drawer').hidden=true
    this.editor.paste(collect(p.pieces,p.name))
  }
  startAt(params:URLSearchParams){
    this.launched=true
    if(this.previewLink())return
    if(this.draft.count&&!params.has('edit')&&!params.has('place')&&(params.has('sample')||params.has('set')))this.mode(true)
    else if(params.has('sample')||params.has('set'))this.route()
    if(params.has('assist'))return this.action('assist',$('#title'))
    const level=levels.find(l=>l===params.get('light'))
    if(level)this.light(level,false)
    if(params.has('new'))return this.action('new',$('#title'))
    if(params.has('sets'))return this.action('open',$('#title'))
    const view=params.get('view')
    if(view==='top')this.stage.fit('top')
    else if(view){
      const saved=this.draft.model.shots?.find(s=>s.name.toLowerCase().replace(/\s+/g,'-')===view)
      if(saved)this.stage.nav.go(saved)
    }
    if((params.has('instructions')||params.has('bag'))&&this.draft.count){
      this.instructions()
      const step=Number(params.get('instructions'))
      const bag=Number(params.get('bag')),local=Number(params.get('step'))
      if(Number.isInteger(bag)&&bag>0)this.guide?.openBag(bag-1,Number.isInteger(local)?local-1:0)
      else if(Number.isInteger(step)&&step>0)this.guide?.show(step-1)
    }else if(params.has('parts'))orders(this.draft.model,()=>this.details(),id=>this.locate(id),params.get('parts')!)
    else if(params.has('place')){
      const id=params.get('place')!
      try{
        const def=item(id)
        this.editor.part(def.id)
        if(compact.matches)$('#drawer').hidden=true
      }catch{this.notify('Choose an element from the parts library.')}
    }
    if(params.has('part')&&!params.has('parts')){
      const id=params.get('part')!
      try{this.showPart(item(id).id)}
      catch{this.notify('Choose an element from the parts library.')}
    }
  }
  private showPart(id:string){
    void examine(this.stage.molds,id,this.draft.model,this.guide?.currentParts)
  }
  private notify=(message:string)=>{
    const el=$('#toast')
    clearTimeout(this.toastTimer)
    el.textContent=message
    el.hidden=false
    this.toastTimer=window.setTimeout(()=>{el.hidden=true},2700)
  }
  private route(){
    if(!this.launched||location.protocol==='file:'||location.hash.startsWith('#design='))return
    const url=new URL(location.href)
    if(this.exploring&&url.searchParams.has('sample')&&!this.draft.model.revision)return
    url.searchParams.delete('sample')
    url.searchParams.set('set',this.draft.model.id)
    if(this.exploring)url.searchParams.delete('edit')
    else url.searchParams.set('edit','')
    history.replaceState(null,'',url)
  }
  private mode(explore:boolean){
    if(this.guide)this.instructions()
    const b=this.editor
    this.closeMenu()
    this.layers.close(false)
    b.choose()
    this.exploring=explore
    b.disabled=explore
    $('#app').classList.toggle('exploring',explore)
    $('#drawer').hidden=explore||compact.matches
    this.stage.grid(explore?0:Number(this.grid))
    this.stage.hover(0)
    const button=$('#mode')
    button.innerHTML=explore?icon('edit',17)+'<span>Edit</span>':icon('orbit',18)+'<span>Explore</span>'
    button.setAttribute('aria-label',explore?'Edit set':'Explore set')
    this.tourIndex=-1
    this.tour()
    if(!this.stage.nav.touched)this.stage.fit()
    this.route()
  }
  private tour(delta=0){
    const views=this.draft.model.shots??[],host=$('#tour')
    host.hidden=!this.exploring||!views.length
    if(host.hidden)return
    if(delta)this.tourIndex=(this.tourIndex+delta+views.length+2)%(views.length+1)-1
    const shot=views[this.tourIndex]
    host.innerHTML=`<button class="icon" data-action="tour-prev" aria-label="Previous view">${icon('left',17)}</button>
      <button data-action="views" class="tour-name">${escape(shot?.name??'Overview')}</button>
      <button class="icon" data-action="tour-next" aria-label="Next view">${icon('right',17)}</button>`
    if(delta)shot?this.stage.nav.go(shot):this.stage.fit()
  }
  private open(p:Project,explore=false) {
    this.closeMenu()
    if(dialogOpen())closeDialog()
    if(this.guide)this.instructions()
    this.stage.resetBridge()
    this.layers.close(false)
    this.editor.draft=new Draft(p,this.changed)
    this.layers.reconcile()
    this.editor.choose()
    this.lib.clear()
    this.stage.show(p.pieces)
    this.stage.fit()
    if(!this.store.find(p.id))this.save(p)
    else {this.store.use(p.id);this.saved()}
    this.details()
    if(this.launched){
      const url=new URL(location.href)
      url.searchParams.delete('sample')
      if(location.protocol!=='file:')history.replaceState(null,'',url)
      this.mode(explore&&!!p.pieces.length)
    }
  }
  private saved(){
    $('#status').innerHTML=this.store.canSave?`${icon('cloud',18)}<span>Saved</span>`:`${icon('save',17)}<span>Download to save</span>`
    $('#status').title=this.store.canSave?'Saved in this browser':'Local storage unavailable. Download a project file to keep a copy.'
  }
  private save(p:Project) {
    $('#status').textContent='Saving…'
    this.store.keep(p).then(()=>{if(p===this.draft.model)this.saved()})
  }
  private changed=(model:Project)=>{
    this.layers.reconcile()
    this.stage.show(this.editor.visible)
    this.editor.inspect()
    this.save(model)
    if(this.exploring)this.route()
    this.details()
  }
  private details(){
    const model=this.draft.model
    const order=net(model)
    $('#name').textContent=model.name
    document.title=model.name+' · Bricks Yard'
    $<HTMLButtonElement>('#mode').disabled=!this.draft.count
    const count=number(order.count)
    const target=number(model.target)
    const remaining=order.needed!==order.count
    $('#meter').innerHTML=`<span class="odometer">${icon('brick',21)}</span>
      <span class="stats"><strong>${count}</strong> <span class="mini goal${order.count>model.target?' warn':''}">/ ${target}</span>
      <span>${order.count===1?'piece':'pieces'}</span></span>
      <div class="rule"></div><span class="stats"><strong>${money(order.balance)}</strong> <span class="mini">${remaining?'to buy':'est.'}</span></span>
      ${icon('tune',16)}`
    $('#meter').dataset.tip=`Target ${target} pieces · Set details`
    $<HTMLButtonElement>('[data-action=undo]').disabled=!this.draft.undoable
    $<HTMLButtonElement>('[data-action=redo]').disabled=!this.draft.redoable
    $<HTMLButtonElement>('.guide-button').disabled=!order.count
    this.bridge=model.pieces.some(p=>item(p.item).kind==='bridge')
    this.updateBridge()
  }
  private updateBridge(){
    const bridge=$('#bridge'),up=this.stage.raised
    bridge.hidden=!this.bridge||!!this.guide||(!$('#editor').hidden&&this.editor.active?.item!=='drawbridge')||
      this.layers.active&&!this.editor.visible.some(p=>p.item==='drawbridge')
    bridge.innerHTML=icon('bridge',18)+(up?'Lower bridge':'Raise bridge')
    bridge.setAttribute('aria-pressed',String(up))
  }
  private setGrid(flag:boolean){
    this.grid=flag
    pref.set('grid',flag?'on':'off')
    $('[data-action=grid]').setAttribute('aria-pressed',String(flag))
    this.stage.grid(flag?1:0)
  }
  private light(level:LightLevel,remember=!this.guide){
    this.lighting=level
    if(remember)pref.set('lighting',level)
    this.stage.lightAt(level)
    $('[data-action=light]').innerHTML=icon(lighting[level][1],19)
  }
  private instructions(){
    if(!this.draft.count)return
    const showing=!this.guide
    this.layers.close(false)
    this.editor.choose()
    this.editor.disabled=showing||this.exploring
    $('#tools').hidden=showing
    $('#meter').hidden=showing
    $('.top-left').hidden=showing
    $('#app').classList.toggle('guided',showing)
    if(showing){
      this.prevOpen=!$('#drawer').hidden
      $('#drawer').hidden=true
      this.stage.resetBridge()
      this.priorLight=this.lighting
      this.light('studio',false)
      this.stage.fit()
      this.guide=new Guide(this.draft.model,this.stage)
    }else{
      this.guide!.close()
      this.guide=undefined
      this.light(this.priorLight,false)
      $('#drawer').hidden=compact.matches||!this.prevOpen||this.exploring
    }
    this.updateBridge()
  }
  private full(){
    this.focusMode=!this.focusMode
    $('#app').classList.toggle('focus',this.focusMode)
    const b=$('[data-action=full]')
    b.innerHTML=icon(this.focusMode?'shrink':'full',17)
    b.dataset.tip=this.focusMode?'Leave focus mode (Esc)':'Focus mode (Shift F)'
    b.setAttribute('aria-pressed',String(this.focusMode))
  }
  private closeMenu(){
    this.menu.hidden=true
    this.lastMenu=''
    $('#title').setAttribute('aria-expanded','false')
  }
  private popup(name:string,el:HTMLElement,body:string) {
    const active=this.lastMenu===name
    this.closeMenu()
    if(active)return
    const popup=this.menu
    this.lastMenu=name
    if(name==='files')$('#title').setAttribute('aria-expanded','true')
    popup.innerHTML=body
    popup.hidden=false
    const r=el.getBoundingClientRect()
    const width=popup.offsetWidth,height=popup.offsetHeight
    const alignRight=(name==='views'||name==='light')
    const left=alignRight?r.right-width:r.left
    const top=r.bottom+height+15>innerHeight&&r.top>height+14?r.top-height-7:r.bottom+7
    popup.style.left=Math.max(9,Math.min(innerWidth-width-10,left))+'px'
    popup.style.top=Math.max(8,Math.min(innerHeight-height-8,top))+'px'
  }
  private viewOptions(){
    const shots=this.draft.model.shots??[]
    const bookmarks=shots.map(({name},n)=>row('shot-'+n,name,'photo')).join('')
    return row('home','Home view','home','<kbd>F</kbd>')+row('top','Top view','grid','<kbd>T</kbd>')+
      row('fit','Fit to view','overview')+(bookmarks?'<hr>'+bookmarks:'')+
      (this.guide?'':'<hr>'+row('save-view','Save current view','add')+(bookmarks?row('views-manage','Edit views','edit'):''))
  }

  private bookmarks(add=false) {
    const shots=[...(this.draft.model.shots??[])]
    if(add){
      if(shots.length>=15){this.notify('Remove a view first. You can save up to 15.');return}
      shots.push(this.stage.nav.save('View '+(shots.length+1)))
    }
    const form=()=>{
      openDialog(add?'Save current view':'Edit views',`<form id="camera-form">${shots.map(({name},n)=>{
        if(add&&n!==shots.length-1)return ''
        return `<div class="rename"><input type="text" aria-label="View name" maxlength="50" data-n="${n}" value="${escape(name)}" required>
          ${add?'':`<button type="button" class="icon" aria-label="Remove view" data-delete="${n}">${icon('delete',18)}</button>`}
        </div>`
      }).join('')||'<p>This set has no saved views.</p>'}
      <div class="actions"><button type="button" class="soft" data-action="close">Cancel</button><button type="submit" class="primary">Save</button></div></form>`)
      const current=$<HTMLFormElement>('#camera-form')
      const capture=()=>current.querySelectorAll<HTMLInputElement>('input').forEach(el=>{
        const i=Number(el.dataset.n)
        shots[i]={...shots[i],name:el.value.trim()||'View '+(i+1)}
      })
      current.onsubmit=e=>{e.preventDefault();capture();this.draft.bookmarks(shots);closeDialog()}
      current.querySelectorAll<HTMLButtonElement>('[data-delete]').forEach(el=>el.onclick=()=>{
        capture()
        shots.splice(Number(el.dataset.delete),1)
        form()
      })
    }
    form()
  }
  private locate(id:number){
    const piece=this.draft.find(id)
    if(!piece)return
    if(this.guide)this.instructions()
    if(this.exploring)this.mode(false)
    this.layers.close()
    this.editor.choose('select',piece)
    this.stage.focus(piece)
  }
  private action(key:string,el:HTMLElement){
    const b=this.editor,lib=this.lib,stage=this.stage,d=this.draft,model=d.model
    const popup=(body:string)=>this.popup(key,el,body)
    if(key==='files')return popup(projectMenu(!!b.clipboard))
    if(key==='category')return popup(lib.categories())
    if(key==='filter')return popup(lib.options())
    if(key==='light')return popup(levels.map(v=>row('light-'+v,...lighting[v],showCheck(this.lighting===v))).join('')+
      (this.guide?'':'<hr>'+row('miniature','Miniature focus','target',showCheck(stage.miniature))))
    if(key==='views')return popup(this.viewOptions())
    if(key==='paint'||key==='choose-paint'){
      if(key==='paint')b.choose('paint')
      return popup(paintOptions(b.color)+(d.count?'<hr>'+row('replace-all','Replace a color in set','paint'):''))
    }
    this.closeMenu()
    if(isTool(key)){b.choose(key);return}
    if(key.startsWith('shot-')){
      this.tourIndex=Number(key.slice(5))
      this.tour()
      const shot=model.shots?.[this.tourIndex]
      if(shot)stage.nav.go(shot)
      return
    }
    if(key.startsWith('light-'))return this.light(key.slice(6) as LightLevel)
    switch(key){
      case 'landing':if(location.protocol==='file:')this.action('files',$('#title'));else location.assign('./');break
      case 'design':designWithAI();break
      case 'modify':designWithAI(d.count?model:undefined,model.target);break
      case 'mode':this.mode(!this.exploring);break
      case 'tour-next':this.tour(1);break
      case 'tour-prev':this.tour(-1);break
      case 'home':this.tourIndex=-1;this.tour();stage.fit();break
      case 'fit':stage.fit('current');break
      case 'top':stage.fit('top');break
      case 'in':stage.nav.magnify(1.23);break
      case 'out':stage.nav.magnify(1/1.23);break
      case 'grid':this.setGrid(!this.grid);break
      case 'miniature':stage.miniature=!stage.miniature;pref.set('miniature',stage.miniature?'on':'off');stage.request();break
      case 'layers':this.layers.toggle();this.updateBridge();break
      case 'layer-down':this.layers.shift(-1);this.updateBridge();break
      case 'layer-up':this.layers.shift(1);this.updateBridge();break
      case 'full':this.full();break
      case 'bridge':stage.toggleBridge();this.updateBridge();break
      case 'save-view':this.bookmarks(true);break
      case 'views-manage':this.bookmarks();break
      case 'undo':case 'redo':b.choose();d[key]();break
      case 'drawer':$('#drawer').hidden=!$('#drawer').hidden;break
      case 'clear':lib.clear();break
      case 'rotate':b.rotate();break
      case 'inspect':if(b.active)stage.nav.fit(b.selected,'current',true);break
      case 'multi':b.adding=!b.adding;b.inspect();break
      case 'supported':b.above();break
      case 'all':b.selectAll();break
      case 'clone':b.duplicate();break
      case 'repeat':if(b.active&&b.tool==='select')pattern(b);break
      case 'replace-all':palette(b);break
      case 'replace-color':if(b.active&&b.tool==='select')palette(b,b.multiple?'selection':'matching');break
      case 'copy':b.copy();break
      case 'paste':if(this.guide)this.instructions();if(this.exploring)this.mode(false);b.paste();if(compact.matches)$('#drawer').hidden=true;break
      case 'save-selection':{
        const g=b.collect()
        if(!g)return
        const p=blank('New assembly',g.count)
        p.pieces=position(g,-Math.floor(g.width/2),-Math.floor(g.depth/2),0)
          .map((q,i)=>({...q,id:i+1,stage:0}))
        settings(p,(name,target,limit)=>{
          if(!name)return 'Give this set a name'
          if(limit&&target<g.count)return 'Raise the limit to include every piece.'
          this.store.keep({...p,name,target,limit}).then(()=>{
            this.notify(this.store.canSave?'Saved in My sets':'Kept in this tab only. Download a copy from My sets.')
          })
          this.store.use(model.id)
          return ''
        },true)
        break
      }
      case 'move':if(b.active)b.startMove(b.active);break
      case 'remove':b.remove();break
      case 'deselect':b.choose();break
      case 'edit-section':{
        if(!this.guide)break
        const parts=this.guide.editing(el.dataset.bagIndex===undefined?undefined:Number(el.dataset.bagIndex))
        if(!parts.length)break
        this.instructions()
        if(this.exploring)this.mode(false)
        b.highlight(new Set(parts.map(p=>p.id)))
        break
      }
      case 'guide':this.instructions();break
      case 'prev':this.guide?.advance(-1);break
      case 'next':this.guide?.advance(1);break
      case 'order':orders(model,()=>this.details(),id=>this.locate(id));break
      case 'start':case 'new':settings(undefined,(name,target,limit,pieces)=>{
        if(!name)return 'Give this set a name'
        if(limit&&pieces.length>target)return 'This base needs '+pieces.length+' plates. Raise the target or reduce the base.'
        const p=blank(name,target)
        p.limit=limit
        if(pieces.length){
          p.pieces=pieces
          p.stages.unshift('Base')
        }
        this.open(p)
        if(compact.matches)$('#drawer').hidden=!!pieces.length
        return ''
      },false,stage.molds);break
      case 'settings':settings(model,(name,target,limit)=>d.settings(name,target,limit));break
      case 'stages':
        if(this.guide)this.instructions()
        stages(d,b.selected)
        break
      case 'checks':checks(model,ids=>{
        if(this.guide)this.instructions()
        if(this.exploring)this.mode(false)
        this.layers.close()
        if(compact.matches)$('#drawer').hidden=true
        b.highlight(ids)
      });break
      case 'example':this.open(alderwick(),true);break
      case 'village':this.open(porto(),true);break
      case 'houses':this.open(arnavutkoy(),true);break
      case 'assist':void this.propose();break
      case 'copy-set':this.open({...model,id:newId(),name:model.name.slice(0,73)+' copy',revision:0});break
      case 'sets':case 'open':projects(this.store,model,stage.molds);break
      case 'import':closeDialog();$('#file').click();break
      case 'export':exportProject(model);break
      case 'portable':{
        if(!model.pieces.length){this.notify('Add a brick to start your guide.');return}
        if(this.savingGuide)break
        this.savingGuide=true
        this.notify('Preparing your offline guide…')
        makePortable(model).then(html=>{
          download(html,filename(model)+'-interactive.html','text/html;charset=utf-8')
          this.notify('Open the HTML file in a browser to build offline.')
        }).catch(e=>this.notify(e instanceof Error?e.message:'Could not prepare this guide.'))
          .finally(()=>{this.savingGuide=false})
        break
      }
      case 'ldraw':download(ldraw(model),filename(model)+'.ldr');break
      case 'plan':download(placementList(model),filename(model)+'-placements.csv','text/csv');break
      case 'booklet':printGuide(model,stage.molds,this.notify,this.guide?this.guide.index+1:0);break
      case 'photo':{
        if(this.savingPhoto)break
        this.savingPhoto=true
        b.choose()
        stage.grid(0)
        this.notify('Finishing the image…')
        stage.photograph().then(blob=>{
          download(blob,filename(model)+'.png')
          this.notify('Image ready')
        }).catch(e=>this.notify(e.message)).finally(()=>{
          this.savingPhoto=false
          stage.grid(this.grid?1:0)
        })
        break
      }
      case 'help':help();break
      case 'close':closeDialog();break
    }
  }

  private events() {
    const b=this.editor,lib=this.lib,stage=this.stage
    window.addEventListener('hashchange',this.previewLink)
    document.addEventListener('pointerdown',e=>{
      const el=e.target as Element
      if(!el.closest('#popup,[data-action]'))this.closeMenu()
      if(compact.matches&&!$('#drawer').hidden&&el.closest('#workbench'))$('#drawer').hidden=true
    })
    document.addEventListener('click',e=>{
      const el=(e.target as Element).closest<HTMLElement>('button,[data-view]')
      if(!el||el.hasAttribute('disabled'))return
      const d=el.dataset
      if(d.action){this.action(d.action,el);return}
      if(d.category){lib.category=d.category;lib.draw()}
      if(d.color!==undefined){
        if(this.lastMenu==='filter')lib.filter(Number(d.color))
        else{b.color=Number(d.color);b.inspect()}
      }
      this.closeMenu()
      if(d.fold)lib.fold(d.fold)
      if(d.star)lib.toggle(d.star)
      if(d.id){
        b.part(d.id)
        if(compact.matches)$('#drawer').hidden=true
      }
      if(d.variant)b.change(d.variant)
      if(d.examine)this.showPart(d.examine)
      if(d.guidePiece){
        const id=Number(d.guidePiece)
        if(!this.draft.find(id))return
        closeDialog()
        if(!this.guide)this.instructions()
        this.guide?.reveal(id)
        return
      }
      if(d.view)stage.fit(d.view as View)
      if(d.find)this.guide?.find(Number(d.find))
      if(d.load){
        const p=this.store.find(d.load)
        if(p)this.open(p,this.exploring)
      }
      if(d.insert){
        const p=this.store.find(d.insert)
        if(!p?.pieces.length)return
        this.insert(p)
      }
      if(d.recovery!==undefined)exportProject(this.store.recovery[Number(d.recovery)])
      if(d.erase){
        const p=this.store.find(d.erase)
        if(!p||p.id===this.draft.model.id)return
        openDialog('Delete this set?',`<p>You’re about to remove <strong>${escape(p.name)}</strong> from this browser. You can’t undo this action.</p>
         <div class="actions"><button type="button" class="soft" data-action="open">Cancel</button><button type="button" class="primary" id="delete-set">Delete set</button></div>`)
        $('#delete-set').onclick=()=>{this.store.erase(p.id);projects(this.store,this.draft.model,stage.molds)}
      }
    })
    this.menu.addEventListener('pointerover',e=>{
      const color=(e.target as Element).closest<HTMLElement>('[data-color]')?.dataset.color
      if(color!==undefined)$('.color-caption',this.menu).textContent=color==='-1'?'All colors':shade(Number(color))
    })
    document.addEventListener('change',e=>{
      const el=e.target as HTMLSelectElement|HTMLInputElement
      if(el.dataset.slotIndex!==undefined)b.customize(Number(el.dataset.slotIndex),el.value)
      if(el.id==='lit'&&el instanceof HTMLInputElement)b.illuminate(el.checked)
    })
    const upload=$<HTMLInputElement>('#file')
    upload.onchange=async()=>{
      const file=upload.files?.[0]
      if(!file)return
      try{
        if(file.size>5000000)throw Error('Choose a project file smaller than 5 MB.')
        const data=JSON.parse(await file.text())
        if(data?.format===designFormat)await this.propose(data)
        else{
          this.open(parse(data))
          this.notify('Project imported as a new set')
        }
      }catch(e){this.notify(e instanceof Error&&!(e instanceof SyntaxError)?e.message:'Choose a Bricks Yard JSON file.')}
      upload.value=''
    }
    document.addEventListener('keydown',e=>{
      const el=e.target as HTMLElement
      if(dialogOpen())return
      if(e.key==='Escape'){
        if(!this.menu.hidden)this.closeMenu()
        else if(this.focusMode)this.full()
        else if(this.guide?.demonstrating)this.guide.stopPlayback()
        else if(this.guide&&!this.guide.browsing)this.guide.overview()
        else if(this.guide)this.instructions()
        else if(el.matches('input:not(#layer),select,textarea'))el.blur()
        else if(this.layers.active&&b.tool==='select'&&!b.active){this.layers.close();this.updateBridge()}
        else if(compact.matches&&!$('#drawer').hidden)$('#drawer').hidden=true
        else b.choose()
        return
      }
      if(el.closest('input:not(#layer),select,textarea,[contenteditable]'))return
      if(el.id==='layer'&&e.key.startsWith('Arrow'))return
      if(el.closest('[data-view]')&&['Enter',' '].includes(e.key)){
        stage.fit(el.closest<HTMLElement>('[data-view]')!.dataset.view as View)
        e.preventDefault()
        return
      }
      const ctrl=e.metaKey||e.ctrlKey
      const key=e.key.toLowerCase()
      const shortcuts:Record<string,string>={v:'select',h:'pan',e:'erase',b:'paint',i:'pick',m:'move',r:'rotate',d:'clone',
        delete:'remove',backspace:'remove',g:'grid',f:'home',t:'top',u:'supported','+':'in','=':'in','-':'out','?':'help'}
      let command=shortcuts[key]
      if(key==='x')command='layers'
      if(key==='[')command='layer-down'
      if(key===']')command='layer-up'
      if(ctrl){
        if(key==='z')command=e.shiftKey?'redo':'undo'
        else if(key==='y')command='redo'
        else if(key==='n')command='new'
        else if(key==='s')command='export'
        else if(key==='d')command='clone'
        else if(key==='c'&&b.active&&!getSelection()?.toString())command='copy'
        else if(key==='v'&&b.clipboard)command='paste'
        else if(key==='a')command='all'
        else return
      }
      if(this.guide){
        if(key==='arrowleft')command='prev'
        else if(key==='arrowright')command='next'
        else if(!['top','grid','home','in','out','help'].includes(command))return
      }
      if(this.exploring&&!this.guide){
        if(key==='arrowleft'||key==='arrowright'){this.tour(key==='arrowleft'?-1:1);e.preventDefault();return}
        if(!['top','home','in','out','help','export','new'].includes(command)&&key!=='l')return
      }
      if(key==='/'&&!this.guide){
        e.preventDefault()
        if(this.focusMode)this.full()
        $('#drawer').hidden=false
        $('#search').focus()
        return
      }
      if(key==='l'){this.light(levels[(levels.indexOf(this.lighting)+1)%3]);return}
      if(key==='f'&&e.shiftKey){
        e.preventDefault();this.full();return
      }
      if(!this.guide&&key.startsWith('arrow')&&b.active){
        e.preventDefault()
        b.nudge(Number(key==='arrowright')-Number(key==='arrowleft'),Number(key==='arrowdown')-Number(key==='arrowup'))
        return
      }
      if(!command||e.altKey)return
      e.preventDefault()
      this.action(command,document.querySelector<HTMLElement>('[data-action="'+command+'"]')??$('#tools'))
    })
    window.addEventListener('resize',()=>this.closeMenu())
  }
}
