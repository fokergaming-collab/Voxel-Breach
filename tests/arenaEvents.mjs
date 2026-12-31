import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {arenaEvent,events} from '../src/arenaEvents.js'

const server=await createServer({server:{host:'127.0.0.1',port:5199,hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1152,height:648},hasTouch:true})
const errors=[]
page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const shot=name=>page.screenshot({path:'test-results/event-'+name+'.jpg',quality:92,timeout:60000})
try{
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game},input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle',timeout:90000})
  await page.locator('[data-action="slot1"]').click()
  await page.locator('[data-action="play"]').click()
  await page.evaluate(async()=>{
    await document.fonts.ready
    const {game:g,input}=driver
    window.renderScene=g.draw.bind(g)
    g.draw=()=>{}
    window.tick=(count=1)=>{for(let i=0;i<count;i++)g.update(.05,input)}
    window.audio=new AudioContext()
  })
  for(const id of Object.keys(events)){
    let seed=1
    while(arenaEvent(seed,{stage:4})!==id)seed++
    const duration=await page.evaluate(async ({seed,id})=>{
      const g=driver.game
      g.seed=seed
      g.run.stage=4
      g.run.hp=g.run.maxHp
      delete g.run.revenge
      g.load()
      tick(24)
      renderScene()
      if(g.time||g.transition?.event!==id)throw Error('Incorrect intro '+id)
      return Promise.all(['event','theme'].map(async layer=>{
        const bytes=await (await fetch('/audio/'+layer+'-'+id+'.mp3')).arrayBuffer()
        const buffer=await audio.decodeAudioData(bytes)
        if(!buffer.getChannelData(0).some(v=>Math.abs(v)>.04))throw Error('Silent '+layer+'-'+id)
        return buffer.duration
      }))
    },{seed,id})
    console.log(id,duration)
    assert.ok(Math.abs(duration[1]-3.5)<.05)
    await shot(id)
    const result=await page.evaluate(async id=>{
      const g=driver.game
      g.transition.skipped=true
      tick(2)
      if(id==='meteors')tick(35)
      if(id==='gravity'){driver.input.jump=true;tick(20)}
      if(id==='ammo'){
        for(let i=0;i<20;i++)g.shoot()
        g.reload()
        if(g.item.ammo!==g.gun.mag||g.reloading)throw Error('Magazine emptied')
      }
      if(id==='gold'){
        const e=g.enemies.list[0],{diamonds}=await import('/src/revenge.js')
        const before=diamonds()
        g.enemies.injure(e,g.pos,e.position,1e6)
        tick(10)
        if(diamonds()!==before+5)throw Error('No crystal reward')
      }
      renderScene()
      return {id:g.arenaEvent,badge:document.getElementById('eventBadge').textContent,
        warning:!document.getElementById('meteorAlarm').hidden,feet:g.motion.feet}
    },id)
    assert.equal(result.id,id)
    assert.ok(result.badge.includes(events[id].name))
    if(id==='meteors')assert.ok(result.warning)
    if(id==='gravity')assert.ok(result.feet>5)
    await shot(id+'-play')
    await page.evaluate(async id=>{
      const g=driver.game,{snapshotGame,restoreGame}=await import('/src/saves.js')
      const data=snapshotGame(g)
      restoreGame(g,data)
      if(g.arenaEvent!==id||g.transition||g.time!==data.time)throw Error('Restore '+id)
      if(id==='meteors'&&JSON.stringify(data.shower)!==JSON.stringify(g.shower))throw Error('Mismatch')
      if(id==='invasion'){
        g.run.hp=g.run.maxHp=10000
        tick(1203)
        if(!g.clear||g.enemies.remaining)throw Error('Invasion stalled')
      }
    },id)
  }
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>{driver.game.load();tick(26);renderScene()})
  await shot('phone')
  await page.setViewportSize({width:1152,height:648})
  const oldSeed=Array.from({length:1000},(_,i)=>i).find(i=>arenaEvent(i,{stage:11},'invasion'))
  await page.evaluate(seed=>{
    const g=driver.game
    g.seed=seed
    g.run.stage=11
    g.load()
    tick(26)
    renderScene()
    if(g.arenaEvent||g.transition?.chapter!==2||!document.querySelector('.chapter-name'))throw Error('Chapter opening replaced')
  },oldSeed)
  await shot('chapter')
  await page.evaluate(()=>{
    const g=driver.game
    g.run.stage=4
    g.load()
    if(g.transition)g.transition.skipped=true
    tick(2)
  })
  await page.keyboard.press('F7')
  await page.click('[data-admin=warp]')
  await page.click('[data-stage="6"]')
  await page.selectOption('#testEvent','blood')
  await shot('selector')
  const save=await page.evaluate(()=>localStorage.getItem('vb1.slot1'))
  await page.click('[data-admin=go]')
  await page.click('[data-admin=confirm]')
  await page.evaluate(()=>{tick(26);renderScene()})
  assert.equal(await page.evaluate(()=>driver.game.arenaEvent),'blood')
  await page.keyboard.press('KeyP')
  await page.click('[data-action=leave]')
  assert.equal(await page.evaluate(()=>localStorage.getItem('vb1.slot1')),save)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await server.close()
}
