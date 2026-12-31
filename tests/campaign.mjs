// Fast-forward a whole run using lethal test shots. Injection only affects
// the in-memory Playwright page. Menus, XP, loot and portals run normally.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1152,height:648},hasTouch:true})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
const shot=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:92,timeout:25000})
try{
  // This baseline checks exact XP and all ten flyovers. Variable encounters
  // and their own introductions are covered by arenaEvents.mjs.
  await page.route('**/src/arenaEvents.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace('if(sandbox||','if(true||sandbox||')})
  })
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game}, get state(){return state},input,activate};\n'})
  })
  await page.addInitScript(()=>localStorage.setItem('vb1.settings',JSON.stringify({menuVolume:0,scoreMuted:true})))
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  await page.locator('[data-action="play"]').click()
  await page.evaluate(()=>{
    const {game:g,input}=driver
    window.renderScene=g.draw.bind(g)
    g.draw=()=>{}
    window.tick=(dt=.04)=>{if(driver.state==='playing')g.update(dt,input)}
    window.warp=()=>{
      for(let i=0;i<125&&g.transition;i++)tick(.05)
      if(g.transition)throw Error('Stalled transition on '+g.run.stage)
      tick()
    }
    window.clearLevel=()=>{
      const enemies=g.enemies,dir=g.ray.direction.set(0,0,-1)
      let waits=0
      while(enemies.remaining){
        if(!enemies.list.length){
          if(g.clear||++waits>120)throw Error('Wave stalled or early clear at '+g.run.stage)
          tick()
          continue
        }
        const e=enemies.list[0]
        const start=e.rig.weak.getWorldPosition(g.point).clone()
        start.z+=4
        // Another unit may cross this ray in front of the intended target.
        const lethal=Math.max(...enemies.list.map(unit=>unit.maxHp))
        if(!enemies.shoot(start,dir,6,lethal)?.killed)throw Error('Missed '+e.kind+' on '+g.run.stage)
        tick()
        if(driver.state!=='playing')throw Error('Premature upgrade at '+g.run.stage)
      }
      if(g.run.pending){
        for(let i=0;i<16;i++)tick()
        if(driver.state!=='cards'||!g.clear)throw Error('Missing upgrade at '+g.run.stage)
        while(driver.state==='cards')driver.activate('card0')
      }
      if(!g.clear||driver.state!=='playing')throw Error('Level did not clear')
    }
    window.interactAt=p=>{g.pos.set(p.x,1.65,p.z+2.55);g.interact()}
  })
  const names=new Set()
  for(let n=1;n<=100;n++){
    if(n%10===1){
      const intro=await page.evaluate(()=>{
        const g=driver.game,t=g.run.elapsed
        g.melee()
        for(let i=0;i<22;i++)tick(.05)
        renderScene()
        const text=selector=>document.querySelector(selector).textContent
        return {stage:g.run.stage,name:text('.chapter-name'),label:text('.chapter-label'),
          range:text('.chapter-range'),frozen:g.run.elapsed===t&&g.slash===0&&!g.time}
      })
      names.add(intro.name)
      assert.equal(intro.stage,n)
      assert.equal(intro.frozen,true)
      assert.equal(intro.label,'Etap '+String(Math.ceil(n/10)).padStart(2,'0'))
      assert.equal(intro.range,'Poziomy '+String(n).padStart(2,'0')+' – '+(n+9))
      if(n>11)await shot('chapter'+Math.ceil(n/10))
      await page.evaluate(()=>warp())
    }
    if(n%10===0){
      const boss=await page.evaluate(()=>{
        const g=driver.game,t=g.run.elapsed
        if(!g.transition?.scene)throw Error('Missing boss scene')
        for(let i=0;i<54;i++)tick(.05)
        renderScene()
        return {name:document.querySelector('.boss-name').textContent,expected:g.boss.name,
          frozen:g.run.elapsed===t&&g.time===0&&g.boss.hp===g.boss.maxHp}
      })
      assert.equal(boss.name,boss.expected)
      assert.ok(boss.frozen)
      await shot('reveal'+n/10)
      await page.evaluate(()=>warp())
    }
    if(n===100){
      await page.evaluate(()=>{for(let i=0;i<15;i++)tick();renderScene()})
      await shot('finalBoss')
    }
    const result=await page.evaluate(()=>{
      const g=driver.game,stage=g.run.stage,boss=!!g.boss?.boss,elite=!!g.boss?.elite
      clearLevel()
      const drop=!!g.drop
      if(drop){
        interactAt(g.arena.chest)
        for(let i=0;i<65;i++)tick()
        if(driver.state==='reel')driver.activate('reveal')
        if(driver.state!=='loot')throw Error('No loot at '+stage)
        if(g.run.inventory.length===3)driver.activate('swap0')
        driver.activate('take')
      }
      interactAt(g.arena.exit)
      return {stage,boss,elite,drop,leaving:!!g.transition?.leaving,inventory:g.run.inventory.length}
    })
    assert.deepEqual(result,{stage:n,boss:n%10===0,elite:n%10===5,drop:n===5||n%10===0,leaving:n%10===0,inventory:Math.min(3,1+Number(n>=5)+Math.floor(n/10))})
    if(n%10===0){
      const gate=await page.evaluate(()=>{
        for(let i=0;i<8;i++)tick()
        renderScene()
        const node=document.querySelector('.gate')
        const opacity=Number(getComputedStyle(node).opacity)
        const width=node.offsetWidth
        for(let i=0;i<7;i++)tick()
        return {opacity,width}
      })
      assert.ok(gate.opacity>0&&gate.width===1152,JSON.stringify(gate))
    }
  }
  assert.equal(names.size,10)
  const outcome=await page.evaluate(()=>{
    const {state,game:g}=driver
    return {state,stage:g.run.stage,bosses:g.run.bosses,level:g.run.level,inventory:g.run.inventory.length,
      continuous:g.run.streak===g.run.kills}
  })
  // Instant lethal shots keep the streak alive across all 99 portals.
  assert.deepEqual(outcome,{state:'won',stage:100,bosses:10,level:29,inventory:3,continuous:true})
  await page.waitForTimeout(300)
  await shot('victory')
  const file=page.locator('.secret-file summary')
  assert.ok(await page.locator('.secret-chat').isHidden())
  await file.tap()
  await page.waitForSelector('.secret-chat:visible')
  await shot('victory-secret')
  await file.focus()
  await page.keyboard.press('Enter')
  assert.ok(await page.locator('.secret-chat').isHidden())
  await page.locator('[data-action="play"]:visible').click()
  assert.equal(await page.evaluate(()=>driver.game.run.stage),1)
  assert.deepEqual(errors,[])
  console.log('Campaign OK',outcome,[...names])
}finally{await browser.close()}
