import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+
      '\nwindow.driver={get game(){return game},preview,activate,home,loot,stats,weaponRarity,finish}'})
  })
  const click=name=>page.locator('[data-action="'+name+'"]:visible').first().click()
  const check=async()=>{
    assert.equal(await page.locator('.catalog button.sealed:disabled').count(),59)
    assert.equal(await page.locator('.armory h3').textContent(),'Sęp-12')
    await page.keyboard.press('ArrowRight')
    await page.evaluate(()=>driver.activate('view59'))
    assert.equal(await page.locator('.armory h3').textContent(),'Sęp-12')
    await page.selectOption('#weaponSort','mastery')
    await page.selectOption('#weaponFilter','6')
    assert.equal(await page.locator('.catalog button.sealed').count(),4)
    assert.equal(await page.locator('.numbers,.gun-bench,.mastery,#preview,#evolutionPreview').count(),0)
    await page.keyboard.press('ArrowLeft')
    assert.equal(await page.locator('.armory h3').textContent(),'Nieodkryta broń')
    await page.keyboard.press('Escape')
  }
  const shot=name=>page.screenshot({path:'test-results/discovery-'+name+'.png'})
  const pending=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vb1.stats')).collections[1].pending)
  await page.goto(process.argv[2]||'http://127.0.0.1:5173/',{waitUntil:'networkidle'})
  await click('slot1')
  await click('arsenal')
  await page.waitForTimeout(330)
  await shot('locked')
  await check()
  await click('play')
  await page.evaluate(()=>{
    const {game:g,weaponRarity,loot,activate}=driver
    g.transition=null
    g.run.stage=10
    g.landChest()
    for(const id of ['abyss','bell','rook','compass','bell']){
      g.drop={id,rarity:weaponRarity(id)}
      loot()
      activate('reveal')
      activate(id==='bell'?'take':'skip')
    }
    driver.finish(false)
    driver.home()
  })
  assert.deepEqual(await pending(),['abyss','bell','rook','compass'])
  await page.reload({waitUntil:'networkidle'})
  await click('slot1')
  assert.equal(await page.textContent('#newWeapons'),'+4')
  await click('arsenal')
  await page.waitForSelector('.catalog [aria-label="Gawron"]')
  await page.keyboard.press('Escape')
  assert.deepEqual(await pending(),['abyss','bell','compass'])
  assert.equal(await page.locator('.discovery-burst').count(),0)
  await page.setViewportSize({width:390,height:844})
  await click('arsenal')
  for(const name of ['Kompas','Dzwon','Otchłań']){
    const card=page.locator('.catalog [aria-label="'+name+'"]')
    await card.waitFor()
    const bounds=await card.boundingBox()
    assert.ok(bounds.y>=0&&bounds.y+bounds.height<=844)
    await page.waitForTimeout(135)
    const label=await page.locator('#discoveryName').boundingBox()
    assert.ok(Math.abs(label.y+label.height-bounds.y+8)<2)
    await shot(name)
  }
  assert.deepEqual(await pending(),[])
  assert.equal(await page.locator('#weaponCount').textContent(),'5')
  await click('view59')
  assert.equal(await page.locator('.armory h3').textContent(),'Otchłań')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('.armory h3').textContent(),'Sęp-12')
  await page.keyboard.press('Escape')
  await click('slots')
  await click('slot2')
  await click('arsenal')
  await check()
  await click('slots')
  await click('reset1')
  await click('erase1')
  await click('slot1')
  await click('arsenal')
  await check()
  const beforeReveal=await page.evaluate(()=>{
    const pending=['tesla','saw']
    Object.assign(driver.stats.collections[1],{unlocked:['pistol',...pending],pending})
    driver.activate('arsenal')
    return document.querySelector('.mastery ul').textContent
  })
  assert.doesNotMatch(beforeReveal,/Cewki|Tartaka/)
  await page.waitForSelector('.mastery li:has-text("Cewki")')
  assert.match(await page.textContent('.mastery ul'),/Tartaka/)
  assert.deepEqual(await pending(),[])
  assert.deepEqual(errors,[])
  console.log('Drops, one-shot reveal order, interruption, slot isolation, reset and input locks passed.')
}finally{await browser.close()}
