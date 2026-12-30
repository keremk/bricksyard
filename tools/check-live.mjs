// Exercises the real remote tool protocol against the same website an owner sees.
// Uses the previously installed Chrome browser. No coding-agent or account setup.
// Default is fully local. --production deliberately writes a private test draft.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { readFile,readdir,mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { connect } from './design-client.mjs'
import { parse } from '../src/project/parse.ts'
import { item,parts } from '../src/catalog/parts.ts'
import { report,inventory } from '../src/live/check.ts'
import { porto } from '../src/sets/porto.ts'

const production=process.argv.includes('--production'),village=process.argv.includes('--village'),mobile=process.argv.includes('--mobile')
const site=production?'https://bricksyard.app':'http://127.0.0.1:5191'
const endpoint=production?site+'/mcp':'http://127.0.0.1:5193/mcp'
const output=resolve('.local',production?'live-site':'live-dev')
const show=process.argv.includes('--shots')
const step=s=>console.log('  ✓ '+s)
const redact=t=>String(t).replace(/([a-z0-9-]{10,})\.[\w-]{25,}/gi,'[private]')
const json=async path=>JSON.parse(await readFile(path,'utf8'))
const {client,call,picture,close}=await connect(endpoint)
let browser,page,context
const issues=[],outside=[]
let project,base
const rpc=async(name,args={})=>(await call(name,{project,...args})).value
const change=async(name,args)=>{
  const reply=await rpc(name,args)
  assert.ok(Number.isInteger(reply.revision),name+' must return a revision')
  base=reply.revision
  return reply
}
const expectError=async(name,args,regex)=>{
  const reply=await call(name,{project,...args},true)
  assert.equal(reply.error,true,'Should refuse '+name)
  assert.match(redact(reply.value),regex)
}
const write=(name,text,about)=>change('write_assembly',{base,name,text,about})
const look=async(name,options={})=>{
  const result=await call('look',{project,...options})
  await picture(resolve(output,name+'.jpg'),result)
  assert.ok(result.image.data.length>1500)
}
const see=selector=>page.locator(selector).first().waitFor({state:'visible'})
const click=selector=>page.locator(selector).first().click()
const text=async selector=>(await page.locator(selector).first().innerText()).replace(/\s+/g,' ').trim()
// Shared selects open a list. Pick an entry just as the owner does.
const pick=async(selector,value)=>{
  await click(selector+' button')
  await click('ui-select-item[value="'+value+'"]:visible')
}
const menu=async value=>{await click('#title');await click('ui-menu-item[value="'+value+'"]')}
const exporting=async key=>{await menu('exports');await click('.export-files [data-action='+key+']')}
const ready=()=>see('#workbench[data-ready=true]')
const screenshot=async(name,force=false)=>{
  if(!force&&!show)return
  await page.waitForTimeout(430)
  await page.screenshot({path:resolve(output,name+'.png')})
}
async function download(trigger){
  const next=page.waitForEvent('download')
  await trigger()
  const file=await next
  assert.ok(file.suggestedFilename().endsWith('.brickyard.json'))
  return parse(await json(await file.path()),false)
}
const exportSet=()=>download(()=>exporting('export'))
async function preview(link){
  // Never send the owner URL to another service or print it in the console.
  const parts=new URL(link)
  assert.ok(parts.origin===site&&/^#draft=[\w-]+\.[0-9a-f]{48}$/.test(parts.hash))
  await page.goto(link)
  await see('#live-state[data-state=online]')
}
// The agent gets a message to send as it is, with the owner's link and never the edit key.
function invited(value,link=value.link){
  assert.ok(value.tellOwner?.includes(link),'The agent needs a message with the preview link')
  assert.ok(!value.tellOwner.includes(project))
}
async function open({title,target,policy}){
  const value=(await call('open_project',{title,target,policy})).value
  project=value.project
  base=0
  assert.ok(value.link&&!value.link.includes(project))
  invited(value)
  await preview(value.link)
  return value.link
}
async function verifyTools(){
  const {tools}=await client.listTools()
  // Apps can remember an approval by tool name. A new name, a renamed tool or a stricter
  // annotation could stop an unattended build, so changing this list is a deliberate act.
  const reads=['read_guide','search_bricks','get_status','read_assembly','check_build','look','list_parts','inspect_bricks']
  const writes=['open_project','ask_owner','card_state','propose_layout','start_build','write_assembly','finish_set']
  assert.deepEqual(tools.map(t=>t.name).sort(),[...reads,...writes].sort())
  for(const t of tools){
    assert.deepEqual(t.annotations,{readOnlyHint:reads.includes(t.name),destructiveHint:false,openWorldHint:false},t.name)
    assert.ok(!t._meta?.['anthropic/requiresUserInteraction'],t.name)
    assert.ok(Buffer.byteLength(JSON.stringify(t.inputSchema))<5000,t.name+' has a long schema')
  }
  const {resources}=await client.listResources()
  assert.ok(resources.some(r=>r.uri==='ui://bricks-yard/card'))
  const card=await client.readResource({uri:'ui://bricks-yard/card'})
  assert.ok(card.contents[0].text.includes('<html'))
  assert.match((await call('read_guide',{topic:'workflow'})).value,/approval|approve/)
  const search=(await call('search_bricks',{query:'6451128'})).value
  assert.equal(search.rows[0].code,'2577')
  assert.equal(search.rows[0].color,71)
  assert.equal(search.catalogElements,parts.size)
  assert.equal((await call('search_bricks',{figures:true})).value.choices.length,4)
  assert.match((await call('read_guide',{topic:'catalog'})).value,/^3005 \| Brick 1 × 1 \| 1×1×3 \|.* 29 /m)
  const railing=(await call('search_bricks',{query:'railing'})).value
  assert.ok(railing.total&&/ailings/.test(railing.hint))
  step('Streamable HTTP, unchanged tool names and safety hints, tool discovery, owner cards, real shape and figure lookup')
}

async function smallScreens(){
  const tap=selector=>page.locator(selector).first().tap()
  const viewport=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.waitForTimeout(100)
  }
  await page.goto(site+'/?show=porto-lume')
  await ready()
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await text('#question'),'What if a harbor smelled of lemons?')
  for(const [w,h] of [[320,568],[360,640],[390,844],[430,932],[512,745],[600,900],[568,320],[680,620],[740,800],[768,1024],[844,390],[1024,768],[1261,720],[1440,900]]){
    await viewport(w,h)
    const problems=await page.evaluate(()=>{
      const visible=['.start-top .brand','#how','#my-sets','.start-copy h1','#blank','#design','.start-copy p',
        '#theme','.start-view','.start-bottom','.start-hint','.start-legal'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]).filter(([,r])=>r.width)
      const hits=[]
      for(const [s,r] of visible){
        if(r.left< -2||r.right>innerWidth+2||r.top< -2||r.bottom>innerHeight+2)hits.push(s+' outside')
        for(const [other,b] of visible)
          if(s<other&&Math.min(r.right,b.right)-Math.max(r.left,b.left)>3&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>3)
            hits.push(s+' overlaps '+other)
      }
      const frame=document.querySelector('#start-frame').getBoundingClientRect()
      if(frame.width>innerWidth*.7&&frame.top<document.querySelector('#design').getBoundingClientRect().bottom+3)
        hits.push('camera area under design button')
      return hits
    })
    assert.deepEqual(problems,[],'At '+w+' by '+h+' '+problems.join(', '))
    if(w===568||w===320)await screenshot('start-'+w)
  }
  step('The home page fits 14 screen sizes in portrait and landscape')
  await viewport(390,844)
  await screenshot('start-touch')
  await tap('#design')
  await tap('[data-idea="0"]')
  assert.match(await page.inputValue('#wish'),/reference image/)
  assert.equal(await text('#go'),'Continue with Claude Code')
  assert.equal(await page.locator('[data-connect]:visible').count(),0)
  await page.locator('#go').scrollIntoViewIfNeeded()
  assert.ok(await page.locator('#agent-form').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await screenshot('touch-handoff')
  for(const [w,h] of [[320,568],[390,844],[844,390]]){
    await viewport(w,h)
    for(const id of ['claude','chatgpt','claude-code','codex']){
      await tap('[data-app='+id+']')
      await tap('#go')
      assert.equal(await page.locator('[data-connect]:visible').getAttribute('data-connect'),id)
      assert.ok(await page.locator('#agent-form').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      await tap('[data-back]')
    }
  }
  await viewport(390,844)
  await tap('button[aria-label="Close dialog"]')
  await tap('#open-set')
  await see('#modify')
  await ready()
  await screenshot('set-touch')
  await tap('#modify')
  // A phone has no windows next to each other, so the app gets a tab and nothing is covered.
  await tap('[data-app=claude]')
  await tap('#go')
  await launch('#connected')
  assert.equal(await text('#live-title'),'Porto Lume')
  assert.equal(await page.locator('#live-frame').evaluate(el=>el.clientWidth),390)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.equal(await text('#live-message'),'Press send in Claude Code')
  await screenshot('live-touch')
  await tap('#live-back')
  await see('#modify')
  await ready()
  await tap('[data-action=guide]')
  await see('#bags img')
  assert.equal(await page.locator('#bags .bag').count(),30)
  await tap('#bags [data-bag]:has-text("The golden bell")')
  await tap('#begin')
  await see('#guide .step-part')
  assert.match(await text('#guide'),/The golden bell/)
  assert.match(await text('#guide .access-note'),/blocks access/)
  await screenshot('bell-touch')
  await tap('#bar [data-action=guide]')
  await tap('#bar [data-action=buy]')
  // A country without a store still gets the LEGO list, and asks no store.
  await tap('#ship-to button')
  await tap('ui-select-item[value=""]:visible')
  await tap('#buy-list')
  await see('[data-file="1"]')
  assert.equal(await page.locator('[data-file]').count(),2)
  for(const i of [0,1]){
    const next=page.waitForEvent('download')
    await tap('[data-file="'+i+'"]')
    const file=await next
    assert.deepEqual(await readFile(await file.path()),await readFile('output/porto-lume/porto-lume-pick-a-brick-'+(i+1)+'.csv'))
  }
  await screenshot('parts-touch')
  step('Touch handoff, live page, bell tower section and both exact part downloads')
}

// Real links and windows. The requests are intercepted in this isolated browser
// before they can reach either service. Never open a CLI.
async function follow(link){
  const [tab]=await Promise.all([context.waitForEvent('page'),link.click()])
  await tab.waitForURL(/^https:/)
  const url=new URL(tab.url())
  assert.equal(await tab.evaluate(()=>window.opener),null)
  await tab.close()
  return url
}
// The app opens in its own window, and this one goes on to show the set by itself.
async function launch(button='#go'){
  const url=await follow(page.locator(button))
  await page.waitForURL(/#draft=/)
  await see('#live-state[data-state=online]')
  await see('#live-launch')
  return {url,prompt:url.searchParams.get('prompt'),link:page.url().replace('?cloud','')}
}
async function handoff(){
  const address='https://bricksyard.app/mcp'
  const title=()=>text('.design-dialog ui-dialog-title')
  const main=page.locator('#agent-form .primary:visible')
  const labels=async()=>(await main.allInnerTexts()).map(t=>t.trim())
  const close=()=>page.locator('.design-dialog button[aria-label="Close dialog"]').click()
  const initial='A garden café & terrace, 100% rain #1 🪴'
  // Legacy setup recorded CLI choices, even after only copying a prompt.
  await page.evaluate(()=>localStorage.setItem('brickyard.agent','codex'))
  await click('#how')
  await click('#begin-design')
  await see('#agent-form')
  assert.equal(await title(),'What would you like to build?')
  await see('#wish:focus')
  assert.deepEqual(await page.locator('#agent-form [data-app]:visible').allTextContents(),
    ['Claude Code','ChatGPT','Claude Code CLI','Codex'])
  assert.deepEqual(await labels(),['Continue with Claude Code'])
  assert.equal(await page.locator('#agent-form :is(code,summary,p,ol,select,input):visible').count(),0)
  assert.equal(await page.locator('#agent-form [data-app=claude]').getAttribute('aria-pressed'),'true')
  await screenshot('design')
  await click('[data-idea="1"]')
  await page.fill('#wish',initial)
  await click('[data-idea="0"]')
  const draft=await page.inputValue('#wish')
  assert.ok(draft.startsWith(initial+'\n')&&draft.includes('reference image'))
  await click('#target-toggle')
  await pick('#wish-rule','exact')
  await page.fill('#wish-count','10001')
  await main.click()
  assert.equal(await title(),'What would you like to build?')
  await page.fill('#wish-count','63')
  await click('#target-done')
  for(const [app,name] of [['chatgpt','ChatGPT'],['claude-code','Claude Code CLI'],['codex','Codex'],['claude','Claude Code']]){
    await click('[data-app='+app+']')
    assert.deepEqual(await labels(),['Continue with '+name])
    assert.equal(await page.locator('[data-connect]:visible').count(),0)
    await main.click()
    assert.equal(await title(),'Connect '+name)
    assert.equal(await page.locator('[data-connect]:visible').getAttribute('data-connect'),app)
    const commands=await page.locator('[data-connect]:visible [data-copy]').evaluateAll(nodes=>nodes.map(b=>b.dataset.copy))
    if(app==='claude'){
      assert.deepEqual(commands,[])
      assert.deepEqual(await labels(),['Add to Claude'])
      assert.equal(await text('#connected'),'Already added')
      break
    }
    assert.deepEqual(await labels(),['Open in '+name])
    assert.deepEqual(commands,{chatgpt:[address],'claude-code':['claude mcp add --transport http --scope user bricks-yard '+address],
      codex:['codex mcp add bricks-yard --url '+address,address]}[app])
    if(app==='chatgpt')assert.equal((await follow(page.locator('[data-connect=chatgpt] a'))).pathname,'/plugins')
    await click('[data-back]')
    assert.equal(await page.inputValue('#wish'),draft)
  }
  // Denied clipboard permission still leaves the text to copy.
  await click('[data-back]')
  await click('[data-app=codex]')
  await main.click()
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}))
  await click('[data-connect=codex] [data-copy]')
  await see('#prompt-text')
  assert.equal(await page.inputValue('#prompt-text'),'codex mcp add bricks-yard --url '+address)
  await click('[data-back]')
  await click('[data-app=claude]')
  await main.click()
  await screenshot('design-connect')
  const add=await follow(main)
  assert.equal(add.origin+add.pathname,'https://claude.ai/customize/connectors')
  assert.equal(add.searchParams.get('modal'),'add-custom-connector')
  assert.equal(add.searchParams.get('connectorName'),'Bricks Yard')
  assert.equal(add.searchParams.get('connectorUrl'),address)
  assert.ok(!add.searchParams.has('prompt'))
  assert.deepEqual(await labels(),['Open in Claude Code'])
  const {url,prompt}=await launch('#connected')
  assert.equal(url.origin+url.pathname,'https://claude.ai/code')
  assert.ok(prompt.startsWith('Use the Bricks Yard connector to design this brick set: '+draft.trim()))
  assert.match(prompt,/exactly 63 pieces/)
  assert.ok(!prompt.includes('mcp add')&&!prompt.includes('localhost')&&!prompt.includes('#draft'))
  assert.equal(await text('#live-title'),'New set')
  assert.equal(await text('#live-message'),'Add your picture in Claude Code and press send')
  assert.equal(await page.locator('#live-back:visible').count(),0)
  await screenshot('live-new')
  // The window can be opened again with the same request, also after a reload.
  await page.reload()
  await see('#live-launch')
  assert.equal((await follow(page.locator('#live-launch'))).searchParams.get('prompt'),prompt)
  // From now on this app is one press away, and the others wait behind a link.
  await page.goto(site+'/')
  await ready()
  await click('#design')
  assert.deepEqual(await labels(),['Open in Claude Code'])
  assert.equal(await page.locator('#agent-form [data-app]:visible').count(),0)
  assert.equal(await page.inputValue('#wish'),'')
  await screenshot('design-known')
  await page.fill('#wish',initial)
  await close()
  await click('#design')
  assert.equal(await page.inputValue('#wish'),initial)
  await click('[data-idea="1"]')
  await page.fill('#wish','')
  assert.match((await launch()).prompt,/design a brick set with me/)
  assert.equal(await text('#live-message'),'Press send in Claude Code')
  await page.goto(site+'/')
  await ready()
  await click('#design')
  await click('#other-app')
  await click('[data-app=chatgpt]')
  assert.deepEqual(await labels(),['Continue with ChatGPT'])
  await page.fill('#wish',initial)
  await main.click()
  const gpt=await launch('#connected')
  assert.equal(gpt.url.origin,'https://chatgpt.com')
  assert.ok(gpt.prompt.includes(initial))
  assert.equal(await page.locator('#live-note:visible').count(),0)
  await page.goto(site+'/')
  await ready()
  await click('#design')
  assert.deepEqual(await labels(),['Open in ChatGPT'])
  await click('#other-app')
  await click('[data-app=claude]')
  assert.deepEqual(await labels(),['Open in Claude Code'])
  await page.fill('#wish','A 500-piece castle with a drawbridge')
  // A blocked window doesn't stop anything. The live page has the button.
  await page.evaluate(()=>{window.open=()=>null})
  await click('#go')
  await see('#live-state[data-state=online]')
  assert.equal(await text('#live-message'),'Open Claude Code to start')
  const typed=(await follow(page.locator('#live-launch'))).searchParams.get('prompt')
  assert.ok(typed.includes('500-piece')&&!typed.includes('2500'))
  assert.equal(await text('#live-message'),'Press send in Claude Code')
  // A failed request closes the window again and keeps what was typed.
  await page.goto(site+'/')
  await ready()
  await click('#design')
  await page.fill('#wish',initial)
  const offline=route=>route.fulfill({status:200,body:'{}'})
  await context.route('**/connect/fork*',offline)
  const [failed]=await Promise.all([context.waitForEvent('page'),click('#go')])
  if(!failed.isClosed())await failed.waitForEvent('close')
  assert.match(await text('#agent-status'),/^Couldn’t open Claude Code/)
  assert.equal(await page.inputValue('#wish'),initial)
  await context.unroute('**/connect/fork*',offline)
  await close()
  step('The app opens in its own window, this one moves on, connecting is asked once, and blocked or failed launches recover')
}

