import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:960,height:540}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const click=action=>page.locator('button[data-action="'+action+'"]:visible').first().click({timeout:15000})
try{
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replace('function loop(t){','function loop(t){if(window.manual)return;')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game}, get state(){return state},prefs,mouse,input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await click('slot1')
  await click('settings')
  await page.locator('#sensitivity').press('ArrowLeft')
  await page.locator('#adsSensitivity').press('ArrowRight')
  await click('sight')
  await page.locator('[value="tee"]').click()
  await page.locator('[data-key="dotColor"]').nth(2).click()
  await page.reload({waitUntil:'networkidle'})
  await click('slot1')
  const values=await page.evaluate(()=>driver.prefs)
  assert.deepEqual([values.sensitivity,values.adsSensitivity,values.crossShape,values.dotColor],[49.5,59,'tee','#48ebff'])
  await click('play')
  await page.waitForFunction(()=>driver.game.time>.3&&document.pointerLockElement)
  await page.evaluate(()=>{
    window.manual=true
    const {game:g,input}=driver
    const draw=g.draw
    g.draw=()=>{}
    g.enemies.update=()=>{}
    window.step=n=>{
      g.draw=()=>{}
      for(let i=0;i<n;i++)g.update(.02,input)
      g.draw=draw
      g.draw()
    }
  })
  await page.keyboard.down('KeyX')
  const crouch=await page.evaluate(()=>{
    step(25)
    return {y:driver.game.pos.y,drift:parseFloat(document.getElementById('reticle').style.getPropertyValue('--drift'))}
  })
  assert.ok(crouch.y<1.1&&crouch.drift<0)
  await page.mouse.click(480,270)
  const first=await page.evaluate(()=>{
    step(1)
    const g=driver.game
    return {ammo:g.item.ammo,angle:g.ray.direction.angleTo(g.camera.getWorldDirection(g.point)),
      drift:parseFloat(document.getElementById('reticle').style.getPropertyValue('--drift'))}
  })
  assert.equal(first.ammo,11)
  assert.ok(first.angle<=.009*.581&&first.drift>crouch.drift)
  await page.keyboard.up('KeyX')
  const result=await page.evaluate(()=>{
    const {game:g,input,mouse}=driver
    step(25)
    const move=(dx,dy)=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:dx,movementY:dy}))
    mouse.acquired(performance.now()-100)
    input.keys.add('KeyW');input.keys.add('ShiftLeft')
    const before=g.yaw
    move(1500,-920)
    mouse.apply(g,.016)
    const warp=g.yaw-before
    move(45,0);move(55,0)
    mouse.apply(g,.016)
    const turn=g.yaw-before
    g.pitch=1.2
    g.run.inventory.push({id:'smg',ammo:2,rarity:3})
    g.equip(1)
    step(15)
    return {warp,turn}
  })
  assert.equal(result.warp,0)
  assert.ok(Math.abs(result.turn+100*49.5*.000026)<.00001)
  await page.mouse.down()
  const burst=await page.evaluate(()=>{
    const {game:g,input,state}=driver
    document.dispatchEvent(new MouseEvent('mousemove',{buttons:0,movementX:0,movementY:0}))
    const fire=input.fire
    step(14)
    return {fire,state,gun:g.gun.id,ammo:g.item.ammo,reloading:g.reloading>0,lock:!!document.pointerLockElement}
  })
  assert.deepEqual(burst,{fire:true,state:'playing',gun:'smg',ammo:0,reloading:true,lock:true})
  await page.evaluate(()=>step(95))
  assert.equal(await page.evaluate(()=>driver.game.item.ammo),32)
  await page.mouse.up()
  await page.mouse.down()
  await page.evaluate(()=>step(8))
  await page.mouse.up()
  assert.ok(await page.evaluate(()=>driver.game.item.ammo<=30))
  await page.keyboard.press('KeyR')
  await page.mouse.down()
  await page.evaluate(()=>step(90))
  assert.equal(await page.evaluate(()=>driver.game.item.ammo),32)
  await page.mouse.up()
  await page.evaluate(()=>{
    const {game:g,input}=driver
    input.keys.clear()
    input.aim=true
    g.pitch=0;g.yaw=0
    g.run.mods.scope=2
    g.equip(1)
    step(24)
  })
  await page.screenshot({path:'test-results/scope.jpg'})
  assert.equal(await page.locator('#optic').evaluate(el=>el.style.opacity),'1')
  await page.keyboard.press('KeyQ')
  assert.equal(await page.evaluate(()=>driver.game.item.id),'pistol')
  await page.keyboard.press('KeyQ')
  assert.equal(await page.evaluate(()=>driver.game.item.id),'smg')
  for(const stage of [12,32,42,52,62,72,82,92]){
    await page.evaluate(i=>{
      const g=driver.game
      driver.input.aim=false
      g.run.stage=i
      g.load()
      step(15)
      document.querySelector('#intro').getAnimations().forEach(a=>a.finish())
    },stage)
    await page.screenshot({path:'test-results/biome'+Math.ceil(stage/10)+'.jpg'})
  }
  await page.evaluate(()=>{
    const g=driver.game
    g.run.streak=3
    g.run.streakUntil=g.run.elapsed+3
    step(1)
  })
  assert.equal(await page.locator('#streak:visible span').textContent(),'×3')
  await page.screenshot({path:'test-results/streak.jpg'})
  await page.evaluate(()=>{
    const g=driver.game
    g.run.streakUntil=0
    g.clearArena(null)
    g.yaw=-Math.atan2(g.target.x-g.pos.x,g.pos.z-g.target.z)
    step(1)
  })
  const bearing=()=>page.locator('#prompt.navigate').evaluate(el=>parseFloat(el.style.getPropertyValue('--bearing')))
  assert.ok(Math.abs(await bearing())<.01)
  await page.evaluate(()=>{driver.game.yaw+=Math.PI/2;step(1)})
  assert.ok(Math.abs(await bearing()-Math.PI/2)<.01)
  await page.screenshot({path:'test-results/guide.jpg'})
  assert.deepEqual(errors,[])
  console.log('OK crouched first shot, automatic reload, held click, mouse spikes, persisted settings, optics and biomes')
}finally{await browser.close()}
