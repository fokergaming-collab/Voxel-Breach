import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
const shot=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:92})
try{
  await mkdir('test-results',{recursive:true})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.driver={get game(){return game}, get state(){return state},input,loot};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  for(const a of ['slot1','play'])await page.locator('[data-action='+a+']').first().click()
  await page.evaluate(()=>{
    const {game:g,input}=driver
    const draw=g.draw.bind(g)
    g.draw=()=>{}
    g.transition=null
    g.run.stage=10
    g.clearArena({id:'vortex',rarity:4})
    g.pos.set(g.arena.chest.x,1.65,g.arena.chest.z+2.55)
    g.interact()
    if(!g.opening)throw Error('Missing opening')
    for(let i=0;i<24;i++)g.update(.05,input)
    draw()
    g.update(.05,input)
    g.draw=draw
    if(driver.state!=='reel')throw Error('Unexpected screen '+driver.state)
  })
  await page.waitForSelector('.reel')
  assert.ok(await page.locator('.reel-art i').count()>=136)
  // Measure the strip itself, including direction and any CSS transforms.
  async function checkSpin(calm=false){
    const {positions,duration,delay,offset,crossingError}=await page.locator('.reel-track').evaluate(async track=>{
      const {reelTicks}=await import('/src/reel.js')
      const spin=track.getAnimations()[0],time=spin.currentTime
      const {duration,delay}=spin.effect.getTiming()
      const positions=Array.from({length:61},(_,i)=>{
        spin.currentTime=duration*i/60
        return track.getBoundingClientRect().left
      })
      const winner=[...track.children].find(el=>el.querySelector('b').textContent==='Osobliwość')
      const b=winner.getBoundingClientRect()
      const offset=(b.x+b.width/2-innerWidth/2)/b.width
      const start=4,last=[...track.children].indexOf(winner)
      const curve=spin.effect.getTiming().easing.slice(13,-1).split(',').map(Number)
      const ticks=reelTicks({start,last,stop:last-offset,duration,curve})
      const crossingError=Math.max(...ticks.map((ms,i)=>{
        spin.currentTime=ms
        const x=track.children[start+i+1].getBoundingClientRect().left
        return Math.abs(x-innerWidth/2)
      }))
      spin.currentTime=time
      return {positions,duration,delay,offset,crossingError}
    })
    assert.ok(crossingError<1,crossingError)
    assert.equal(delay,0)
    assert.equal(duration,calm?3375:6000)
    const speeds=positions.slice(1).map((x,i)=>positions[i]-x)
    assert.ok(speeds.every((v,i)=>v>0&&(!i||v<speeds[i-1])))
    assert.ok(speeds[0]>speeds[30]*3&&speeds[30]>speeds[59]*20)
    assert.ok(Math.abs(offset)<.445,offset)
    return offset
  }
  const expectedOffset=await checkSpin()
  await page.keyboard.press('KeyQ')
  assert.equal(await page.evaluate(()=>driver.state),'reel')
  await page.waitForTimeout(1250)
  await shot('reel-desktop')
  await page.setViewportSize({width:390,height:844})
  await shot('reel-mobile')
  await page.waitForFunction(()=>!!document.querySelector('.reel.locked'))
  assert.equal(await page.locator('.focus b').textContent(),'Osobliwość')
  const delta=await page.locator('.focus').evaluate(el=>{
    const b=el.getBoundingClientRect()
    return (b.x+b.width/2-innerWidth/2)/b.width
  })
  assert.ok(Math.abs(delta-expectedOffset)<.005,delta)
  await shot('reel-lock')
  await page.waitForSelector('.drop-panel')
  assert.equal(await page.locator('.drop-panel h2').textContent(),'Osobliwość')
  assert.equal(await page.locator('.drop-medal b').textContent(),'Legendarna')
  await page.waitForTimeout(900)
  for(const [width,height] of [[390,844],[320,568],[568,320],[844,390],[1280,720]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(200)
    await shot('drop-'+width)
    assert.ok(await page.locator('.drop-panel').evaluate(panel=>[...panel.querySelectorAll('button,h2,canvas,.weapon-note')].every(el=>{
      const r=el.getBoundingClientRect()
      return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth
    })))
  }
  // Neither shortening the spin nor reduced motion should reroll the offer.
  await page.evaluate(()=>driver.loot())
  await page.keyboard.press('Space')
  assert.equal(await page.locator('.drop-panel h2').textContent(),'Osobliwość')
  await page.emulateMedia({reducedMotion:'reduce'})
  // Force an off-centre landing to catch accidental snapping in the renderer.
  await page.evaluate(()=>{
    const saved=Math.random
    try{
      driver.game.prefs.calmChests=true
      Math.random=()=>.875
      driver.loot()
    }finally{Math.random=saved}
  })
  const reducedOffset=await checkSpin(true)
  assert.ok(Math.abs(reducedOffset+.33)<.005,reducedOffset)
  assert.equal(await page.evaluate(()=>driver.state),'reel')
  await page.waitForFunction(()=>!!document.querySelector('.reel.locked'))
  assert.equal(await page.locator('.focus b').textContent(),'Osobliwość')
  await page.waitForSelector('.drop-panel')
  await page.keyboard.press('KeyE')
  assert.equal(await page.evaluate(()=>driver.game.item.id),'vortex')
  // Select a real 7★ interval with a high luck profile, and check that all
  // three views agree (draw, animated cards and final equipment choice).
  await page.emulateMedia({reducedMotion:'no-preference'})
  const expected=await page.evaluate(async()=>{
    const {loot,rarityIndex}=await import('/src/progression.js')
    const g=driver.game
    g.prefs.calmChests=false
    g.run.stage=20
    g.run.luck=.4
    g.drop=loot(g.run,null,null,()=>.99999999)
    driver.loot()
    return rarityIndex(g.drop.id)
  })
  assert.ok((await page.locator('.reel-card .drop-chance').allTextContents()).every(t=>/^1 na [\d ]+$/.test(t)))
  await page.waitForFunction(()=>!!document.querySelector('.reel.locked'))
  assert.equal(await page.locator('.focus .drop-chance strong').textContent(),expected)
  await shot('reel-divine')
  await page.waitForSelector('.drop-panel')
  await page.waitForTimeout(1200)
  assert.equal(await page.locator('.prize-fx').count(),1)
  assert.ok(await page.locator('.prize-fx').evaluate(c=>c.width>500&&c.height>300))
  assert.equal(await page.locator('.drop-medal b').textContent(),'Divine')
  assert.equal(await page.locator('.drop-medal svg').count(),7)
  assert.equal(await page.locator('.drop-odds strong').textContent(),expected)
  assert.equal(expected,'1 na 50 000 000')
  assert.doesNotMatch(await page.locator('.drop-odds').textContent(),/%/)
  for(const [width,height] of [[1280,720],[320,568],[568,320],[390,844]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(200)
    await shot('divine-'+width)
    assert.ok(await page.locator('.drop-panel').evaluate(panel=>[...panel.querySelectorAll('button,h2,canvas,.weapon-note,.drop-odds strong')].every(el=>{
      const r=el.getBoundingClientRect()
      return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth
    })))
  }
  await page.keyboard.press('KeyE')
  assert.equal(await page.evaluate(()=>driver.game.item.id),'judgement')
  assert.equal(await page.locator('.prize-fx').count(),0)
  assert.deepEqual(errors,[])
  console.log('Reel, resize, result and equipment OK')
}finally{await browser.close()}