// The front page moves through the sets until someone picks one or moves the
// camera. Every case gets its own fresh page, and all of them wait together.
async function turns(){
  const middle=async p=>{
    const area=await p.locator('#start-frame').boundingBox()
    return [area.x+area.width/2,area.y+area.height/2]
  }
  const castle='Medieval Castle',village='Italian Coastal Village',houses='Istanbul Waterfront Houses',ride='Bangkok Tuk Tuk'
  const cases={
    'left alone':[village,async()=>{}],
    'a link to one set':[houses,async()=>{},'?show=arnavutkoy'],
    'reduced motion':[castle,async()=>{},'','reduce'],
    'an open dialog':[castle,p=>p.locator('#how').click()],
    'next':[village,p=>p.locator('#next-sample').click()],
    'previous':[ride,p=>p.locator('#previous-sample').click()],
    ...(mobile?{
      'one finger':[castle,async p=>p.touchscreen.tap(...await middle(p))],
    }:{
      'an arrow key':[ride,p=>p.keyboard.press('ArrowLeft')],
      'rotating':[castle,async p=>{
        const [x,y]=await middle(p)
        await p.mouse.move(x,y)
        await p.mouse.down()
        await p.mouse.move(x+40,y+10,{steps:4})
        await p.mouse.up()
      }],
      'zooming':[castle,async p=>{
        await p.mouse.move(...await middle(p))
        await p.mouse.wheel(0,-120)
      }],
      'resetting the view':[castle,p=>p.locator('#reset-camera').click()],
      'about to open the set':[castle,p=>p.locator('#open-set').hover()],
      'tabbing to the buttons':[castle,async p=>{
        await p.locator('#previous-sample').focus()
        await p.keyboard.press('Tab')
      }]
    })
  }
  const waits=new Set(['an open dialog','about to open the set'])
  await Promise.all(Object.entries(cases).map(async([about,[expected,act,query='',reducedMotion='no-preference']])=>{
    const p=await context.newPage()
    p.on('pageerror',err=>issues.push(redact(err.message)))
    await p.emulateMedia({reducedMotion})
    await p.goto(site+'/'+query)
    await p.locator('#loading').waitFor({state:'hidden'})
    const name=()=>p.locator('#sample-name').textContent()
    const spoken=()=>p.locator('.showcase-switch div').getAttribute('aria-live')
    await act(p)
    // One turn takes six seconds. This is long enough for one and never two.
    await p.waitForTimeout(8500)
    assert.equal(await name(),expected,'Front page: '+about)
    assert.equal(await p.locator('.changing').count(),0,'Front page: '+about)
    const moving=about==='left alone'||about==='tabbing to the buttons'||waits.has(about)
    assert.equal(await spoken(),moving?'off':'polite','Front page: '+about)
    if(waits.has(about)){
      // Closing the dialog or moving away starts a full turn again.
      if(about==='an open dialog')await p.locator('button[aria-label="Close dialog"]').click()
      else await p.mouse.move(5,5)
      await p.waitForTimeout(3000)
      assert.equal(await name(),expected,'Front page after '+about)
      await p.waitForTimeout(5500)
      assert.equal(await name(),village,'Front page after '+about)
    }
    await p.close()
  }))
  await page.bringToFront()
  step('The front page moves through the sets, waits while busy and stops for '+(mobile?'a finger':'the buttons, keys and camera'))
}

