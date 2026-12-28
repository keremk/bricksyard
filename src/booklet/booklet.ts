import { asset } from '../assets.ts'
import { review } from '../build/board.ts'
import { plan } from '../build/guide.ts'
import { grid } from '../build/locations.ts'
import { instructions,kitStep } from '../build/kits.ts'
import { item,shade,finish,partById } from '../catalog/parts.ts'
import type { Project } from '../project/format.ts'
import type { Molds } from '../render/molds.ts'
import { illustrator } from './illustrate.ts'
import { diagram } from './plan.ts'
import { escape,number } from '../interface/controls.ts'
import stylesheet from './print.css?raw'
import font from '../interface/fonts/archivo.woff2?inline'

const pair=(n:number)=>String(n).padStart(2,'0')
const assemblyId=(n:number)=>'A'+pair(n+1)
const nextFrame=()=>new Promise<void>(resolve=>setTimeout(resolve,0))

// The exported reader has no scripts or outside assets. The table, colored
// footprints, and illuminated pieces all come from the same frozen revision.
export async function booklet(model:Project,molds:Molds,from:number,to:number,progress:(index:number,total:number)=>boolean){
  const {steps}=plan(model)
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to>steps.length||to<from)throw Error('Choose a range of steps in this set.')
  const [logo,geometry,licenses]=await Promise.all(['mark.svg','ldraw-credits.txt','third-party.txt'].map(async name=>{
    const response=await fetch(asset(name))
    if(!response.ok)throw Error('Could not read the file '+name)
    return response.text()
  }))
  const mark=`<img width="23" height="23" src="data:image/svg+xml,${encodeURIComponent(logo)}" alt="">`
  const authors=[...new Set([...geometry.matchAll(/^0 Author: (.+)$/gm)].map(m=>m[1]))].sort()
  const guide=steps.slice(from-1,to)
  const scene=grid(model)
  const {supportedBy,pieces:count,groups}=review(model)
  const byId=new Map(model.pieces.map(p=>[p.id,p]))
  const kits=new Map<string,string>()
  const used=new Set<string>()
  const sections=new Map<number,{start:number;end:number;pieces:number;name:string}>()
  let volume=0
  for(const [j,step] of guide.entries()){
    if(!sections.has(step.section))sections.set(step.section,{start:j+from,end:j+from,pieces:0,name:step.name})
    const chapter=sections.get(step.section)!
    chapter.end=j+from
    chapter.pieces+=step.count
    volume+=step.count
    for(const p of step.pieces)used.add(p.item)
  }
  for(const p of model.pieces)if(item(p.item).components.length>1&&!kits.has(p.item))kits.set(p.item,assemblyId(kits.size))
  const relevant=[...kits].filter(([key])=>used.has(key))
  if(relevant.some(([id])=>item(id).kind==='bridge'))await molds.full()
  const total=1+guide.length+relevant.length
  const pause=async(n:number)=>{
    if(!progress(n,total))throw new Error('Canceled')
    await nextFrame()
  }
  await pause(0)
  const art=illustrator(molds)
  const pages:string[]=[]
  const name=escape(model.name)
  const interval=`Steps ${from}–${to} of ${steps.length}`
  const full=from===1&&to===steps.length
  const range=full?'Full build':interval
  const page=(id:string,type:string,label:string,content:string,step=0)=>{
    const progress=step?`<span class="progress"><i style="width:${(100*step/steps.length).toFixed(2)}%"></i></span>`:''
    pages.push(`<section class="sheet ${type}" id="${id}">
      <header><a class="brand" href="#cover">${mark}Brickyard</a><span class="edition">${type==='cover'?'BUILD GUIDE':name}</span></header>
      ${content}
      <footer><span>${label}</span>${progress}<a href="#contents">Contents</a><span>p. ${pages.length+1}</span></footer>
    </section>`)
  }
  const cover=art.cover(model.pieces)
  page('cover','cover',`Revision ${model.revision} · ${range}`,`<div class="cover-label"><span>Building instructions</span><span>${range}</span></div>
    <h1 ${model.name.length>26?'style="font-size:35px"':''}>${name}</h1>
    <img class="cover-art" src="${cover}" alt="Complete set">
    <div class="summary">
      <div><b>${number(count)}</b><span>pieces in set</span></div>
      <div><b>${number(steps.length)}</b><span>steps in set</span></div>
      <div><b>${scene.width} × ${scene.depth}</b><span>stud footprint</span></div>
      <div><b>${number(groups)}</b><span>connected ${groups===1?'assembly':'assemblies'}</span></div>
    </div>
    <p>${full?'Work through the steps in order.':`This volume covers ${number(volume)} pieces. ${from>1?`Complete step ${from-1} first.`:''}`} Check each part against its element number and test moving joints before enclosing them. The diagrams describe a digital model. Check strength and fit with real bricks.</p>
    <nav><a href="#contents">Reading the plans</a><a href="#step-${from}">Go to step ${from}</a>
      ${relevant.length?`<a href="#${relevant[0][1]}">Assemblies</a>`:''}</nav>`)
  await pause(1)
  const chapters=[...sections.entries()]
  for(let n=0;n<chapters.length;n+=17){
    page(n?'list-'+n:'contents','toc',interval,`<div class="titlebar"><h2>${n?'Stages continued':'Reading the plans'}</h2></div>
    ${n?'':`<p>Face the front of the set. On the plan, the back edge is at the top. Count columns from the left and rows from the back. Both start at 1. The coordinates refer to the back left corner of the rotated footprint, even for a piece with an open corner.</p>
      <p>Read the table from top to bottom. Base is the height in plates above the table. Three plates equal one brick. Turn is clockwise from the part’s initial orientation in the editor. The thumbnail already shows the turn.</p>`}
    <h3 class="contents">Stages in this guide</h3>
    ${chapters.slice(n,n+17).map(([i,c])=>`<a class="row" href="#step-${c.start}"><span class="section-tag">${pair(i+1)}</span>
      <strong>${escape(c.name)}</strong><small>${number(c.pieces)} pcs</small><small>${c.start===c.end?'Step '+c.start:`Steps ${c.start}–${c.end}`}</small></a>`).join('')}
    ${n+17<chapters.length?`<p><a href="#list-${n+17}">More stages →</a></p>`:
    `<p class="hint">Orange marks show where to work. Earlier supports appear pale, and other parts are hidden. ${relevant.length?'An A code links to a separate assembly. Build one for each row bearing that code. Its components are already included in the piece count.':''}</p>`}`)
  }
  const icons=new Map<string,string>()
  const styles:string[]=[]
  let accumulated=steps.slice(0,from-1).reduce((n,s)=>n+s.count,0)
  for(const [j,s] of guide.entries()){
    const index=j+from
    const included=new Set(s.pieces.map(p=>p.id))
    const lower=new Set<number>()
    for(const p of s.pieces)for(const id of supportedBy.get(p.id)??[])if(!included.has(id))lower.add(id)
    const photo=art.step(s.pieces,[...lower].map(id=>byId.get(id)!))
    const rows=s.pieces.map((p,n)=>{
      const def=item(p.item)
      const key=p.item+'/'+p.r
      if(!icons.has(key)){
        const cls='piece-'+icons.size
        styles.push(`.${cls}{background-image:url("${art.thumbnail(p)}")}`)
        icons.set(key,cls)
      }
      const kit=kits.get(p.item)
      const {col,row,plates,degrees}=scene.locate(p)
      return `<tr data-position="${p.id}"><td>${pair(n+1)}</td><td><div class="part">
        <b class="${icons.get(key)}"></b><div><strong>${escape(def.name)}</strong>
        <small>${kit?def.components.length+' components':escape(shade(def.color))}</small></div>
        </div></td><td>${kit?`<a href="#${kit}">Build ${kit}</a>`:p.item}</td>
        <td>${col}</td><td>${row}</td><td>${plates}</td><td>${degrees}°</td></tr>`
    }).join('')
    accumulated+=s.count
    page('step-'+index,'step',`${number(accumulated)} of ${number(count)} pieces`,`
      <div class="titlebar"><h2 ${s.name.length>30?'style="font-size:21px"':''}>${escape(s.name)}</h2><div class="page-step">Step ${index} / ${steps.length}</div></div>
      <div class="visuals">
        <figure><img alt="New pieces for step ${index}" src="${photo}"><figcaption>${s.count===1?'1 piece':number(s.count)+' pieces'} · ${lower.size?'Earlier supports in pale gray':'Shown from the front right'}</figcaption></figure>
        <figure>${diagram(scene,s.pieces,index)}<figcaption>Top view · Front edge below</figcaption></figure>
      </div>
      <table class="pieces"><thead><tr><th></th><th>Place in order</th><th>Element</th><th>Column</th><th>Row</th><th>Base</th><th>Turn</th></tr></thead>
      <tbody>${rows}</tbody></table>`,index)
    await pause(j+2)
  }
  for(const [j,[id,kit]] of relevant.entries()){
    const part=item(id)
    const sequence=instructions(part)
    const back=guide.findIndex(s=>s.pieces.some(p=>p.item===id))+from
    for(let n=0;n<sequence.length;n+=2){
      const drawings=sequence.slice(n,n+2).map((_,k)=>{
        const index=k+n
        const partStep=kitStep(part,index)
        const picture=art.kit(part,index)
        const elements=[...partStep.counts].map(([key,num])=>{
          const el=partById(key)
          return `<div data-element="${key}" data-qty="${num}"><i style="background:${finish(el.color)}"></i>
            <b>${num} ×</b><span>${escape(el.name)} · ${escape(shade(el.color))}</span><small>#${key}</small></div>`
        }).join('')
        return `<div class="assembly"><figure><img src="${picture}" alt="${escape(partStep.title)}">
          <figcaption>${partStep.underside?'View from underneath':partStep.previous.size?'Earlier pieces in pale gray':'New components'}</figcaption></figure>
          <div><h3>${kit} · ${index+1} of ${sequence.length}</h3>
            <strong>${escape(partStep.title)}</strong><p>${escape(partStep.description)}</p><div class="kit-parts">${elements}</div>
          </div></div>`
      }).join('')
      page(n?kit+'-'+n:kit,'kit',`Assembly ${kit} · ${part.components.length} pieces per copy`,
        `<div class="titlebar"><h2>${escape(part.name)}</h2><span class="page-step">${kit}</span></div>
        <div class="hint">Make one copy each time this assembly appears. <a href="#step-${back}">First used at step ${back}.</a></div>${drawings}`)
    }
    await pause(guide.length+2+j)
  }
  page('credits','credits',interval,`<div class="titlebar"><h2>At the worktable</h2></div>
    <h3>Before you build</h3>
    <p>Use the project’s parts list for exact order quantities and element numbers. Check seller availability before purchase. The guide tests locations and stud support digitally. It cannot establish physical grip, strength, balance, finger access or exact molded clearances.</p>
    <p>For a closer look, open the same revision in Brickyard. Choose Instructions, enter the step number and select One at a time. Drag to turn a detail. Figure artwork is illustrative. Dusk lighting adds no electronic components.</p>
    <h3>Geometry and artwork</h3>
    <p>Selected shapes come from the <a href="https://library.ldraw.org/">LDraw.org Parts Library</a>. Brickyard flattens, triangulates and transforms the meshes, replaces the materials and renders the illustrations. The library uses <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a> and CC0. The full file credits accompany the editor.</p>
    <p class="authors">${authors.map(escape).join(' · ')}</p>
    <h3>Catalog</h3>
    <p>Element and color references use LEGO Pick a Brick and Rebrickable. Brickyard is an independent editor. The LEGO Group does not endorse this guide.</p>`)
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=836"><title>${name} · Build guide</title>
    <style>@font-face{font-family:Archivo;font-weight:400 700;src:url("${font}") format("woff2")}
      ${stylesheet}${styles.join('')}</style></head>
    <body><div class="toolbar"><a href="#cover">Cover</a><a href="#contents">Stages</a>
      ${relevant.length?`<a href="#${relevant[0][1]}">Assemblies</a>`:''}<span>Print with ⌘ P or Ctrl P to save a PDF.</span></div>
    ${pages.join('')}<section hidden>${escape(licenses+'\n'+geometry)}</section></body></html>`
}
