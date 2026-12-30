// Check the analytics banner and everything that would be sent to PostHog. Nothing reaches it:
// the check answers those requests itself. Run it on the built site. --shots saves pictures.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright-core'
import { serveSite } from './site.mjs'

const shots=process.argv.includes('--shots')
if(shots)await mkdir('.local/analytics',{recursive:true})
// Playwright doesn't see what a page sends while it closes, so that goes to this server instead.
const collected=new Map()
const {origin,close}=await serveSite((path,request,response)=>{
  if(!path.startsWith('/collect/'))return false
  const parts=[]
  request.on('data',part=>parts.push(part))
  request.on('end',()=>{
    collected.get(path.slice(9))(Buffer.concat(parts))
    response.writeHead(204).end()
  })
  return true
})
// Both the app and PostHog ignore automated browsers, so this one hides that it is one.
const options={channel:'chrome',headless:true}
const agent='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const browser=await chromium.launch({...options,args:['--disable-blink-features=AutomationControlled','--user-agent='+agent]})
const failures=[]

function decode(body){
  if(!body)return []
  const text=body[0]===0x1f?gunzipSync(body).toString():body.toString()
  const value=JSON.parse(text.startsWith('data=')?Buffer.from(decodeURIComponent(text.slice(5)),'base64').toString():text)
  return Array.isArray(value)?value:value.batch??[value]
}
// A new visitor
async function visitor(options={}){
  const context=await browser.newContext({viewport:{width:1280,height:800},acceptDownloads:true,...options})
  const events=[]
  let requests=0
  const receive=body=>{
    requests++
    events.push(...decode(body))
  }
  const name=String(collected.size)
  collected.set(name,receive)
  await context.addInitScript(collector=>{
    const send=navigator.sendBeacon
    navigator.sendBeacon=(url,data)=>send.call(navigator,String(url).startsWith('https://eu.i.posthog.com/')?collector:url,data)
  },origin+'/collect/'+name)
  // Nothing else may leave this computer either.
  await context.route(url=>/^https?:$/.test(url.protocol)&&url.origin!==origin,route=>route.fulfill({status:200,contentType:'text/html',body:''}))
  await context.route('https://eu.i.posthog.com/**',async route=>{
    receive(route.request().postDataBuffer())
    await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{status:1}})
  })
  // Neither store answers, and the online draft is a made-up one.
  for(const path of ['brick-quote','lego-listings'])await context.route('**/connect/'+path,route=>route.fulfill({status:502,json:{}}))
  const page=await context.newPage()
  page.on('pageerror',e=>failures.push(e.message))
  page.on('console',m=>m.type()==='error'&&!/status of 502/.test(m.text())&&failures.push(m.text()))
  return {
    context,page,events,
    requests:()=>requests,
    named:name=>events.filter(e=>e.event===name),
    async sent(name,count=1){
      for(let i=0;i<100&&this.named(name).length<count;i++)await page.waitForTimeout(100)
      assert.equal(this.named(name).length,count,`${count} × ${name}, got ${JSON.stringify(events.map(e=>[e.event,e.properties.section]))}`)
      return this.named(name).at(-1).properties
    },
    open:query=>page.goto(origin+query),
    ready:()=>page.waitForSelector('#workbench[data-ready=true]',{timeout:60_000}),
    keys:()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>/^(ph_|__ph)|analytics/.test(k)).sort())
  }
}
const banner='#analytics-banner'
const fetched=()=>performance.getEntriesByType('resource').some(r=>/\/posthog-/.test(r.name))
const loaded=page=>page.waitForFunction(fetched)
const pick=(props,...names)=>names.map(name=>props[name])