async function landing(){
  await page.goto(site+'/?show=alderwick')
  await ready()
  await see('#start')
  assert.equal(await text('#sample-name'),'Medieval Castle')
  assert.equal(await text('#question'),'What if a castle had a market day?')
  await screenshot('home')
  const theme=()=>page.evaluate(()=>document.documentElement.dataset.theme)
  assert.equal(await theme(),'light')
  await click('#theme')
  assert.equal(await theme(),'dark')
  await screenshot('dark')
  await click('#previous-sample')
  assert.equal(await text('#question'),'What if your ride home wore flowers?')
  await click('#next-sample')
  await click('#next-sample')
  assert.equal(await text('#sample-name'),'Italian Coastal Village')
  assert.equal(await text('#question'),'What if a harbor smelled of lemons?')
  await click('#theme')
  await handoff()
  await page.goto(site+'/?show=porto-lume')
  await ready()
  await click('#open-set')
  await see('#modify')
  await ready()
  assert.equal(await text('#name'),'Porto Lume')
  assert.match(await text('#meter'),/2,500/)
  await see('#drawer')
  assert.equal(await text('#modify'),'Modify with AI')
  assert.equal(new URL(page.url()).search,'?sample=porto-lume')
  await screenshot('set')
  await click('[data-action=guide]')
  await see('#bags img')
  assert.match(await text('#bags'),/Porto Lume|Ligurian Sea/)
  await screenshot('bags')
  await click('#begin')
  await see('#guide .step-part')
  await screenshot('step')
  await click('#bar [data-action=guide]')
  await see('#modify')
  await see('#drawer')
  assert.ok(!new URL(page.url()).searchParams.has('set'),'Looking around must not make a copy')
  await click('#meter')
  await page.fill('#set-name','My own coastline')
  await click('#settings [type=submit]')
  await see('#status:has-text("Saved")')
  const edited=page.url()
  assert.ok(new URL(edited).searchParams.has('set'),'The first change makes a copy')
  await page.reload()
  await ready()
  assert.equal(await text('#name'),'My own coastline')
  await page.goto(site+'/?sample=porto-lume')
  await ready()
  assert.equal(await text('#name'),'Porto Lume')
  assert.deepEqual((await exportSet()).pieces,porto().pieces)
  await page.goto(edited)
  await ready()
  assert.equal(await text('#name'),'My own coastline')
  step('Both themes, interactive bags and steps, a copy on the first change, reload and clean original')
}
const layout={width:16,depth:16,summary:'A garden pavilion with four white columns on a stone terrace.',
  blocks:[{name:'Terrace',x:0,z:0,w:16,d:16,h:3,color:'#d7c6a9'},
    {name:'Pavilion',x:4,z:4,w:8,d:8,y:3,h:12,color:'#fffef2'},
    {name:'Roof',x:3,z:3,w:10,d:10,y:15,h:13,color:'#a74738',shape:'gable'}]}
