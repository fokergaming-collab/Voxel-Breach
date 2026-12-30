// Keep a real mouse button held across the final kill and the pointer-lock
// handoff. Only target placement, shot strength and XP are accelerated.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game}, get state(){return state},input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  await page.locator('#front [data-action=play]').click()
  await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('#world'))
  await page.keyboard.press('Space')
  const count=await page.evaluate(()=>{
    const {game:g,input}=driver
    g.draw=()=>{}
    window.tick=(n=1)=>{
      for(let i=0;i<n&&driver.state==='playing';i++)g.update(.04,input)
    }
    tick()
    if(g.transition)throw Error('Intro did not skip')
    // Let the reserves enter before freezing AI for the held-trigger test.
    for(let i=0;i<200&&g.enemies.list.length<g.enemies.remaining;i++)tick()
    if(g.enemies.list.length!==g.enemies.remaining)throw Error('Missing reinforcements')
    g.enemies.update=()=>{}
    g.run.inventory.push({id:'smg',ammo:32,rarity:2})
    g.equip(1)
    g.gun.damage=9999
    g.gun.spread=0
    g.prefs.shake=false
    const targets=g.enemies.list
    g.run.xp=g.run.goal-targets[0].xp
    // Bank a second upgrade on the last enemy, via the actual XP handler.
    targets.at(-1).xp=g.run.goal+70
    tick(6)
    window.nextTarget=()=>{
      const e=targets[0],before=targets.length
      e.position.set(0,e.position.y,g.pos.z-4)
      e.model.rotation.y=0
      const weak=e.rig.weak.getWorldPosition(g.point)
      g.pitch=Math.atan2(weak.y-g.pos.y,g.pos.z-weak.z)
      g.yaw=0
      for(let i=0;i<6&&targets.length===before;i++)tick()
      if(targets.length!==before-1)throw Error('Burst stopped at '+before+' enemies')
    }
    // Dispatch a fresh but too-early press in the same frame as the reveal.
    window.accidentalClick=()=>{
      const button=document.querySelector('.cards button')
      for(const type of ['pointerdown','pointerup','click']){
        button.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,detail:1,pointerType:'mouse'}))
      }
      document.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit1',key:'1',bubbles:true}))
    }
    return targets.length
  })
  assert.ok(count>2)
  await page.mouse.down()
  const burst=await page.evaluate(()=>{
    const {game:g,input}=driver
    while(g.enemies.list.length>1){
      nextTarget()
      if(driver.state!=='playing'||!input.fire||g.run.pending!==1||document.querySelector('.cards')){
        throw Error('Upgrade interrupted automatic fire with '+g.enemies.list.length+' enemies left')
      }
    }
    nextTarget()
    const {x,z}=g.arena.exit
    g.pos.set(x,1.65,z+1)
    return {firing:input.fire,ammo:g.item.ammo,clear:g.clear,level:g.run.level,pending:g.run.pending,
      nearExit:g.nearExit,canUse:g.nearby,state:driver.state}
  })
  assert.deepEqual(burst,{firing:false,ammo:32-count,clear:true,level:3,pending:2,
    nearExit:true,canUse:false,state:'playing'})
  await page.keyboard.press('KeyE')
  assert.equal(await page.evaluate(()=>driver.game.run.stage),1,'portal bypassed pending upgrades')
  await page.evaluate(()=>{
    tick(18)
    if(driver.state!=='cards')throw Error('No cards after the final kill')
    accidentalClick()
  })
  const status=()=>page.evaluate(()=>{
    const g=driver.game
    return {state:driver.state,pending:g.run.pending,choices:document.querySelectorAll('.cards button').length,
      mods:Object.values(g.run.mods).reduce((a,b)=>a+b,0)}
  })
  const two={state:'cards',pending:2,choices:3,mods:0}
  assert.deepEqual(await status(),two)
  await page.waitForFunction(()=>!document.pointerLockElement)
  await page.waitForTimeout(330)
  await page.mouse.up()
  await page.evaluate(()=>{
    // A delayed click without a new press must also be ignored.
    document.querySelector('.cards button').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))
    document.addEventListener('click',()=>accidentalClick(),{once:true})
  })
  assert.deepEqual(await status(),two)
  await page.locator('.cards button').first().click()
  assert.deepEqual(await status(),{state:'cards',pending:1,choices:3,mods:1})
  await page.waitForTimeout(330)
  await page.keyboard.press('Digit1')
  assert.deepEqual(await status(),{state:'playing',pending:0,choices:0,mods:2})
  assert.ok(await page.evaluate(()=>{
    const {game:g,input}=driver
    const ammo=g.item.ammo
    tick(10)
    return !input.fire&&!input.tap&&g.item.ammo===ammo&&g.nearby
  }),'fire resumed or portal stayed locked')
  await page.keyboard.press('KeyE')
  assert.equal(await page.evaluate(()=>driver.game.run.stage),2)
  await page.evaluate(()=>{
    const g=driver.game
    g.enemies.update=()=>{}
    Object.assign(g.run.bonuses,{momentum:15,guard:20})
    Object.assign(g.run,{streak:3,streakUntil:g.run.elapsed+1,hp:g.run.maxHp/4})
    tick()
  })
  assert.equal(await page.locator('#streak:visible span').textContent(),'×3 +15%')
  assert.ok(await page.locator('#status.guarded').isVisible())
  await page.evaluate(()=>{
    driver.game.run.hp++
    tick(26)
  })
  assert.ok(await page.locator('#streak').isHidden())
  assert.equal(await page.locator('#status.guarded').count(),0)
  assert.deepEqual(errors,[])
  console.log('OK held fire, delayed upgrades, accidental clicks, two choices and portal')
}finally{
  await browser.close()
}
