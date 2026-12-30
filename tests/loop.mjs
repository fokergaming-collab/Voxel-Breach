// In-memory test driver, injected into the local Vite response only.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1152,height:648}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
const shot=async n=>page.screenshot({path:'test-results/'+n+'.jpg',quality:92,timeout:14000})
const click=a=>page.locator('[data-action="'+a+'"]:visible').first().click({timeout:6000})
try{
  await mkdir('test-results',{recursive:true})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replace('function loop(t){','function loop(t){if(window.manual)return;')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game}, get state(){return state},input,activate};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await click('slot1')
  await click('play')
  await page.waitForFunction(()=>window.driver?.game?.time>.4,null,{timeout:25000})
  const get=()=>page.evaluate(()=>{const {state,game:g}=driver;return {state,stage:g.run.stage,hp:g.run.hp,kills:g.run.kills,xp:g.run.xp,level:g.run.level,alive:g.enemies.list.length,boss:g.boss?.name,clear:g.clear,drop:g.drop,inventory:g.run.inventory.map(i=>i.id)}})
  await page.evaluate(()=>{
    window.manual=true
    const {game:g,input}=driver
    window.duels={}
    window.advance=(n=1,shoot=false)=>{
      const draw=g.draw
      g.draw=()=>{}
      try{for(let i=0;i<n&&driver.state==='playing';i++){
        if(shoot&&g.enemies.list.length){
          const e=g.enemies.list[0]
          // Circle the target during sustained fire so the driver no
          // longer stands inside every marked attack. Use the actual
          // weapon, reload timing, damage, HP and live enemy movement.
          const offset=e.boss||e.elite?6.5:3.3
          for(let j=0;j<12;j++){
            g.yaw=g.time*7.5/offset+j*Math.PI/6
            g.pos.set(e.position.x+Math.sin(g.yaw)*offset,1.65,e.position.z+Math.cos(g.yaw)*offset)
            const p=g.pos
            const inside=g.walls.some(b=>b.containsPoint(p))
            if(!inside&&Math.abs(p.x)<g.arena.bounds.maxX-.5&&Math.abs(p.z)<g.arena.bounds.maxZ-.5)break
          }
          const weak=e.rig.weak.getWorldPosition(g.point)
          g.yaw=Math.atan2(g.pos.x-weak.x,g.pos.z-weak.z)
          g.pitch=Math.atan2(weak.y-g.pos.y,Math.hypot(g.pos.x-weak.x,g.pos.z-weak.z))
          input.tap=true
        }
        const leader=shoot&&g.boss, hp=leader?.hp
        g.update(.04,input)
        if(leader&&hp>leader.hp){
          const duel=window.duels[leader.name]??={first:g.time,hits:0,maxHp:leader.maxHp}
          duel.hits++
          if(!leader.hp)duel.seconds=Number((g.time-duel.first).toFixed(2))
        }
      }}finally{g.draw=draw;draw.call(g)}
    }
    const e=g.enemies.list[0]
    const weak=e.rig.weak.getWorldPosition(g.point)
    g.pos.set(weak.x,1.65,weak.z+6)
    g.pitch=Math.atan2(weak.y-g.pos.y,6)
    g.yaw=0
    input.tap=true
    advance(2)
    const digit=document.querySelector('.number.critical span')
    const animation=digit.getAnimations()[0]
    animation.pause()
    const sample=t=>{
      animation.currentTime=t
      const style=getComputedStyle(digit)
      return [new DOMMatrix(style.transform).m41,Number(style.opacity)]
    }
    const early=sample(125),late=sample(930)
    if(Math.abs(late[0]-early[0])<25||late[1]>=.4||late[1]<=0)throw Error('Missing damage arc or fade')
    animation.currentTime=245
  })
  assert.equal(await page.locator('#gun.multiple').count(),0)
  await shot('hit')
  assert.match(await page.locator('.number.critical').first().textContent(),/^\d+$/)
  await page.evaluate(()=>{
    document.querySelector('.number.critical span').getAnimations()[0].finish()
    const g=driver.game,e=g.enemies.list[0]
    g.pos.set(e.position.x,1.65,e.position.z+2)
    g.pitch=g.yaw=0
    advance()
  })
  await page.keyboard.press('KeyV')
  await page.evaluate(()=>advance(5))
  assert.equal((await get()).kills,0)
  await shot('knife')
  await page.evaluate(()=>advance())
  assert.equal((await get()).kills,1)
  assert.equal(await page.locator('#ammo').textContent(),'11')
  await shot('knifeHit')
  await page.evaluate(()=>advance(10))
  for(let stage=1;stage<=10;stage++){
    assert.equal((await get()).stage,stage)
    if(stage===5)await shot('elite')
    if(stage===10){
      await page.evaluate(()=>advance(56))
      await shot('boss')
      await page.evaluate(()=>advance(65))
    }
    for(let i=0;i<40;i++){
      const s=await get()
      if(s.state==='cards'){
        assert.equal(s.alive,0)
        assert.ok(s.clear)
        assert.equal(await page.locator('.cards button').count(),3)
        await page.waitForTimeout(330)
        await shot('cards'+stage)
        await page.keyboard.press('Digit1')
        await page.evaluate(()=>advance(9))
        await shot('mods'+stage)
        continue
      }
      if(s.state!=='playing')break
      if(s.clear){
        if(!await page.evaluate(()=>driver.game.choosingSoon))break
        await page.evaluate(()=>advance(14))
        continue
      }
      await page.evaluate(()=>{advance(80,true)})
    }
    const s=await get()
    console.log('Clear',s)
    assert.equal(s.clear,true)
    assert.equal(s.state,'playing')
    assert.equal(Boolean(s.drop),stage===5||stage===10)
    if(stage<=2)assert.equal(s.level,1)
    await page.evaluate(()=>{const g=driver.game;g.yaw=g.pitch=0;g.pos.set(g.target.x,1.65,g.target.z+2.6);advance(20)})
    if(stage===1||stage===5||stage===10)await shot('clear'+stage)
    if(s.drop){
      const onCase=()=>page.evaluate(()=>{
        const {game:g,input}=driver
        const {x,z}=g.arena.chest
        g.pos.set(x,1.65,z+2.6)
        g.yaw=g.pitch=0
        input.keys.add('KeyW')
        advance(10)
        const gap=g.pos.z-z
        input.jump=true
        advance(9)
        input.keys.clear()
        advance(14)
        return {gap,feet:g.motion.feet}
      })
      const closed=await onCase()
      assert.ok(Math.abs(closed.gap-1.01)<.001)
      assert.equal(closed.feet,1.22)
      await page.keyboard.press('KeyE')
      await page.evaluate(()=>advance(26))
      await page.waitForTimeout(300)
      await shot('opening'+stage)
      await page.evaluate(()=>advance(25))
      assert.equal((await get()).state,'reel')
      await page.keyboard.press('Space')
      assert.equal((await get()).state,'loot')
      await page.waitForTimeout(400)
      await shot('weapon'+stage)
      if(process.argv.includes('--skip')){
        await page.keyboard.press('KeyQ')
        assert.deepEqual((await get()).inventory,['pistol'])
      }else{
        await click('take')
        assert.equal((await get()).inventory.length,stage===5?2:3)
        if(stage===5){
          assert.ok(await page.evaluate(()=>driver.game.gun.auto))
          // Keep the existing pistol benchmark for the chapter boss.
          await page.keyboard.press('Digit1')
        }
      }
      const opened=await onCase()
      assert.equal(opened.feet,.83)
      assert.equal(await page.locator('#gun.multiple').count(),process.argv.includes('--skip')?0:1)
      await page.evaluate(()=>{const g=driver.game; g.pos.set(g.arena.exit.x,1.65,g.arena.exit.z+2);advance(15)})
    }
    const portalHP=(await get()).hp
    await page.keyboard.press('KeyE')
    if(stage===10){
      await page.evaluate(()=>advance(8))
      await shot('portal')
      await page.evaluate(()=>advance(35))
      assert.equal(await page.locator('.chapter-name').textContent(),'Dżungla Jadeitu')
      await shot('chapter2')
      await page.evaluate(()=>advance(120))
    }else await page.evaluate(()=>advance(10))
    assert.equal((await get()).hp,portalHP)
  }
  const duels=await page.evaluate(()=>window.duels)
  console.log('Timed fights',duels)
  assert.ok(duels['Wezyr artylerii'].seconds>3)
  assert.ok(duels['Sułtan Mosiądzu'].seconds>6)
  assert.equal((await get()).stage,11)
  assert.equal((await get()).level,4)
  await page.evaluate(()=>{advance(2300)})
  console.log('Death',await get())
  assert.equal((await get()).state,'dead')
  await page.waitForTimeout(300)
  await shot('dead')
  await click('play')
  await page.evaluate(()=>advance(150))
  const s=await get()
  assert.equal(s.hp,100)
  assert.equal(s.stage,1)
  assert.deepEqual(s.inventory,['pistol'])
  assert.deepEqual(errors,[])
  console.log('OK restart, clear, level, boss, loot, death')
} finally {await browser.close()}