async function pavilion(){
  const homepage=await context.newPage()
  await homepage.goto(site+'/')
  await homepage.waitForSelector('#start #workbench[data-ready=true]')
  await page.bringToFront()
  await page.goto(site+'/')
  await ready()
  const link=await open({title:'Garden pavilion',target:63,policy:'exact'})
  const values=(await call('read_guide',{topic:'example'})).value
  const [ground,roof]=values.match(/export default function\(k\)\s*\{[^}]+\}/g)
  const q=await rpc('ask_owner',{understood:'Four white columns, a tiled roof and an open terrace.',table:{width:128,depth:128},
    questions:[{id:'color',question:'Which color for the roof?',options:[{label:'Red'},{label:'Blue'}],suggested:['Red']}]})
  assert.equal(q.card,'questions')
  assert.equal(q.link,link)
  invited(q,link)
  const args={project,answers:{number:q.number,choices:{color:['Red']},table:{width:128,depth:128}}}
  const answers=await call('card_state',args)
  assert.equal(answers.value.answers.choices.color[0],'Red')
  assert.equal((await rpc('get_status')).asked.answers.choices.color[0],'Red')
  await expectError('write_assembly',{name:'01-base.js',text:ground,about:'Too early.'},/approve/)
  await expectError('propose_layout',{base,...layout,width:8},/exceeds/)
  const features=[{name:'White columns',look:'Four square white columns.',build:'2 × 2 white bricks, 3003 in 15.'},
    {name:'Tiled roof',look:'Terracotta tiles.',build:'Dark red slopes, since there is no terracotta.'}]
  const proposed=await call('propose_layout',{project,base,...layout,features,
    sections:[{name:'Stone terrace',pieces:10},{name:'Garden pavilion',pieces:50}]})
  base=proposed.value.revision
  invited(proposed.value,link)
  await picture(resolve(output,'pavilion-plan.jpg'),proposed)
  await see('#live-legend')
  await screenshot('pavilion-proposal')
  const first=base
  await change('propose_layout',{base,...layout,summary:'Include an overhanging pitched roof.'})
  await expectError('start_build',{revision:first},/revision/)
  invited(await change('start_build',{revision:base}),link)
  await expectError('write_assembly',{name:'01-base.js',text:'export default {',about:'Typo.'},/syntax/)
  step('owner feedback, 3D composition, revised approval, stale-write and syntax checks')
  await write('01-base.js',ground,'The stone terrace is ready.')
  const r=await rpc('check_build')
  assert.equal(r.count,4)
  assert.equal(r.ok,false)
  await expectError('finish_set',{revision:base,about:'Too soon.'},/check_build/)
  assert.deepEqual(r.budget,{sections:[{name:'Stone terrace',planned:10,used:4},{name:'Garden pavilion',planned:50,used:0}],unplanned:0,onCourseFor:60})
  await write('02-pavilion.js',roof,'The roof rests on four columns.')
  const good=base
  await expectError('finish_set',{revision:good,about:'Unchecked.'},/check_build/)
  assert.ok((await rpc('check_build')).ok)
  await look('garden',{view:'home'})
  await write('02-pavilion.js',roof.replace('y+12','y+11'),'Review the support height.')
  await expectError('check_build',{},/Overlaps|support/)
  await see('#live-chapter.issue')
  await screenshot('pavilion-correction')
  await expectError('finish_set',{revision:base,about:'Out of order.'},/check_build/)
  const history=await rpc('read_assembly',{name:'02-pavilion.js'})
  assert.ok(history.earlier.includes(good))
  assert.equal((await rpc('read_assembly',{name:'02-pavilion.js',revision:good})).text,roof)
  await change('write_assembly',{base,name:'02-pavilion.js',restore:good,about:'The roof is supported again.'})
  // One report names every color that isn't stocked, and a small edit repairs them.
  const wrong=roof.replace('k.brick(15,','k.brick(9999,').replace('k.roof(320,','k.roof(9998,')
  await write('02-pavilion.js',wrong,'Two colors that do not exist.')
  const several=await call('check_build',{project},true)
  assert.ok(several.error&&/9999/.test(several.value)&&/9998/.test(several.value),several.value)
  await expectError('look',{},/check_build/)
  await expectError('write_assembly',{name:'02-pavilion.js',edits:[{find:'k.',replace:'q.'}],about:'Ambiguous.'},/places/)
  await expectError('write_assembly',{name:'02-pavilion.js',edits:[{find:'9999',replace:'15'},{find:'nowhere',replace:''}],about:'Half right.'},/nothing/)
  await change('write_assembly',{base,name:'02-pavilion.js',edits:[{find:'9999',replace:'15'},{find:'9998',replace:'320'}],about:'Both colors are in stock.'})
  assert.equal((await rpc('read_assembly',{name:'02-pavilion.js'})).text,roof)
  await write('shared/temp.js','export const count=1','Review the measurements.')
  await change('write_assembly',{base,name:'shared/temp.js',remove:true,about:'The review is complete.'})
  await preview(link)
  await page.reload()
  await see('#live-state[data-state=online]')
  const checked=await rpc('check_build')
  assert.ok(checked.ok&&checked.count===63&&checked.groups===1)
  const cutaway=await call('look',{project,below:12,sections:['Garden pavilion']})
  assert.match(cutaway.value,/only Garden pavilion, below plate 12/)
  await picture(resolve(output,'garden-cutaway.jpg'),cutaway)
  assert.match(await text('#live-count'),/63/)
  await expectError('look',{shot:'Nowhere'},/Pavilion/)
  const match=[{feature:'White columns',result:'matched'},{feature:'tiled roof',result:'substituted',note:'Dark red instead of terracotta.'}]
  // A cutaway doesn't count as seeing the whole model.
  await expectError('finish_set',{revision:base,about:'Not compared.',match},/Photograph the whole/)
  assert.match((await call('look',{project,shot:'pavilion'})).value,/ Pavilion$/)
  await expectError('finish_set',{revision:base,about:'No verdict.',match:match.slice(0,1)},/Tiled roof/)
  await expectError('finish_set',{revision:base,about:'No reason.',match:[match[0],{...match[1],note:undefined}]},/note/)
  await look('garden-back',{view:'back',light:'dusk'})
  const final=await change('finish_set',{revision:base,about:'A garden pavilion with four white columns.',match})
  assert.deepEqual(final.match,match)
  assert.equal(final.report.count,63)
  await see('#live-open')
  const model=await download(()=>click('#live-download'))
  const {budget:shares,...audited}=checked
  assert.equal(shares.onCourseFor,63)
  assert.deepEqual(report(model,'exact'),audited)
  await screenshot('pavilion-ready')
  await click('#live-open')
  await see('#modify')
  await ready()
  assert.equal(await text('#name'),'Garden pavilion')
  const local=(await exportSet())
  assert.deepEqual(local.pieces,model.pieces)
  await homepage.bringToFront()
  await homepage.click('#my-sets')
  await homepage.waitForSelector('.project button:has-text("Garden pavilion")')
  await homepage.close()
  step('invalid placement, recovery, revision history, reconnect, visual checks and a verified 63-piece set')
  return local
}

