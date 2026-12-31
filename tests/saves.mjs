import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Inspect the Vite module in this test context only. Freeze the clock so a
// restored moving target can be compared before the first physics step.
const url=process.argv[2]||process.env.VB_URL||'http://127.0.0.1:5187/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const click=action=>page.locator('[data-action="'+action+'"]:visible').first().click({timeout:11000})
  const slotData=slot=>page.evaluate(n=>JSON.parse(localStorage.getItem('vb1.slot'+n)),slot)
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replace('function loop(t){','function loop(t){if(window.freezeRun)return;')
    await route.fulfill({response,body:source+'\nwindow.freezeRun=true;window.driver={get game(){return game},get state(){return state},input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(url,{waitUntil:'networkidle'})
  assert.equal(await page.locator('.save-pick').count(),3)
  await click('slot2')
  await click('play')
  await page.evaluate(()=>{
    const {game:g,input}=driver
    if(g.transition)g.transition.skipped=true
    g.update(.04,input)
    g.run.hp=63
    g.item.ammo=4
    g.pos.x=1.5
    g.yaw=.32
    g.pitch=-.1
    const e=g.enemies.list[0]
    e.hp*=.5
    g.health.spawn(e,0)
    g.health.update(.7,g.pos,0)
    g.update(.04,input)
  })
  await page.keyboard.press('p')
  await click('save')
  const saved=await slotData(2)
  assert.equal(saved.mode,'solo')
  assert.equal(saved.run.hp,63)
  assert.equal(saved.run.inventory[0].ammo,4)
  assert.equal(saved.enemies.units[0].health,.5)
  assert.equal(saved.health.length,1)
  assert.equal(await slotData(1),null)
  assert.equal(await slotData(3),null)
  await click('surrender')
  await click('back')
  assert.ok(await page.isVisible('.pauseBoard'))
  assert.equal(await page.locator('[data-action=leave]').count(),0)
  assert.equal((await slotData(2)).seed,saved.seed)
  await page.reload({waitUntil:'networkidle'})
  assert.match(await page.locator('[data-action="slot2"]').textContent(),/63\/100/)
  for(const [width,height] of [[1280,720],[390,844],[320,568],[568,320]]){
    await page.setViewportSize({width,height})
    await page.screenshot({path:'test-results/saves-'+width+'.jpg',quality:90,animations:'disabled'})
    assert.ok(await page.locator('#screen').evaluate(s=>s.scrollWidth<=s.clientWidth))
  }
  await page.setViewportSize({width:1152,height:648})
  await click('slot2')
  await click('coop')
  assert.equal(await page.locator('[data-action=create]').count(),0)
  assert.ok(await page.locator('[data-action=join]').isVisible())
  assert.match(await page.textContent('.hostInfo'),/Solo/)
  await page.screenshot({path:'test-results/solo-locked.png',animations:'disabled'})
  await click('slots')
  await click('slot3')
  await click('coop')
  assert.ok(await page.locator('[data-action=create]').isVisible())
  await page.keyboard.press('Escape')
  await click('slots')
  await click('slot2')
  await click('play')
  const loaded=await page.evaluate(()=>{
    const {game:g}=driver
    return {seed:g.seed,run:g.run,pos:g.pos.toArray(),yaw:g.yaw,pitch:g.pitch,
      enemies:g.enemies.snapshot(),health:g.health.snapshot(),transition:!!g.transition}
  })
  assert.equal(loaded.seed,saved.seed)
  assert.deepEqual(loaded.run,saved.run)
  assert.deepEqual(loaded.pos,saved.position)
  assert.equal(loaded.yaw,saved.yaw)
  assert.equal(loaded.pitch,saved.pitch)
  assert.equal(loaded.transition,false)
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.enemies)),saved.enemies)
  assert.deepEqual(loaded.health,saved.health)
  await page.evaluate(()=>driver.game.update(.04,driver.input))
  assert.equal(await page.locator('#hp').textContent(),'63')
  await page.keyboard.press('p')
  await click('save')
  await page.reload({waitUntil:'networkidle'})
  await click('reset2')
  await click('slots')
  assert.equal((await slotData(2)).seed,saved.seed)
  await click('reset2')
  await click('erase2')
  assert.equal(await slotData(2),null)
  assert.match(await page.locator('[data-action="slot2"]').textContent(),/Nowa gra/)
  // A pre-lock solo save also has no way to host a co-op game.
  await page.evaluate(data=>{
    data.format=1
    delete data.mode
    data.run.stage=50
    data.run.teamStreak=false
    localStorage.setItem('vb1.slot2',JSON.stringify(data))
  },saved)
  await click('slot2')
  await click('coop')
  assert.match(await page.textContent('.hostInfo'),/Solo · Arena 50/)
  assert.equal(await page.locator('[data-action=create]').count(),0)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('vb1.stats')).records.duo),undefined)
  await page.screenshot({path:'test-results/solo50-locked.png',animations:'disabled'})
  assert.deepEqual(errors,[])
  console.log('Verified manual save, run lock, reload, continue, slot layout and reset.')
}finally{await browser.close()}