try{
  // No answer: anonymous page views, sent on leaving, and nothing stored.
  let v=await visitor()
  await v.open('/?utm_source=friend&gclid=secret')
  await v.page.waitForSelector(banner)
  await loaded(v.page)
  await v.page.waitForTimeout(800)
  assert.equal(v.requests(),0,'Page views wait for the answer')
  await v.open('/?sample=alderwick&light=dusk')
  await v.ready()
  await v.page.click('#bar [data-action=guide]')
  await v.page.waitForSelector('#steps:visible')
  await v.open('/?privacy')
  await v.sent('$pageview',3)
  for(const e of v.events)assert.equal(e.event,'$pageview')
  const [home,build,guide]=v.events.map(e=>e.properties)
  assert.equal(home.section,'home')
  assert.equal(home.utm_source,'friend')
  assert.equal(home.$current_url,origin+'/?utm_source=friend')
  assert.deepEqual(pick(build,'section','set'),['build','alderwick'])
  assert.deepEqual(pick(guide,'section','set'),['instructions','alderwick'])
  for(const props of [home,build,guide]){
    assert.equal(props.surface,'bricksyard')
    assert.equal(props.$geoip_disable,true)
    assert.ok(props.$cookieless_mode)
    for(const name of ['title','$browser','$os','$screen_width','$referrer','$timezone','gclid','$set','$set_once'])
      assert.ok(!(name in props),name+' must not be sent before a Yes')
  }
  assert.deepEqual(await v.keys(),[],'Nothing is stored before an answer')
  assert.ok(await v.page.isVisible(banner),'Every page asks')
  await v.context.close()
  console.log('  ✓ without an answer, only bare page views are counted, on leaving')

  // Yes: the waiting page view is sent once, then the events.
  v=await visitor()
  await v.open('/')
  await v.page.click(banner+' [data-choice=yes]')
  let props=await v.sent('$pageview')
  assert.equal(props.section,'home')
  assert.ok(!props.$cookieless_mode,'A Yes counts with the identifier')
  assert.ok((await v.keys()).some(k=>k.startsWith('ph_')))
  assert.equal(await v.page.locator(banner).count(),0)

  // From a request to a set, with a made-up draft
  const [id,key]=['fjord-harbor-1234','5ec4e7'.repeat(8)]
  await v.context.route('**/connect/fork',route=>route.fulfill({json:{handoff:'one-time-code-77',link:`${origin}/#draft=${id}.${key}`}}))
  let socket
  const head={id,revision:1,phase:'brief',target:900,title:'Grandma’s boathouse',about:'A red boathouse',policy:'about',joined:false}
  const draft=change=>socket.send(JSON.stringify({type:'draft',draft:Object.assign(head,change),names:[],files:{}}))
  await v.page.routeWebSocket(/\/connect\//,ws=>{
    socket=ws
    ws.onMessage(message=>{if(/"hello"/.test(message))draft({})})
  })
  await v.page.click('#design')
  await v.page.fill('#wish','My secret garden harbor')
  await v.page.click('#go')
  assert.equal((await v.sent('design_opened')).kind,'new')
  assert.equal((await v.sent('connect_opened')).app,'claude')
  await v.page.click('#connected')
  assert.deepEqual(pick(await v.sent('design_sent'),'app','kind','section'),['claude','new','home'])
  props=await v.sent('$pageview',2)
  assert.deepEqual(pick(props,'section','set'),['live','own'])
  await v.page.waitForFunction(()=>document.querySelector('#live-title').textContent.includes('boathouse'))
  socket.send(JSON.stringify({type:'joined',by:'Claude'}))
  assert.deepEqual(pick(await v.sent('design_progress'),'step','app','kind'),['connected','claude','new'])
  draft({revision:2,phase:'layout',joined:true,layout:{width:32,depth:32,blocks:[{name:'Boathouse',color:'#b4232a',x:4,y:4,z:0,w:12,d:10,h:9}]}})
  assert.equal((await v.sent('design_progress',2)).step,'layout')

  // The editor, the instructions and an order
  await v.open('/?sample=alderwick')
  await v.ready()
  assert.equal(await v.page.locator(banner).count(),0,'One answer is enough')
  assert.deepEqual(pick(await v.sent('$pageview',3),'section','set'),['build','alderwick'])
  await v.open('/?sample=alderwick&instructions&bag=1&step=1')
  await v.ready()
  assert.equal((await v.sent('$pageview',4)).section,'instructions')
  await v.page.click('#step-built')
  assert.deepEqual(pick(await v.sent('steps_built'),'share','set'),['0%','alderwick'])
  await v.page.click('#bar [data-action=guide]')
  assert.equal((await v.sent('$pageview',5)).section,'build')
  await v.page.locator('#workbench').focus().catch(()=>{})
  await v.page.keyboard.press('Meta+a')
  await v.page.keyboard.press('Delete')
  assert.deepEqual(pick(await v.sent('set_edited'),'what','set'),['removed','alderwick'])
  await v.page.click('[data-action=undo]')
  await v.page.click('#bar [data-action=buy]')
  assert.deepEqual(pick(await v.sent('$pageview',6),'section','set'),['buy','own'],'A changed set is the visitor’s own')
  await v.page.click('#buy-check')
  assert.deepEqual(pick(await v.sent('prices_checked'),'country','failed'),['us','lego and service'])
  await v.page.click('#buy-list')
  const download=v.page.waitForEvent('download')
  await v.page.click('[data-file="0"]')
  await download
  assert.equal((await v.sent('order_downloaded')).store,'lego')
  assert.equal(v.named('set_edited').length,1,'Undo is not an edit')
  const own=new URL(v.page.url()).searchParams.get('set')
  assert.ok(own,'The copy has an ID of its own')

  // Change it to No from the help dialog: the identifier goes, and nothing more is sent.
  await v.open('/?set='+own)
  await v.ready()
  assert.deepEqual(pick(await v.sent('$pageview',7),'section','set'),['build','own'])
  const everything=JSON.stringify(v.events)
  for(const secret of ['secret garden','boathouse','one-time-code',id,key,own,'My Alderwick'])
    assert.ok(!everything.includes(secret),secret+' must stay in the browser')
  assert.ok(v.events.every(e=>!('title' in e.properties)))
  await v.page.click('#title')
  await v.page.click('ui-menu-item[value=help]:visible')
  await v.page.click('#dialog [data-analytics-choice]')
  await v.page.waitForSelector(banner)
  await v.page.waitForFunction(()=>!document.querySelector('#dialog').open)
  await v.page.waitForTimeout(3500)
  const until=v.events.length
  await v.page.click(banner+' [data-choice=no]')
  await v.page.waitForTimeout(300)
  assert.ok(!(await v.keys()).some(k=>k.startsWith('ph_')),'The identifier is removed')
  await v.open('/?sample=porto-lume')
  await v.ready()
  await v.page.waitForTimeout(3500)
  assert.deepEqual(v.events.slice(until).map(e=>e.event),[])
  assert.ok(!await v.page.evaluate(fetched),'PostHog doesn’t load after a No')
  await v.context.close()
  console.log('  ✓ after a Yes, each action is sent once without anything private, until a No')

  // No from the start
  v=await visitor()
  await v.open('/')
  await loaded(v.page)
  await v.page.click(banner+' [data-choice=no]')
  await v.open('/?sample=arnavutkoy&buy')
  await v.page.waitForTimeout(3500)
  assert.equal(v.events.length,0)
  assert.equal(await v.page.locator(banner).count(),0)
  await v.context.close()

  // A private link opened by someone new, who then says Yes
  v=await visitor()
  await v.page.routeWebSocket(/\/connect\//,()=>{})
  await v.open(`/#draft=${id}.${key}`)
  await v.page.waitForSelector('#live-top')
  await loaded(v.page)
  await v.page.click(banner+' [data-choice=yes]')
  assert.deepEqual(pick(await v.sent('$pageview'),'section','set'),['live','own'])
  await v.open('/?privacy')
  await v.sent('$pageview',2)
  assert.ok(v.events.length>2)
  for(const secret of [id,key])assert.ok(!JSON.stringify(v.events).includes(secret),'A private link was sent')
  assert.equal(await v.page.textContent('#privacy h1'),'Privacy notice')
  await v.page.click('#privacy [data-analytics-choice]')
  await v.page.waitForSelector(banner)
  await v.context.close()

  // One answer closes the banner in every open tab.
  v=await visitor()
  await v.open('/')
  await v.page.waitForSelector(banner)
  const other=await v.context.newPage()
  await other.goto(origin+'/?privacy')
  await other.click(banner+' [data-choice=no]')
  await v.page.waitForSelector(banner,{state:'detached'})
  await v.context.close()

  // Automated browsers, such as the other checks, are left out.
  const automated=await chromium.launch(options)
  const plain=await automated.newPage()
  await plain.goto(origin)
  await plain.waitForSelector('#start')
  await plain.waitForTimeout(500)
  assert.equal(await plain.locator(banner).count(),0)
  await automated.close()
  console.log('  ✓ a No, private links, several tabs and automated browsers')

  // The banner fits, and the main controls stay free.
  const problems=[]
  for(const [size,viewport] of Object.entries({
    wide:{width:1360,height:850},phone:{width:390,height:714},side:{width:844,height:292}
  }))
    for(const [name,query,main] of [
      ['home','/?show=porto-lume','#design'],
      ['build','/?sample=porto-lume','#bar [data-action=buy]'],
      ['guide','/?sample=porto-lume&instructions&bag=1&step=1','#step-built'],
      ['buy','/?sample=porto-lume&buy','#buy-check'],
      ['edit','/?sample=porto-lume','#editor button'],
      ['live',`/#draft=${id}.${key}`],
      ['privacy','/?privacy']
    ]){
      const w=await visitor({viewport,hasTouch:size!=='wide',isMobile:size!=='wide',colorScheme:name==='guide'?'dark':'light'})
      await w.page.routeWebSocket(/\/connect\//,()=>{})
      await w.open(query)
      if(/build|guide|buy|edit/.test(name))await w.ready()
      await w.page.waitForSelector(banner)
      if(name==='edit')await w.page.keyboard.press('Meta+a')
      await w.page.waitForTimeout(900)
      if(shots)await w.page.screenshot({path:`.local/analytics/${size}-${name}.png`})
      const [box,scrolls]=await w.page.evaluate(q=>{
        const el=document.querySelector(q),{left,top,right,bottom}=el.getBoundingClientRect()
        return [{left,top,right,bottom},el.scrollHeight>el.clientHeight+1]
      },banner)
      const at=`${size} ${name}`
      if(box.left<8||box.top<8||box.right>viewport.width-8||box.bottom>viewport.height-8)problems.push(at+': the banner is too close to the edge of the window')
      if(scrolls)problems.push(at+': the banner scrolls')
      if(main&&size!=='side'){
        const free=await w.page.evaluate(q=>{
          const el=document.querySelector(q),r=el.getBoundingClientRect()
          return !r.width||el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        },main)
        if(!free)problems.push(`${at}: the banner covers ${main}`)
      }
      await w.context.close()
    }
  assert.deepEqual(problems,[])
  console.log('  ✓ the banner fits on every page')
  assert.deepEqual(failures,[])
  console.log('The banner, the consent states, the events and their contents are as described in docs/analytics.md.')
}finally{
  await browser.close()
  close()
}