// Press the button like the owner does, then pick the request up like their agent.
async function handover(){
  // Only a browser that never opened Claude Code from here asks about connecting it.
  const first=(await text('#go')).startsWith('Continue')
  if(first)await click('#go')
  const {url,prompt,link}=await launch(first?'#connected':'#go')
  assert.equal(url.origin+url.pathname,'https://claude.ai/code')
  const code=prompt.match(/one-time project value is ([a-z0-9-]+\.once-[\w-]{32})/)?.[1]
  assert.ok(code&&!link.includes(code)&&!prompt.includes('#draft'))
  const status=(await call('get_status',{project:code})).value
  project=status.project
  base=status.draft.revision
  assert.ok(project&&project!==code&&link===status.link&&!prompt.includes(project))
  // The page is open already, so there is no link to send.
  assert.equal(status.tellOwner,undefined)
  await see('#live-chapter:has-text("Connected")')
  assert.equal(await page.locator('#live-launch:visible').count(),0)
  assert.ok(!(await page.evaluate(()=>sessionStorage.getItem('brickyard.launch'))).includes(code),'A used code is forgotten')
  await expectError('get_status',{project:code},/already used/)
  const fresh=await rpc('get_status')
  assert.equal(fresh.draft.id,status.draft.id)
  return {prompt,...fresh}
}
async function newSet(){
  await page.goto(site+'/')
  await ready()
  await click('#design')
  await page.fill('#wish','A garden pavilion with four white columns.')
  const {draft}=await handover()
  assert.ok(!draft.seeded)
  assert.match(await text('#live-message'),/is planning your set$/)
  assert.equal(await text('#live-wait'),'Your set takes shape here')
  await expectError('propose_layout',{base,...layout},/title/)
  await expectError('write_assembly',{base,name:'01-base.js',text:'export default function(k){}',about:'Too early.'},/approve/)
  await change('propose_layout',{base,title:'Tea pavilion',...layout})
  await see('#live-legend')
  assert.equal(await text('#live-title'),'Tea pavilion')
  assert.match(await text('#live-note'),/^Approve it in Claude Code/)
  await screenshot('live-new-layout')
  step('A new set from the website starts empty, gets its name with the layout and waits for approval')
}

