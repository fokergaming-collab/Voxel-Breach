import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const url=process.argv[2]||'http://127.0.0.1:5187/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  await page.route('**/src/main.js*',route=>route.fulfill({contentType:'text/javascript',body:`
    import '/src/style.css'
    import '/src/hud.css'
    import '/src/clay.css'
    import {openAdmin} from '/src/admin.js'
    import {freshRun} from '/src/progression.js'
    const run=freshRun()
    const game={run,transition:{elapsed:1.55},get item(){return run.inventory[run.active]},
      applyWeapon(){this.active=run.active}}
    const screen=document.getElementById('screen')
    screen.hidden=false
    screen.innerHTML='<div id="admin"></div>'
    const menu=openAdmin(game,{
      back(){menu.dispose()},resume(){game.resumed=true},teleport(stage){run.stage=stage},
      showcase(weapon){game.preview=weapon.id}
    })
    let t=0
    window.step=(frames=1)=>{for(let i=0;i<frames;i++)menu.draw(t+=.05)}
    window.game=game
    step()
    window.ready=true
  `}))
  await page.goto(url,{waitUntil:'networkidle'})
  assert.deepEqual(errors,[])
  await page.waitForFunction(()=>window.ready)
  const click=async selector=>{
    await page.locator(selector).click()
    await page.evaluate(()=>step())
  }
  async function checkLayout(width,height,tab){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>step())
    await page.screenshot({path:`test-results/admin-${tab}-${width}.jpg`,quality:94})
    const overflow=await page.evaluate(()=>[...document.querySelectorAll('#admin button,#admin .panel,#admin .admin-detail')]
      .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.textContent.trim()))
    assert.deepEqual(overflow,[],String(width)+' px')
  }
  for(const tab of ['guns','preview','warp','clips']){
    await click('[data-admin="'+tab+'"]')
    if(tab==='preview'){
      await click('[data-gun="45"]')
      for(const cue of ['aim','fire','reload'])await click('[data-admin="listen-'+cue+'"]')
      await click('[data-admin="showcase"]')
      assert.equal(await page.evaluate(()=>game.preview),'judgement')
    }else assert.equal(await page.locator('.audition,[data-admin=showcase]').count(),0)
    for(const [w,h] of [[1280,800],[390,844],[852,393],[680,540],[320,720]])
      await checkLayout(w,h,tab)
    await page.setViewportSize({width:1280,height:800})
  }
  await page.evaluate(()=>{
    const choose=query=>document.querySelector(query).click()
    for(const action of document.querySelectorAll('.clips button')){
      action.click()
      for(const view of ['player','hands']){
        choose('[data-admin="'+view+'"]')
        step(9)
      }
    }
    choose('[data-admin="guns"]')
    for(const model of document.querySelectorAll('[data-gun]')){
      model.click()
      step()
    }
  })
  assert.equal(await page.evaluate(()=>Boolean(game.run.sandbox)),false)
  await click('[data-gun="45"]')
  await click('[data-admin="all"]')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(()=>game.run.inventory.length),1)
  await page.selectOption('.admin-rarity select','4')
  await click('[data-admin="give"]')
  await click('[data-admin="confirm"]')
  assert.deepEqual(await page.evaluate(()=>[game.run.sandbox,game.active,game.item.id,game.item.rarity,game.transition.elapsed,game.resumed]),
    [true,1,'judgement',4,1.55,true])
  await click('[data-admin="all"]')
  assert.equal(await page.evaluate(()=>new Set(game.run.inventory.map(item=>item.id)).size),60)
  await page.check('.admin-evo input')
  assert.equal(await page.locator('.admin-name h3').textContent(),'Apokalipsa')
  await click('[data-admin="all"]')
  assert.equal(await page.evaluate(async()=>{
    const {weaponStats}=await import('/src/progression.js')
    return game.run.inventory.filter(w=>weaponStats(game.run,w).evolved).length
  }),60)
  await page.uncheck('.admin-evo input')
  await click('[data-admin="give"]')
  assert.equal(await page.evaluate(()=>Object.keys(game.run.trainingForms).length),59)
  await click('[data-admin="warp"]')
  await click('[data-chapter="9"]')
  await click('[data-stage="100"]')
  await click('[data-admin="go"]')
  assert.equal(await page.evaluate(()=>game.run.stage),100)
  await click('[data-admin="back"]')
  assert.deepEqual(errors,[])
  console.log('Admin previews, training confirmation, grants, teleport and responsive layouts OK')
}finally{
  await browser.close()
}
