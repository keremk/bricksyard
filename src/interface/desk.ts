import { item,shade } from '../catalog/parts.ts'
import { position } from '../build/selection.ts'
import { ldraw } from '../project/ldraw.ts'
import { Draft } from '../project/draft.ts'
import { blank,newId,designFormat,type Project } from '../project/format.ts'
import { Projects,pref } from '../project/store.ts'
import { beginCopy,copyOf } from '../project/copies.ts'
import { parse,exportProject,download,filename } from '../project/transfer.ts'
import { makePortable } from '../project/portable.ts'
import type { Stage } from '../render/stage.ts'
import type { View } from '../render/navigation.ts'
import { isSample,sampleOf,setLink } from '../sets/samples.ts'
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
import { exportFiles } from './exports.ts'
import { icon } from './icons.ts'
import { cube } from './cube.ts'
import { $,closeDialog,dialogOpen,divider,escape,keyboardTaken,money,movesSlider,number,openDialog,row,tips,type UiCheckboxElement,type UiMenuElement,type UiPopoverElement,type UiSelectElement } from './controls.ts'
import { help,projectMenu,settings } from './projects.ts'
import { projects } from './collection.ts'
import { net,orders } from './order.ts'
import { Buying } from './buying.ts'
import { themes } from './theme.ts'
import { glide } from './glide.ts'
import { editKind } from '../project/edit.ts'
import { track,trackPage } from '../analytics/analytics.ts'

