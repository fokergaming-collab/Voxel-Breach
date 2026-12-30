import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {classes} from '../src/classes.js'

const url=process.argv[2]||'http://127.0.0.1:5187/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function open(touch){
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.readGame=()=>game;window.setHero=id=>{setClass(game.run,id,true);game.applyWeapon()};\n'})
  })
  await page.addInitScript(()=>{
    localStorage.setItem('vb1.settings',JSON.stringify({flyovers:false,volume:0}))
    if(!localStorage.getItem('vb1.revenge'))localStorage.setItem('vb1.revenge',JSON.stringify({balance:500,claimed:[]}))
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(url,{waitUntil:'networkidle'})
  return page
}
try{
  await mkdir('test-results',{recursive:true})
  const p=await open(false)
  const click=a=>p.locator('[data-action="'+a+'"]:visible').first().click({timeout:12000})
  const shot=name=>p.screenshot({path:'test-results/'+name+'.jpg',quality:90})
  await click('slot1')
  await shot('class-home')
  assert.equal(await p.locator('#wallet b').textContent(),'500')
  await click('wallet')
  await click('pick-rift')
  for(const [width,height] of [[1280,720],[390,844],[844,390],[568,320]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(380)
    await shot('class-'+width)
    assert.ok(await p.locator('#screen').evaluate(s=>s.scrollWidth<=s.clientWidth))
  }
  await p.setViewportSize({width:1280,height:720})
  await click('buyClass')
  await click('buyClass')
  await click('selectClass')
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage['vb1.revenge']).balance),0)
  assert.equal(await p.locator('#wallet b').textContent(),'0')
  await p.reload({waitUntil:'networkidle'})
  await click('slot1')
  assert.equal(await p.locator('#wallet b').textContent(),'0')
  await click('play')
  await p.waitForSelector('#power[data-state=ready]')
  await p.waitForSelector('#power kbd:visible')
  assert.equal(await p.locator('#power kbd').textContent(),'F')
  await shot('class-ready')
  assert.equal(await p.evaluate(()=>readGame().run.classId),'rift')
  assert.equal(await p.locator('#power b').textContent(),'')
  await p.keyboard.press('f')
  await p.waitForSelector('#power[data-state=active]')
  assert.equal(await p.locator('#power b').textContent(),'')
  await shot('class-active')
  await p.keyboard.press('p')
  await click('leave')
  await click('play')
  await p.waitForSelector('#power[data-state=active]')
  assert.ok(await p.evaluate(()=>readGame().run.ability.cd>0))
  await p.evaluate(()=>Object.assign(readGame().run.ability,{left:0,cd:11}))
  await p.waitForSelector('#power[data-state=wait]')
  assert.match(await p.locator('#power b').textContent(),/^\d+$/)
  const degrees=await p.locator('#power').evaluate(el=>parseFloat(el.style.getPropertyValue('--charge')))
  assert.ok(degrees>0&&degrees<360)
  await shot('class-cooldown')
  const icons=new Set()
  for(const c of classes){
    await p.evaluate(id=>{
      const g=readGame()
      g.run.hp=g.run.maxHp
      g.pos.set(g.arena.spawn.x,1.65,g.arena.spawn.z)
      setHero(id)
    },c.id)
    await p.keyboard.press('f')
    await p.waitForFunction(id=>readGame().run.classId===id&&readGame().run.ability.cd>0,c.id,{timeout:5000})
    await p.waitForSelector(`#power[data-id="${c.id}"] .classArt:visible`)
    icons.add(await p.locator('#power .classArt').innerHTML())
    await p.waitForTimeout(180)
    assert.ok(await p.evaluate(()=>readGame().run.ability.cd>0))
    console.log(c.id,'OK')
  }
  assert.equal(icons.size,classes.length)
  await p.close()
  const t=await open(true)
  for(const a of ['slot1','play'])await t.locator('[data-action="'+a+'"]:visible').tap()
  await t.waitForSelector('#powerTouch[data-state=ready]')
  assert.equal(await t.locator('.ability kbd:visible').count(),0)
  assert.ok((await t.locator('#powerTouch').boundingBox()).width>=44)
  await t.locator('#powerTouch').tap()
  await t.waitForSelector('#powerTouch[data-state=active]')
  await t.screenshot({path:'test-results/power-mobile.jpg'})
  await t.setViewportSize({width:390,height:844})
  await t.waitForTimeout(400)
  await t.screenshot({path:'test-results/power-portrait.jpg'})
  assert.deepEqual(errors,[])
  console.log('Class selection, purchases, HUD, abilities, save restore and touch OK')
}finally{await browser.close()}
