import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

// Exercise the deployed build using only the actual menus. Windows may
// advertise reduced motion to Chrome even on a desktop with a fast GPU.
const url=process.argv[2]||'http://127.0.0.1:5197/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  console.log('Default reduced motion:',await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches))
  await page.emulateMedia({reducedMotion:'reduce'})
  const action=id=>page.click('[data-action="'+id+'"]')
  const admin=id=>page.click('[data-admin="'+id+'"]')
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(url,{waitUntil:'networkidle'})
  await action('slot1')
  const version=await page.locator('footer small').textContent()
  console.log(url,version)
  await action('settings')
  assert.equal(await page.isChecked('#calmChests'),false)
  await action('back')
  await action('play')
  await page.waitForSelector('#hud:visible')
  await page.keyboard.press('F7')
  await admin('preview')
  await page.click('[data-gun="45"]')
  await admin('showcase')
  async function measure(path){
    await page.waitForSelector('.reel-track')
    const spin=await page.locator('.reel-track').evaluate(async el=>{
      const reel=el.closest('.reel'),anim=el.getAnimations()[0]
      const distance=el.children.length-9
      const time=anim.currentTime, x=el.getBoundingClientRect().x
      await new Promise(resolve=>setTimeout(resolve,560))
      const speed=(x-el.getBoundingClientRect().x)/el.getBoundingClientRect().width*1000/(anim.currentTime-time)
      return {distance,speed:Math.round(speed),duration:anim.effect.getTiming().duration,
        emitters:reel.querySelectorAll('.reel-emitter').length,
        trails:getComputedStyle(reel.querySelector('.reel-trails')).display!=='none'}
    })
    if(path==='admin-motion')await page.screenshot({path:'test-results/rolling-'+version.slice(2)+'.jpg',quality:90})
    await page.waitForSelector('.prize-fx')
    const effects=await page.locator('.prize-fx').evaluate(async c=>{
      const panel=c.closest('.drop-panel')
      const active=panel.getAnimations({subtree:true}).filter(a=>a.playState==='running').length
      const ctx=c.getContext('2d')
      const sample=()=>ctx.getImageData(0,0,c.width,c.height).data
      const first=sample()
      await new Promise(resolve=>setTimeout(resolve,330))
      const next=sample()
      let changed=0
      for(let i=3;i<next.length;i+=4)if(Math.abs(first[i]-next[i])>3)changed++
      return {active,changed,burst:getComputedStyle(panel.querySelector('.drop-burst')).display!=='none'}
    })
    const metrics={...spin,...effects}
    console.log(path,JSON.stringify(metrics))
    await page.screenshot({path:'test-results/'+path+'-'+version.slice(2)+'.jpg',quality:90})
    return metrics
  }
  const preview=await measure('admin-motion')
  await action('catalog')
  await admin('warp')
  await page.click('[data-chapter="0"]')
  await admin('chest')
  await admin('confirm')
  await page.keyboard.press('KeyE')
  const chest=await measure('chest-motion')
  await page.keyboard.press('KeyE')
  await page.waitForSelector('.drop-panel',{state:'detached'})
  assert.deepEqual(errors,[])
  for(const m of [preview,chest]){
    assert.ok(m.distance>=127&&m.distance<=130&&m.speed>30)
    assert.equal(m.duration,6000)
    assert.ok(m.trails&&m.emitters===2)
    assert.ok(m.active>10&&m.changed>500&&m.burst)
  }

  // The explicit opt-out is persistent and independent of the OS setting.
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.reload({waitUntil:'networkidle'})
  await action('slot1')
  await action('settings')
  await page.check('#calmChests')
  await page.reload({waitUntil:'networkidle'})
  await action('slot1')
  await action('settings')
  assert.ok(await page.isChecked('#calmChests'))
  await action('back')
  await action('play')
  await page.waitForSelector('#hud:visible')
  await page.keyboard.press('F7')
  await admin('preview')
  await admin('showcase')
  await page.waitForSelector('.reel[data-calm]')
  assert.equal(await page.locator('.reel-emitter').count(),0)
  await page.keyboard.press('Space')
  await page.waitForSelector('.drop-panel[data-calm]')
  assert.equal(await page.locator('.drop-burst').isVisible(),false)
  assert.deepEqual(errors,[])
  console.log('Explicit opt-out OK')
}finally{await browser.close()}