async function fork(original){
  // Make a manual change outside the agent's requested work.
  await click('#tools [data-action=paint]')
  await click('#paints [data-action=replace-all]')
  await see('#preview-part canvas')
  await pick('#old-color','320')
  await click('[data-replace="272"]')
  await click('#repaint [type=submit]')
  const modified=await exportSet(),url=page.url()
  assert.equal(modified.id,original.id)
  assert.ok(modified.pieces.some((p,i)=>item(p.item).color===272&&item(original.pieces[i].item).color===320))
  await click('#modify')
  await page.fill('#wish','Change just one white column brick to yellow. Keep my blue roof.')
  await click('#target-toggle')
  await pick('#wish-rule','at-most')
  await page.fill('#wish-count','80')
  await click('#target-done')
  const status=await handover()
  assert.equal(await text('#live-title'),'Garden pavilion')
  assert.match(await text('#live-message'),/is looking at your set$/)
  assert.match(await text('#live-count'),/63/)
  assert.ok(status.prompt.includes('at most 80 pieces')&&status.prompt.includes('Keep my blue roof'))
  assert.ok(status.draft.seeded)
  assert.equal(status.draft.target,80)
  assert.equal(status.draft.policy,'at-most')
  const result=await rpc('inspect_bricks',{stage:1})
  const chosen=result.rows.find(q=>q.color===15&&q.code==='3003')
  assert.ok(chosen)
  assert.ok(result.rows.some(q=>q.color===272))
  // An existing set needs no layout. One for a larger change is drawn over it.
  await change('propose_layout',{base,...layout,target:80,policy:'at-most'})
  await see('#live-legend')
  assert.match(await text('#live-count'),/63/)
  await change('start_build',{revision:base})
  await write('01-column.js','export default function(k){ k.recolor('+chosen.id+',14) }','One yellow accent on a column.')
  const r=await rpc('check_build')
  assert.ok(r.ok&&r.count===63&&r.groups===1)
  assert.equal(await text('#live-chapter'),'Changing your set')
  assert.match(await text('#live-note'),/^1 changed/)
  await look('garden-redesigned')
  await change('finish_set',{revision:base,about:'Finished with your blue roof and one yellow brick.'})
  await see('#live-open')
  const output=await download(()=>click('#live-download'))
  assert.ok(output.limit&&output.target===80)
  assert.ok(output.id!==modified.id)
  const expected=modified.pieces.map(q=>q.id===chosen.id?{...q,item:item(q.item).variants.find(v=>v.color===14).id}:q)
  assert.deepEqual(output.pieces,expected)
  await page.goto(url)
  await ready()
  assert.deepEqual((await exportSet()).pieces,modified.pieces)
  step('Modify with AI preserved a manually recolored roof and the original project, and applied the new limit')
}

