// Generate the sample using the same offline guide a builder downloads.
import { chromium } from 'playwright-core'
import { mkdir,readFile,stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { alderwick } from '../src/sets/alderwick.ts'
import { plan } from '../src/build/guide.ts'
import { grid } from '../src/build/locations.ts'
import { item } from '../src/catalog/parts.ts'

const sample=alderwick(),{steps,placements}=plan(sample),world=grid(sample)
const guide=resolve('.local/alderwick-guide.html')
const pdf=resolve('output/alderwick/alderwick-guide.pdf')
await mkdir('.local',{recursive:true})
await mkdir('output/alderwick',{recursive:true})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL??'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const issues=[]
try{
  const c=await browser.newContext({offline:true,viewport:{width:1290,height:910},acceptDownloads:true})
  const page=await c.newPage()
  page.on('pageerror',err=>issues.push(err.message))
  page.on('request',req=>{if(/^https?:/.test(req.url()))issues.push('External URL '+req.url())})
  page.on('console',msg=>{if(msg.type()==='error')issues.push(msg.text().slice(0,200))})
  if(!process.argv.includes('--reuse')){
    await page.goto(pathToFileURL(resolve('dist/brickyard.html')).href)
    await page.waitForSelector('#workbench[data-ready=true]')
    await page.locator('#title').click()
    await page.locator('ui-menu-item[value=exports]').click()
    await page.locator('.export-files [data-action=booklet]').click()
    const download=page.waitForEvent('download',{timeout:240000})
    await page.locator('#book-form [type=submit]').click()
    console.log('Drawing '+steps.length+' steps in the offline editor.')
    const report=setInterval(async()=>{
      const msg=await page.locator('#render-guide p').textContent({timeout:500}).catch(()=>'')
      const err=await page.locator('#book-form .error').textContent({timeout:500}).catch(()=>'')
      if(msg||err)console.log(msg,err)
    },7500)
    try{await (await download).saveAs(guide)}finally{clearInterval(report)}
  }
  console.log('Reading '+((await stat(guide)).size/1e6).toFixed(2)+' MB guide.')
  const body=await readFile(guide,'utf8')
  assert.ok(!body.includes('<script'))
  assert.match(body,/@font-face\{[^}]+src:url\("data:font\/woff2/)
  await page.goto(pathToFileURL(guide).href,{timeout:85000})
  const result=await page.evaluate(async()=>{
    await document.fonts.ready
    await Promise.all([...document.images].map(i=>i.decode()))
    const overflow=[]
    const pages=[...document.querySelectorAll('.sheet')]
    for(const sheet of pages){
      const fw=sheet.querySelector('footer').getBoundingClientRect()
      const prev=sheet.querySelector('footer').previousElementSibling.getBoundingClientRect()
      const y=prev.bottom-fw.top
      if(y>0)overflow.push([sheet.id,Math.round(y)])
      const bad=[...sheet.querySelectorAll('td,h1,h2,.part strong,.part small')].filter(el=>el.clientWidth+1<el.scrollWidth)
      if(bad.length)overflow.push([sheet.id,bad[0].textContent])
    }
    const parts=[...document.querySelectorAll('tr[data-position]')].map(tr=>[Number(tr.dataset.position),...[...tr.children].slice(2).map(c=>c.textContent)])
    const kitParts=[...document.querySelectorAll('.kit [data-element]')].map(el=>[el.closest('.kit').id.split('-')[0],el.dataset.element,Number(el.dataset.qty)])
    return {overflow,parts,kitParts,total:pages.length,steps:document.querySelectorAll('.step').length,invalidLinks:
      [...document.querySelectorAll('a[href^="#"]')].map(el=>el.hash.slice(1)).filter(id=>!document.getElementById(id))}
  })
  console.log(result.total+' pages, '+result.parts.length+' placements. Overflow findings',result.overflow.slice(0,12))
  assert.equal(result.steps,steps.length)
  assert.deepEqual(result.invalidLinks,[])
  assert.equal(result.parts.length,placements.length)
  const kits=new Map()
  for(const [code,id,n] of result.kitParts){
    if(!kits.has(code))kits.set(code,[])
    for(let i=0;i<n;i++)kits.get(code).push(id)
  }
  for(const [i,p] of placements.entries()){
    const [uid,element,...pos]=result.parts[i]
    const {col,row,plates,degrees}=world.locate(p)
    assert.equal(uid,p.id)
    assert.deepEqual(pos,[String(col),String(row),String(plates),degrees+'°'])
    const ids=element.startsWith('Build ')?kits.get(element.slice(6)):[element]
    assert.deepEqual(ids.toSorted(),item(p.item).components.map(e=>e.id).sort())
  }
  console.log('All placement rows, kit contents, locations, rotations and links agree with the set.')
  await page.pdf({path:pdf,preferCSSPageSize:true,printBackground:true,timeout:180000})
  console.log('Wrote '+((await stat(pdf)).size/1e6).toFixed(2)+' MB PDF at '+pdf)
  assert.deepEqual(result.overflow,[])
  assert.deepEqual(issues,[])
} finally{await browser.close()}