const compact=matchMedia('(max-width: 760px)')
// Addresses that ask for something once. A reload opens the set as it is.
const once=['light','new','sets','view','instructions','bag','step','buy','parts','part','place','assist','edit','editor']
export class Desk {
  private stage:Stage
  private store:Projects
  private editor:Builder
  private layers:Layers
  private lib=new Library()
  private grid=true
  private files=$<UiMenuElement>('#files')
  private views=$<UiMenuElement>('#views')
  private filter=$<UiPopoverElement>('#color-filter')
  private paints=$<UiPopoverElement>('#paints')
  private guide?:Guide
  private toggleTheme:()=>void
  private toastTimer=0
  private bridge=false
  private focusMode=false
  private buying?:Buying
  private savingPhoto=false
  private savingGuide=false
  private prevOpen=true
  private launched=false
  constructor(model:Project,stage:Stage,store:Projects) {
    this.stage=stage
    this.store=store
    this.editor=new Builder(new Draft(model,this.changed),stage,this.lib,this.notify,()=>this.updateBridge())
    this.layers=new Layers(this.editor)
    this.layers.changed=()=>this.updateBridge()
    $('#drawer').hidden=compact.matches
    compact.addEventListener('change',()=>{$('#drawer').hidden=compact.matches||!!this.guide})
    this.events()
    this.stage.changed=()=>{
      $('#zoom').textContent=stage.nav.zoom+'%'
      $('#cube').innerHTML=cube(stage.nav)
    }
    this.open(model)
    this.setGrid(pref.get('grid')!=='off')
    this.toggleTheme=themes(theme=>{
      stage.lightAt(theme==='dark'?'dusk':'day')
      this.guide?.redraw()
    })
    this.stage.miniature=pref.get('miniature')==='on'
    this.stage.request()
    if(store.recovery.length)this.notify('A saved set needs review. Download it from Sets.')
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
        open:p=>{
          this.open(p)
          track('set_created',{how:'design_file'})
        }
      })
    }catch(error){
      console.warn(error)
      this.notify('Unable to open the design preview. Try reloading the workbench.')
    }
  }
  startAt(params:URLSearchParams){
    this.launched=true
    if(this.previewLink())return
    this.route()
    if(params.has('assist'))return this.action('assist',$('#title'))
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
    }else if(params.has('buy'))this.buy()
    else if(params.has('parts'))this.shopping(params.get('parts')!)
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
    this.toastTimer=window.setTimeout(()=>{el.hidden=true},Math.max(2700,message.length*65))
  }
  private route(){
    if(!this.launched||location.protocol==='file:'||location.hash.startsWith('#design='))return
    const url=new URL(location.href)
    for(const key of ['sample','set',...once])url.searchParams.delete(key)
    for(const [key,value] of new URLSearchParams(setLink(this.draft.model.id)))url.searchParams.set(key,value)
    try{history.replaceState(null,'',url)}catch{/* Some file URL viewers disallow this. */}
  }
  // One page can turn into another in several steps. Count only where they end.
  private page(){
    queueMicrotask(()=>trackPage(this.buying?'buy':this.guide?'instructions':'build',this.draft.model.id))
  }
  private find(id:string){return sampleOf(id)?.make()??this.store.find(id)}
  private open(p:Project) {
    this.buying?.close()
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
    if(isSample(p)){
      this.saved()
      const copy=copyOf(p.id,this.store)
      if(copy)this.notify('Your changes are in “'+copy.name+'”. Open it from Sets.')
    }else if(!this.store.find(p.id))this.save(p)
    else {this.store.use(p.id);this.saved()}
    this.details()
    this.route()
    this.page()
  }
  private saved(){
    if(isSample(this.draft.model)){
      $('#status').innerHTML='<span>Ready-made set</span>'
      $('#status').title='Your first change saves a copy in Sets'
      return
    }
    $('#status').innerHTML=this.store.canSave?`${icon('cloud',18)}<span>Saved</span>`:`${icon('save',17)}<span>Export to save</span>`
    $('#status').title=this.store.canSave?'Saved in this browser':'Local storage unavailable. Export a project file to keep a copy.'
  }
  private save(p:Project) {
    $('#status').textContent='Saving…'
    this.store.keep(p).then(()=>{if(p===this.draft.model)this.saved()})
  }
  private changed=(model:Project)=>{
    // Undo and redo are not another edit.
    if(this.draft.previous&&!this.draft.redoable)track('set_edited',{what:editKind(this.draft.previous,model)},true)
    if(isSample(model)){
      model=beginCopy(this.draft,this.store)
      // The buying panel says so itself, next to what changed.
      if(!this.buying)this.notify('Saved as “'+model.name+'” in Sets. The original stays as it is.')
      this.route()
    }
    this.layers.reconcile()
    this.stage.show(this.editor.visible)
    this.editor.inspect()
    this.save(model)
    this.details()
  }
  private details(){
    const model=this.draft.model
    const order=net(model)
    $('#name').textContent=model.name
    document.title=model.name+' · Bricks Yard'
    const wish=model.pieces.length?'Modify':'Design'
    $('#modify').innerHTML=icon('idea',18)+`<span><span class="wish">${wish} with </span>AI</span>`
    $('#modify').setAttribute('aria-label',wish+' with AI')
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
    for(const button of document.querySelectorAll<HTMLButtonElement>('#bar :is(.guide-button,.order-button,.buy-button)'))
      button.disabled=!order.count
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
  private instructions(){
    if(!this.draft.count)return
    this.buying?.close()
    const showing=!this.guide
    this.layers.close(false)
    this.editor.choose()
    this.editor.disabled=showing
    $('#tools').hidden=showing
    $('#meter').hidden=showing
    $('.top-left').hidden=showing
    $('#app').classList.toggle('guided',showing)
    if(showing){
      this.prevOpen=!$('#drawer').hidden
      $('#drawer').hidden=true
      this.stage.resetBridge()
      this.stage.fit()
      this.guide=new Guide(this.draft.model,this.stage)
    }else{
      this.guide!.close()
      this.guide=undefined
      $('#drawer').hidden=compact.matches||!this.prevOpen
    }
    this.updateBridge()
    this.page()
  }
  private full(){
    this.focusMode=!this.focusMode
    $('#app').classList.toggle('focus',this.focusMode)
    const b=$('[data-action=full]')
    b.innerHTML=icon(this.focusMode?'shrink':'full',17)
    b.dataset.tip=this.focusMode?'Leave focus mode (Esc)':'Focus mode (Shift F)'
    b.setAttribute('aria-pressed',String(this.focusMode))
  }
  private viewOptions(){
    const shots=this.draft.model.shots??[]
    const bookmarks=shots.map(({name},n)=>row('shot-'+n,name,'photo')).join('')
    return row('home','Home view','home','<kbd>F</kbd>')+row('top','Top view','grid','<kbd>T</kbd>')+
      row('fit','Fit to view','overview')+(bookmarks?divider+bookmarks:'')+
      (this.guide||this.buying?'':divider+row('save-view','Save current view','add')+(bookmarks?row('views-manage','Edit views','edit'):'')+
      divider+row('miniature','Miniature focus','target',this.stage.miniature?icon('done',16):''))
  }
  private paintOptions(){
    return paintOptions(this.editor.color)+(this.draft.count?`<hr><button type="button" class="option" data-action="replace-all">${icon('paint',18)}Replace a color in set</button>`:'')
  }
  // Each menu shows the set as it is when it opens.
  private menus(){
    const fill=(host:HTMLElement,body:()=>string)=>host.addEventListener('openchange',e=>{
      if((e as CustomEvent<{value:boolean}>).detail.value)host.firstElementChild!.innerHTML=body()
    })
    fill(this.files,()=>projectMenu(!$('#sets').checkVisibility(),!!this.editor.clipboard))
    fill(this.views,()=>this.viewOptions())
    fill(this.filter,()=>this.lib.options())
    fill(this.paints,()=>this.paintOptions())
    for(const host of [this.files,this.views])
      host.addEventListener('action',e=>this.action(e.detail.value!,host))
    for(const host of [this.filter,this.paints])host.addEventListener('pointerover',e=>{
      const color=(e.target as Element).closest<HTMLElement>('[data-color]')?.dataset.color
      if(color!==undefined)$('.color-caption',host).textContent=color==='-1'?'All colors':shade(Number(color))
    })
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
  private shopping(initial=''){
    orders(this.draft.model,()=>{this.details();this.buying?.refresh()},id=>{this.buying?.close();this.locate(id)},()=>this.buy(),initial)
  }
  // The model stays on the table, next to the list, until every part is settled.
  private toggleBuying(){
    this.glide(()=>{if(this.buying)this.buying.close();else this.buy()})
  }
  private glide(change:()=>void){glide(change,()=>this.stage.size)}
  private buy(){
    if(this.buying||!this.draft.count)return
    if(dialogOpen())closeDialog()
    if(this.guide)this.instructions()
    if(this.focusMode)this.full()
    this.layers.close()
    this.editor.choose()
    this.editor.disabled=true
    $('#app').classList.add('buying')
    $<HTMLButtonElement>('#title').disabled=true
    const panel=$('#buying')
    panel.hidden=false
    const view=this.stage.inspectUses(this.draft.model.pieces)
    this.buying=new Buying(panel,{
      project:()=>this.draft.model,
      order:()=>net(this.draft.model),
      show:view.show,
      clear:()=>view.clear(this.draft.model.pieces),
      cancel:view.cancel,
      preview:(from,to)=>{
        if(from===to){view.preview();return}
        const candidate=this.draft.previewElement(from,to)
        if(typeof candidate==='string')return candidate
        view.preview(candidate.pieces)
        return net({...this.draft.model,pieces:candidate.pieces}).rows.find(row=>row.part.id===to)
      },
      replace:(from,to,only)=>{
        const error=this.draft.replaceElement(from,to,only)
        if(!error)view.applied(this.draft.model.pieces,to)
        return error
      },
      removal:id=>this.draft.removal(id),
      undo:()=>this.draft.undo(),
      owned:()=>this.shopping(),
      exit:()=>this.toggleBuying(),
      close:()=>{
        this.buying=undefined
        $('#app').classList.remove('buying')
        $<HTMLButtonElement>('#title').disabled=false
        this.editor.disabled=false
        view.close()
        $('#bar .buy-button').focus({preventScroll:true})
        this.page()
      }
    })
    this.page()
  }
  private locate(id:number){
    const piece=this.draft.find(id)
    if(!piece)return
    if(this.guide)this.instructions()
    this.layers.close()
    this.editor.choose('select',piece)
    this.stage.focus(piece)
  }
  private action(key:string,el:HTMLElement,clicked=false){
    const b=this.editor,lib=this.lib,stage=this.stage,d=this.draft,model=d.model
    if(key==='paint'||key==='choose-paint'){
      if(key==='paint')b.choose('paint')
      // The tool button opens the colors itself.
      if(!clicked||!el.closest('ui-popover-trigger'))void this.paints.api.open({anchor:el})
      return
    }
    if(isTool(key)){b.choose(key);return}
    if(key.startsWith('shot-')){
      const shot=model.shots?.[Number(key.slice(5))]
      if(shot)stage.nav.go(shot)
      return
    }
    switch(key){
      case 'landing':if(location.protocol==='file:')this.action('open',el);else location.assign('./');break
      case 'design':designWithAI();break
      case 'modify':designWithAI(d.count?model:undefined,model.target,stage.nav.save('Before changing'));break
      case 'home':stage.fit();break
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
      case 'paste':if(this.guide)this.instructions();b.paste();if(compact.matches)$('#drawer').hidden=true;break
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
            track('set_created',{how:'selection'})
            this.notify(this.store.canSave?'Saved in Sets':'Kept in this tab only. Download a copy from Sets.')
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
        b.highlight(new Set(parts.map(p=>p.id)))
        break
      }
      case 'guide':this.instructions();break
      case 'prev':this.guide?.advance(-1);break
      case 'next':this.guide?.advance(1);break
      case 'order':this.shopping();break
      case 'buy':case 'editing':this.toggleBuying();break
      case 'new':settings(undefined,(name,target,limit,pieces)=>{
        if(!name)return 'Give this set a name'
        if(limit&&pieces.length>target)return 'This base needs '+pieces.length+' plates. Raise the target or reduce the base.'
        const p=blank(name,target)
        p.limit=limit
        if(pieces.length){
          p.pieces=pieces
          p.stages.unshift('Base')
        }
        this.open(p)
        track('set_created',{how:'by_hand'})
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
        this.layers.close()
        if(compact.matches)$('#drawer').hidden=true
        b.highlight(ids)
      });break
      case 'assist':void this.propose();break
      case 'copy-set':
        this.open({...model,id:newId(),name:model.name.slice(0,73)+' copy',revision:0})
        track('set_created',{how:'copy'})
        break
      case 'sets':case 'open':projects(this.store,model,stage.molds);break
      case 'import':closeDialog();$('#file').click();break
      case 'exports':exportFiles(model);break
      case 'export':exportProject(model);track('set_exported',{file:'project'});break
      case 'portable':{
        if(!model.pieces.length){this.notify('Add a brick to start your guide.');return}
        if(this.savingGuide)break
        this.savingGuide=true
        this.notify('Preparing your offline guide…')
        makePortable(model).then(html=>{
          download(html,filename(model)+'-interactive.html','text/html;charset=utf-8')
          track('set_exported',{file:'guide'})
          this.notify('Open the HTML file in a browser to build offline.')
        }).catch(e=>this.notify(e instanceof Error?e.message:'Could not prepare this guide.'))
          .finally(()=>{this.savingGuide=false})
        break
      }
      case 'ldraw':download(ldraw(model),filename(model)+'.ldr');track('set_exported',{file:'ldraw'});break
      case 'booklet':printGuide(model,stage.molds,this.notify,this.guide?this.guide.index+1:0);break
      case 'photo':{
        if(this.savingPhoto)break
        this.savingPhoto=true
        b.choose()
        stage.grid(0)
        this.notify('Finishing the image…')
        stage.photograph().then(blob=>{
          download(blob,filename(model)+'.png')
          track('set_exported',{file:'picture'})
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
    this.menus()
    window.addEventListener('hashchange',this.previewLink)
    document.addEventListener('pointerdown',e=>{
      const el=e.target as Element
      if(compact.matches&&!$('#drawer').hidden&&el.closest('#workbench'))$('#drawer').hidden=true
    })
    document.addEventListener('click',e=>{
      const el=(e.target as Element).closest<HTMLElement>('button,[data-view]')
      if(!el||el.hasAttribute('disabled'))return
      const d=el.dataset
      if(d.action){
        if(el.closest('ui-popover-content'))this.paints.open=false
        this.action(d.action,el,true)
        return
      }
      if(d.color!==undefined){
        if(this.filter.contains(el))lib.filter(Number(d.color))
        else{b.color=Number(d.color);b.inspect()}
        this.filter.open=this.paints.open=false
      }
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
        const p=this.find(d.load)
        if(p)this.open(p)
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
    $('#editor').addEventListener('change',e=>{
      const el=e.target as UiSelectElement&UiCheckboxElement
      if(el.id.startsWith('slot-'))b.customize(Number(el.id.slice(5)),String(el.value))
      if(el.id==='lit')b.illuminate(el.checked===true)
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
          track('set_created',{how:'file'})
          this.notify('Project imported as a new set')
        }
      }catch(e){this.notify(e instanceof Error&&!(e instanceof SyntaxError)?e.message:'Choose a Bricks Yard JSON file.')}
      upload.value=''
    }
    document.addEventListener('keydown',e=>{
      const el=e.target as HTMLElement
      if(e.defaultPrevented||dialogOpen()||keyboardTaken(e))return
      if(e.key==='Escape'){
        if(this.buying){e.preventDefault();this.buying.escape();return}
        if(this.focusMode)this.full()
        else if(this.guide?.demonstrating)this.guide.stopPlayback()
        else if(this.guide&&!this.guide.browsing)this.guide.overview()
        else if(this.guide)this.instructions()
        else if(el.matches('input:not([type=range]),textarea'))el.blur()
        else if(this.layers.active&&b.tool==='select'&&!b.active){this.layers.close();this.updateBridge()}
        else if(compact.matches&&!$('#drawer').hidden)$('#drawer').hidden=true
        else b.choose()
        return
      }
      if(el.closest('input:not([type=range]),textarea,[contenteditable]')||movesSlider(e))return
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
      if(this.buying){
        if(command==='undo'){e.preventDefault();this.buying.undo();return}
        if(ctrl||e.altKey)return
        if(key==='arrowup'||key==='arrowdown'){
          e.preventDefault()
          this.buying.move(key==='arrowup'?-1:1)
        }else if(['home','top','in','out'].includes(command)){
          e.preventDefault()
          this.action(command,el)
        }
        return
      }
      if(this.guide){
        if(key==='arrowleft')command='prev'
        else if(key==='arrowright')command='next'
        else if(!['top','grid','home','in','out','help'].includes(command))return
      }
      if(key==='/'&&!this.guide){
        e.preventDefault()
        if(this.focusMode)this.full()
        $('#drawer').hidden=false
        $('#search').focus()
        return
      }
      if(key==='l'){this.toggleTheme();return}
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
  }
}