async function replay(){
  const folder='examples/porto-lume'
  const {title,target,policy,...layout}=await json(folder+'/layout.json')
  await open({title,target,policy})
  const reply=await call('propose_layout',{project,base,...layout})
  base=reply.value.revision
  await picture(resolve(output,'porto-proposal.jpg'),reply)
  await change('start_build',{revision:base})
  const names=(await readdir(folder,{recursive:true})).filter(n=>n.endsWith('.js')).sort()
  const helpers=names.filter(name=>name.startsWith('shared/'))
  const sections=names.filter(name=>!helpers.includes(name))
  for(const name of [...helpers,...sections]){
    const source=await readFile(folder+'/'+name,'utf8')
    const section=source.match(/k\.section\(['"]([^'"]*)/)?.[1]
    await write(name,source,section||'Preparing shared construction details.')
    if(!helpers.includes(name)){
      const audit=await rpc('check_build')
      console.log('    '+name+' · '+audit.count.toLocaleString('en-US')+' pieces')
      if(audit.notes.some(n=>!/target/.test(n)))console.log(audit.notes.slice(0,2))
    }
  }
  const audit=await rpc('check_build')
  assert.ok(audit.ok&&audit.count===target&&target===2500&&audit.groups===1&&audit.weak===0)
  if(!production){
    assert.ok(audit.advisoryCount>12)
    const page=await rpc('check_build',{advisoryStart:12})
    assert.deepEqual(page,report(porto(),policy,12))
    assert.notDeepEqual(page.advisories,audit.advisories)
  }
  const rows=[]
  do{
    const reply=await rpc('list_parts',{start:rows.length,limit:100})
    rows.push(...reply.rows)
    if(rows.length===reply.total)break
    assert.ok(reply.rows.length)
  }while(rows.length<=parts.size)
  assert.equal(rows.reduce((n,r)=>n+r.quantity,0),2500)
  for(const view of ['home','front','back','top'])await look('porto-'+view,{view})
  await look('porto-dusk',{view:'home',light:'dusk'})
  await change('finish_set',{revision:base,about:'Porto Lume is ready. Explore the village or start building section by section.'})
  await see('#live-open')
  const model=await download(()=>click('#live-download'))
  assert.deepEqual(report(model,policy),audit)
  assert.deepEqual(inventory(model),rows)
  const sample=porto()
  assert.deepEqual(model,{...sample,id:model.id})
  await screenshot('porto-ready')
  if(!production){
    const folder='.local/porto-lume'
    await mkdir(folder,{recursive:true})
    for(const [name,value] of Object.entries({'mcp.json':model,'mcp-bom.json':rows,'mcp-check.json':audit}))
      await writeFile(folder+'/'+name,JSON.stringify(value)+'\n')
  }
  step('The complete Italian Coastal Village built through MCP matches the shipped project and orders')
  if(process.argv.includes('--edit-village'))await editVillage(model)
}

async function editVillage(model){
  await click('#live-open')
  await see('#modify')
  await ready()
  await click('#modify')
  await page.fill('#wish','Change the first glazed window at the left of the foundation to dark green. Preserve every other detail.')
  await click('#target-toggle')
  await pick('#wish-rule','exact')
  await click('#target-done')
  const {draft}=await handover()
  assert.ok(draft.seeded&&draft.policy==='exact'&&draft.target===2500)
  const {rows}=await rpc('inspect_bricks',{box:[0,3,5,1,2,6]})
  const target=rows.find(p=>p.code==='glazed'&&p.color===70)
  assert.ok(target)
  await write('01-window.js','export default function(k){ k.recolor('+target.id+',288) }','A dark green frame on one glazed window.')
  const audit=await rpc('check_build')
  assert.ok(audit.ok&&audit.count===2500)
  await look('porto-adjustment',{center:[1,3,4],offset:[-12,3,4],light:'day'})
  await change('finish_set',{revision:base,about:'One green window frame. Every other piece remains in place.'})
  await see('#live-open')
  const edited=await download(()=>click('#live-download'))
  const expected=model.pieces.map(p=>p.id===target.id?{...p,item:'glazed:288'}:p)
  assert.deepEqual(edited.pieces,expected)
  assert.deepEqual(edited.shots,model.shots)
  assert.deepEqual(edited.stages,model.stages)
  step('A 2,500-piece set stayed on screen and took exactly one requested window change, without a layout')
  await click('#live-open')
  await see('#modify')
  await ready()
  const downloading=page.waitForEvent('download')
  await exporting('portable')
  const file=await downloading
  const path=resolve(output,'private-test.html')
  await file.saveAs(path)
  const html=await readFile(path,'utf8')
  assert.ok(!html.includes(project),'Private project credentials are never portable')
  const offline=await browser.newContext({offline:true,viewport:{width:1176,height:840},acceptDownloads:true})
  page=await offline.newPage()
  page.on('pageerror',err=>issues.push(redact(err.message)))
  page.on('request',req=>{if(/^https?:/.test(req.url()))outside.push('unexpected offline request')})
  await page.goto(pathToFileURL(path).href)
  await see('#bags img')
  await click('#begin')
  await see('#guide .step-part')
  await click('#bar [data-action=guide]')
  const portable=await exportSet()
  assert.deepEqual(portable.pieces,expected)
  step('The downloaded interactive guide opened offline and contained the same edited placements')
}

try{
  await mkdir(output,{recursive:true})
  console.log('Checking '+site)
  await verifyTools()
  browser=await chromium.launch({channel:process.env.CHROME_CHANNEL??'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  context=await browser.newContext({viewport:{width:1420,height:912},acceptDownloads:true,
    ...(mobile?{hasTouch:true,isMobile:true,deviceScaleFactor:1.25}:{})})
  await context.route(/^https:\/\/(claude\.ai|chatgpt\.com)\//,route=>route.fulfill({body:'ok'}))
  // A mobile export check never needs to contact the storefront.
  await context.route('**/connect/lego-listings',route=>{
    const {market,ids}=route.request().postDataJSON()
    return route.fulfill({json:{market,listings:ids.map(id=>({id,status:'available'})),checked:Date.now()}})
  })
  // Private copies for local checks must stay on the local connector.
  if(!production)await context.route(site+'/connect/fork?cloud',route=>route.continue({url:site+'/connect/fork'}))
  page=await context.newPage()
  page.setDefaultTimeout(18000)
  page.on('pageerror',err=>issues.push(redact(err.message)))
  page.on('console',msg=>{
    if(msg.type()==='error'||/WebGL.*(ERROR|INVALID_|failed)/i.test(msg.text()))issues.push(redact(msg.text().slice(0,360)))
  })
  page.on('response',response=>{
    if(response.status()<400)return
    const url=new URL(response.url())
    const route=url.pathname.startsWith('/connect/')?'/connect/…':url.pathname
    const info=response.headers()
    issues.push([response.status(),redact(route),info['cf-cache-status'],info['cf-ray']?.split('-').at(-1)].join(' '))
  })
  page.on('request',req=>{
    const loc=new URL(req.url())
    if(loc.pathname==='/connect/lego-listings'&&loc.origin===new URL(endpoint).origin)return
    if(/^https?:$/.test(loc.protocol)&&loc.origin!==site)outside.push(loc.origin)
  })
  if(mobile){
    await turns()
    await smallScreens()
  }else if(village)await replay()
  else{
    await turns()
    await landing()
    const model=await pavilion()
    await fork(model)
    await newSet()
  }
  assert.deepEqual(issues,[])
  assert.deepEqual(outside,[])
  step('No unexpected network or browser errors')
}catch(error){
  if(page)await screenshot('failure',true).catch(()=>{})
  console.error(redact(error.stack??error).slice(0,1750))
  if(issues.length)console.error(issues.slice(0,4))
  process.exitCode=1
}finally{
  await browser?.close()
  await close()
}
