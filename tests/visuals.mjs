import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:960,height:540},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const shot=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:92,timeout:30000})
try{
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const src=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:src+'\nwindow.driver={get game(){return game}, get state(){return state},input,WEAPONS};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').tap()
  await page.locator('[data-action="settings"]').tap()
  await page.locator('#scoreMuted').check()
  await page.locator('[data-action="back"]:visible').first().tap()
  await page.locator('[data-action="play"]').tap()
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.seed=9831
    window.advance=elapsed=>{
      if(driver.state==='playing')g.update(elapsed,input)
    }
    window.frameAt=t=>{
      if(!g.transition)throw Error('Intro already over')
      advance(t-g.transition.elapsed)
    }
    window.visit=n=>{
      g.run.stage=n
      g.load()
    }
    window.clearUI=()=>{
      for(const a of document.getAnimations())if(a.playState==='running'&&a.effect.getTiming().iterations!==Infinity)a.finish()
    }
  })
  for(let i=1;i<=10;i++){
    const stage=1+(i-1)*10
    await page.evaluate(visitStage=>{visit(visitStage); frameAt(1.25)},stage)
    await shot('fly'+i+'a')
    await page.evaluate(()=>frameAt(3.12))
    await shot('fly'+i+'b')
    if(i===1){
      await page.evaluate(()=>frameAt(4.23))
      await shot('cut')
    }
    await page.evaluate(()=>frameAt(4.62))
    if(i===1)await shot('fly1c')
    const result=await page.evaluate(()=>{
      const g=driver.game,t=g.run.elapsed
      frameAt(6)
      const ended=!g.transition&&g.run.elapsed===t&&g.pos.x===g.arena.spawn.x&&g.pos.z===g.arena.spawn.z
      advance(.02)
      return ended
    })
    assert.equal(result,true)
  }
  await page.evaluate(()=>{visit(1);frameAt(.86)})
  await page.touchscreen.tap(420,220)
  assert.ok(await page.evaluate(()=>{advance(.02);return !driver.game.transition}))
  await page.evaluate(()=>{visit(11);frameAt(.8)})
  await page.keyboard.press('Space')
  assert.ok(await page.evaluate(()=>{advance(.02);return !driver.game.transition&&!driver.input.jump}))
  await page.emulateMedia({reducedMotion:'reduce'})
  const gentle=await page.evaluate(()=>{
    visit(1)
    const g=driver.game,p=g.pos.clone(),before=g.run.elapsed
    frameAt(.85)
    const dist=p.distanceTo(g.pos)
    frameAt(3)
    return dist>1&&g.pos.y<6&&g.transition.gentle&&g.run.elapsed===before
  })
  assert.ok(gentle)
  const reduced=await page.evaluate(()=>{
    driver.game.prefs.flyovers=false
    visit(21)
    const p=driver.game.pos.clone()
    frameAt(.85)
    const dist=p.distanceTo(driver.game.pos)
    frameAt(2.85)
    driver.game.prefs.flyovers=true
    return {dist,done:!driver.game.transition}
  })
  assert.deepEqual(reduced,{dist:0,done:true})
  const gentleBoss=await page.evaluate(()=>{
    visit(40)
    const g=driver.game,t=g.run.elapsed,p=g.pos.clone()
    frameAt(1.3)
    const dist=g.pos.distanceTo(p)
    frameAt(4.9)
    return {moving:dist>.01,done:!g.transition&&g.run.elapsed===t&&g.pos.z===g.arena.spawn.z}
  })
  assert.deepEqual(gentleBoss,{moving:true,done:true})
  await page.emulateMedia({reducedMotion:'no-preference'})
  for(const [width,height] of [[390,844],[844,390],[1152,648]]){
    await page.setViewportSize({width,height})
    for (const n of [10,40,90,100]){
      await page.evaluate(stage=>{
        driver.game.resize()
        visit(stage)
        frameAt(.94)
      },n)
      if(width===1152)await shot('close'+n)
      await page.evaluate(()=>frameAt(2.55))
      const box=await page.locator('.boss-name').boundingBox()
      assert.ok(box&&box.x>=0&&box.x+box.width<=width,'Clipped boss name '+n+' at '+width)
      if(width===390)await shot('mobileBoss'+n)
      if(n===10)await page.touchscreen.tap(188,216)
      else await page.keyboard.press('Space')
      assert.ok(await page.evaluate(()=>{
        const g=driver.game,elapsed=g.run.elapsed
        advance(.02)
        return !g.transition&&!driver.input.jump&&g.pos.z===g.arena.spawn.z&&g.run.elapsed===elapsed
      }))
    }
  }
  const icons=await page.evaluate(()=>{
    const {game:g,WEAPONS}=driver
    visit(100)
    frameAt(4.9)
    g.run.inventory=WEAPONS.map(w=>({id:w.id,rarity:0,ammo:w.mag}))
    g.run.hp=23
    g.run.level=26
    g.run.xp=1970
    g.run.goal=2270
    g.enemies.update=()=>{}
    return WEAPONS.map((w,i)=>{
      g.equip(i)
      advance(.02)
      const node=document.getElementById('gun')
      if(node.textContent!=='★'.repeat(g.item.rarity+1)||w.id!==node.dataset.id)throw Error('Wrong icon '+w.name)
      return node.innerHTML
    })
  })
  assert.equal(new Set(icons).size,60)
  for(const [w,h] of [[1280,720],[1024,768],[868,600],[844,390],[740,550],[640,360],[568,320],[390,844],[320,568],[768,1024]]){
    await page.setViewportSize({width:w,height:h})
    const overlaps=await page.evaluate(()=>{
      const g=driver.game
      g.resize()
      g.equip(6)
      advance(.32)
      clearUI()
      const selectors=['#stageBox','#radar','#experience','#boss','#status','#weapon','.touch-top','#knife','#aim','#shoot','#refill','#jump','#slide','#crouch']
      const boxes=selectors.map(s=>document.querySelector(s).getBoundingClientRect())
      const issues=[]
      boxes.forEach((b,i)=>{
        if(b.left<0||b.right>innerWidth||b.bottom>innerHeight||b.top<0)issues.push(selectors[i]+' clipped')
        boxes.slice(0,i).forEach((a,j)=>{
          if(a.left<b.right&&a.right>b.left&&a.bottom>b.top&&a.top<b.bottom)issues.push(selectors[i]+' + '+selectors[j])
        })
      })
      return issues
    })
    console.log(w,h,overlaps)
    await shot('layout'+w)
    if(overlaps.length)errors.push([w,overlaps])
  }
  assert.deepEqual(errors,[])
  console.log('All 10 flyovers, both skip controls, reduced motion and 60 silhouettes OK')
}finally{await browser.close()}
