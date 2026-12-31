import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  // Keep the same loaded run if the dev server pushes a hot reload.
  await page.routeWebSocket('**/*',()=>{})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.driver={get game(){return game}, get state(){return state},loot,activate};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  for(const a of ['slot1','play'])await page.locator('[data-action='+a+']').first().click()
  await page.evaluate(()=>{
    const g=driver.game
    g.transition=null
    g.run.stage=20
    g.run.inventory.push({id:'mortar',rarity:3,ammo:2},{id:'judgement',rarity:6,ammo:4})
    g.clearArena({id:'vortex',rarity:4})
    g.landChest()
    driver.loot()
    driver.activate('reveal')
  })
  const take=page.locator('[data-action=take]')
  await page.keyboard.press('KeyE')
  assert.ok(await take.isDisabled())
  await page.click('[data-action=swap2]')
  assert.match(await page.locator('.swap-panel p').innerText(),/Sąd Ostateczny/i)
  await page.keyboard.press('Digit2')
  assert.equal(await page.locator('[data-action=swap1][aria-pressed=true]').count(),1)
  assert.ok(await take.isEnabled())
  await page.waitForTimeout(900)
  for(const [width,height] of [[1280,720],[390,844],[320,568],[568,320],[844,390],[640,560]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(150)
    await page.screenshot({path:'test-results/swap-'+width+'.jpg',quality:92})
    assert.ok(await page.locator('.swap-panel').evaluate(panel=>[...panel.querySelectorAll('button,h2,canvas,.weapon-note,.reel-art i')].every(el=>{
      const r=el.getBoundingClientRect()
      return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth
    })),String(width))
  }
  await page.keyboard.press('KeyE')
  assert.deepEqual(await page.evaluate(()=>driver.game.run.inventory.map(i=>i.id)),['pistol','vortex','judgement'])
  assert.equal(await page.evaluate(()=>driver.game.item.id),'vortex')
  await page.evaluate(()=>{
    const g=driver.game
    g.prefs.calmChests=true
    g.drop={id:'plasma',rarity:2}
    driver.loot()
    driver.activate('reveal')
  })
  await page.click('[data-action=swap0]')
  await page.keyboard.press('KeyQ')
  assert.deepEqual(await page.evaluate(()=>driver.game.run.inventory.map(i=>i.id)),['pistol','vortex','judgement'])
  assert.equal(await page.evaluate(()=>driver.game.item.id),'vortex')
  assert.deepEqual(errors,[])
  console.log('Chest swap comparison, input, layout and replacement OK')
}finally{await browser.close()}
