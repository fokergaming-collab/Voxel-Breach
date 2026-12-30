import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1152,height:648},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game},input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  await page.locator('#front [data-action=play]').click()
  await page.evaluate(()=>{
    const {game:g,input}=driver
    window.visit=(stage,yaw=0)=>{
      g.seed=9831
      g.run.stage=stage
      g.load()
      if(g.transition){g.transition.skipped=true;g.update(.04,input)}
      const e=g.enemies.list[0]
      e.position.set(0,e.cfg.fly||0,g.pos.z-9)
      e.timer=0
      g.yaw=yaw
      g.pitch=-.11
      for(let i=0;i<11;i++)g.update(.04,input)
      for(const a of document.querySelector('#intro').getAnimations())a.finish()
      return e.attack
    }
  })
  const badge=page.locator('#enemyWarning')
  const shot=name=>page.screenshot({path:'test-results/warning-'+name+'.jpg',quality:94})
  assert.equal(await page.evaluate(()=>visit(5)),'mortar')
  assert.equal(await badge.getAttribute('data-kind'),'mortar')
  assert.ok(await badge.evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.animationName==='threatPulse')))
  const front=await badge.boundingBox()
  assert.ok(front.y+front.height<324)
  await shot('mortar')
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.yaw=Math.PI
    g.update(.04,input)
  })
  assert.ok((await badge.boundingBox()).y>324)
  await shot('behind')
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.item.ammo--
    g.reload()
    g.update(.04,input)
  })
  const back=await badge.boundingBox()
  assert.ok((await page.locator('#reload').boundingBox()).y>back.y+back.height)
  await shot('reload')
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.pos.x=3.45
    g.update(.04,input)
  })
  assert.equal(await badge.isVisible(),false)
  assert.equal(await page.evaluate(()=>visit(15)),'dash')
  assert.equal(await badge.getAttribute('data-kind'),'dash')
  await shot('dash')
  assert.equal(await page.evaluate(()=>visit(1)),'shot')
  assert.equal(await badge.isVisible(),false)
  await page.setViewportSize({width:390,height:844})
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await page.evaluate(()=>{driver.game.resize();return visit(35,-Math.PI/2)}),'ripple')
  assert.equal(await badge.getAttribute('data-kind'),'wave')
  assert.equal(await badge.evaluate(el=>el.getAnimations({subtree:true}).length),0)
  const left=await badge.boundingBox()
  assert.ok(left.x>0&&left.x+left.width<195)
  await shot('portrait')
  assert.deepEqual(errors,[])
  console.log('Ground, dash, rear, safe, ranged and reduced-motion warnings OK')
}finally{await browser.close()}
