import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1080,height:700}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.driver={get game(){return game}, get state(){return state},input,checkpoint};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  const saved=()=>page.evaluate(()=>['slot1','stats','mastery'].map(key=>localStorage.getItem('vb1.'+key)))
  const admin=name=>page.click('[data-admin="'+name+'"]')
  await page.click('[data-action=slot1]')
  await page.click('[data-action=play]')
  await page.keyboard.press('F7')
  await page.waitForSelector('#admin')
  assert.ok(await page.evaluate(()=>!!driver.game.transition))
  const before=await saved()
  for(const chapter of [0,1,2,3,4,5,6,7,8,9]){
    if(chapter)await page.keyboard.press('F7')
    await admin('warp')
    await page.click('[data-chapter="'+chapter+'"]')
    await admin('chest')
    if(!chapter)await admin('confirm')
    const stage=10*(chapter+1)
    const result=await page.evaluate(()=>{
      const g=driver.game
      driver.checkpoint()
      return [driver.state,g.run.stage,g.run.chestPreview,g.run.sandbox,g.clear,g.enemies.remaining,g.nearby,!!g.drop,!!g.transition,g.run.pending,g.run.xp,g.run.bosses,g.run.kills]
    })
    assert.deepEqual(result,['playing',stage,true,true,true,0,true,true,false,0,0,0,0])
    if(chapter!==0&&chapter!==9)continue
    const reward=await page.evaluate(()=>driver.game.drop.id)
    if(chapter===9)await page.emulateMedia({reducedMotion:'reduce'})
    await page.keyboard.press('KeyE')
    await page.waitForSelector('.reel')
    if(!chapter)await page.keyboard.press('Space')
    else await page.waitForFunction(()=>!!document.querySelector('.reel.locked'))
    await page.waitForSelector('.drop-panel')
    await page.keyboard.press('KeyE')
    assert.equal(await page.evaluate(()=>driver.game.item.id),reward)
    assert.deepEqual(await saved(),before)
  }
  await page.evaluate(()=>driver.game.advance())
  assert.equal(await page.evaluate(()=>driver.state),'won')
  assert.equal(await page.locator('.secret-file').count(),0)
  assert.deepEqual(await saved(),before)
  assert.deepEqual(errors,[])
  console.log('F7 chests 10–100, flyover, normal and reduced reel, skip, claim, final slot protection OK')
}finally{await browser.close()}
