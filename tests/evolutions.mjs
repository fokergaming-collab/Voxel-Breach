import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

// Fast-forward to consecutive offers, then use the game's selection,
// save, resume and preview paths in a fresh offline browser profile.
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+`
      window.driver={get game(){return game},preview,level,home,activate,input,stats,
        cards(run){show('cards',cardsPage(run,deal(run,()=>.13)))},
        state(){return state}}
    `})
  })
  const click=a=>page.locator('[data-action="'+a+'"]:visible').first().click({timeout:8000})
  const shot=name=>page.screenshot({path:'test-results/evo-'+name+'.png'})
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await click('slot1')
  await click('arsenal')
  await page.evaluate(()=>driver.preview.draw(0))
  assert.ok(await page.locator('#evolutionPreview').isDisabled())
  await shot('locked')
  await page.keyboard.press('Escape')
  await click('play')
  await page.waitForFunction(()=>driver.game?.run)
  await page.evaluate(()=>{
    const g=driver.game
    if(g.transition){
      g.transition.skipped=true
      g.update(.04,driver.input)
    }
    Object.assign(g.run,{pending:2,level:4})
    driver.level()
  })
  await page.waitForTimeout(380)
  await page.locator('.cards button').filter({hasText:'Snajper'}).first().click()
  await page.waitForTimeout(400)
  await shot('offer')
  await page.locator('.evo-card').click()
  assert.equal(await page.evaluate(()=>driver.game.gun.name),'Egzekutor')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('vb1.stats')).evolutions.join()),'pistol')
  await page.evaluate(()=>{
    for(let i=0;i<12;i++)driver.game.update(.04,driver.input)
    driver.game.draw()
  })
  await page.waitForTimeout(320)
  await shot('hud')
  await page.evaluate(()=>driver.home())
  await click('play')
  assert.equal(await page.evaluate(()=>driver.game.gun.evolved),true)
  await page.evaluate(()=>driver.home())
  await click('arsenal')
  await page.locator('#evolutionPreview').click()
  assert.equal(await page.locator('.armory h3').textContent(),'Egzekutor')
  for(const [width,height] of [[1280,720],[390,844],[844,390],[320,568]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>driver.preview.draw(1.7))
    await page.waitForTimeout(300)
    await shot('arsenal-'+width)
    assert.ok(await page.locator('#screen').evaluate(s=>s.scrollWidth<=s.clientWidth))
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1280,720]]){
    await page.setViewportSize({width,height})
    const issues=await page.evaluate(async()=>{
      const {EVOLUTIONS}=await import('/src/evolutions.js')
      const {freshRun}=await import('/src/progression.js')
      const issues=[]
      for(const [id,recipe] of Object.entries(EVOLUTIONS)){
        const run=Object.assign(freshRun(),{inventory:[{id,rarity:1}],level:5,pending:1,bonuses:{[recipe.requires]:10}})
        driver.cards(run)
        const screen=document.querySelector('#screen')
        const card=screen.querySelector('.evo-card')
        if(!card||card.innerHTML.includes('undefined'))issues.push(id+' missing')
        if(screen.scrollWidth>innerWidth||screen.scrollHeight>innerHeight)issues.push(id+' overflow '+screen.scrollHeight)
        const rect=el=>el.getBoundingClientRect()
        const bounds=rect(card)
        for(const el of card.querySelectorAll('.perk-name,.perk-art,.perk-type,b,.perk-label')){
          const a=rect(el)
          if(!a.width||a.left<bounds.left-1||a.right>bounds.right+1||a.bottom>bounds.bottom+1)issues.push(id+' '+el.className)
        }
      }
      return issues
    })
    await shot('cards-'+width)
    assert.deepEqual(issues,[],width+'px '+issues.join(', '))
  }
  assert.deepEqual(errors,[])
  console.log('Evolution unlock, HUD, save/load, Arsenal and all evolution cards passed')
}finally{await browser.close()}
