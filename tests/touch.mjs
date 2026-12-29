import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const tap=async a=>page.locator('[data-action="'+a+'"]:visible').first().tap({timeout:8000})
try{
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await tap('play')
  await page.waitForSelector('#shoot:visible',{timeout:20000})
  await page.waitForFunction(()=>document.querySelector('#ammo').textContent==='12')
  await page.evaluate(async()=>{
    const start=performance.now()
    let frames=0
    do{await new Promise(requestAnimationFrame);frames++}while(frames<6||performance.now()-start<550)
  })
  await page.locator('#shoot').tap()
  await page.waitForFunction(()=>Number(document.getElementById('ammo').textContent)===11,null,{timeout:12000})
  await page.screenshot({path:'test-results/touch.jpg'})
  await page.locator('#knife').tap()
  await page.waitForSelector('#knife.cooling')
  assert.equal(await page.locator('#ammo').textContent(),'11')
  await page.locator('#slide').tap()
  await page.waitForSelector('#mobility.cooling')
  await page.locator('#jump').tap()
  await tap('pause')
  await tap('resume')
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(500)
  await page.screenshot({path:'test-results/portrait.jpg'})
  await tap('pause')
  await tap('leave')
  await tap('home')
  assert.deepEqual(errors,[])
  console.log('Touch OK')
}finally{await browser.close()}
