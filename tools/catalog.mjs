// Run against this checkout's dev server. Generates the same atlas in every
// mode, with no external assets, product photos or store requests.
import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const page=await browser.newPage()
  page.on('pageerror',err=>console.error(err))
  await page.goto('http://127.0.0.1:5191/tools/catalog.html')
  await page.waitForFunction(()=>window.pages>0)
  const n=await page.evaluate(()=>window.pages)
  const results=[]
  for(let i=0;i<n;i++){
    const image=await page.evaluate(j=>window.studio.atlas(j),i)
    results.push(Buffer.from(image,'base64'))
    console.log('Rendered catalog sheet',i+1,'of',n)
  }
  for(const [i,image] of results.entries())await writeFile(`public/parts-${i}.webp`,image)
} finally {await browser.close()}
