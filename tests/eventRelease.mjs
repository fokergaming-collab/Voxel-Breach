// End-to-end smoke test against a built copy. No account or real save is needed.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {events} from '../src/arenaEvents.js'
const url=process.argv[2]||'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    sessionStorage.setItem('vb1.offline','1')
    window.played=[]
    window.AudioContext=class extends AudioContext {
      createBufferSource(){
        const source=super.createBufferSource()
        const start=source.start.bind(source),stop=source.stop.bind(source)
        let info
        source.start=(...args)=>{
          info={length:source.buffer?.duration,stopped:false}
          played.push(info)
          start(...args)
        }
        source.stop=(...args)=>{if(info)info.stopped=true;stop(...args)}
        return source
      }
    }
  })
  await page.goto(url,{waitUntil:'networkidle'})
  const action=name=>page.locator('[data-action="'+name+'"]:visible').first().click()
  const admin=name=>page.locator('[data-admin="'+name+'"]:visible').first().click()
  await action('slot1')
  assert.equal(await page.textContent('footer small'),'V 3.3.0')
  for(const id of Object.keys(events))for(const layer of ['event','theme']){
    const path='/audio/'+layer+'-'+id+'.mp3'
    const response=await page.request.get(new URL(path,url).href)
    assert.ok(response.ok()&&(await response.body()).equals(await readFile('public'+path)),path)
  }
  await action('play')
  await page.waitForSelector('#hud:visible')
  await page.keyboard.press('KeyP')
  assert.equal(await page.locator('[data-action=leave]').count(),0)
  await action('surrender')
  await action('back')
  await page.keyboard.press('F7')
  await admin('warp')
  await page.click('[data-stage="1"]')
  assert.equal(await page.locator('#testEvent').count(),0)
  await page.click('[data-stage="4"]')
  await page.selectOption('#testEvent','blood')
  const before=await page.evaluate(()=>localStorage.getItem('vb1.slot1'))
  await admin('go')
  await page.evaluate(()=>played.length=0)
  await admin('confirm')
  await page.waitForSelector('.event-title:visible')
  await page.waitForFunction(()=>played.some(c=>c.length===2))
  await page.waitForFunction(()=>played.some(c=>Math.abs(c.length-3.5)<.05))
  await page.waitForTimeout(600)
  await page.screenshot({path:'test-results/live-event.jpg',quality:90})
  await page.keyboard.press('Space')
  await page.waitForSelector('#eventBadge:visible')
  assert.ok((await page.textContent('#eventBadge')).includes('Krwawy księżyc'))
  assert.ok(await page.evaluate(()=>played.some(c=>c.length===2&&c.stopped)))
  assert.ok(await page.evaluate(()=>played.some(c=>Math.abs(c.length-3.5)<.05&&c.stopped)))
  await page.keyboard.press('KeyP')
  await action('leave')
  assert.equal(await page.evaluate(()=>localStorage.getItem('vb1.slot1')),before)
  assert.ok(await page.isDisabled('[data-action=classes]'))
  assert.ok(await page.isDisabled('[data-action=skills]'))
  assert.deepEqual(errors,[])
  console.log('3.3.0 OK: 8 themes and 8 effects, pause, F7, Blood Moon intro, sound start and stop, badge, save, locked menu',url)
}finally{await browser.close()}
