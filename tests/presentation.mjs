import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{
    window.tracks=[]
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer.duration>4.8){
        tracks.push({source:this,offset:args[1],duration:args[2],stopped:false})
      }
      return start.apply(this,args)
    }
    AudioBufferSourceNode.prototype.stop=function(...args){
      const cue=tracks.find(t=>t.source===this)
      if(cue)cue.stopped=true
      return stop.apply(this,args)
    }
  })
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const src=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:src+'\nwindow.driver={get game(){return game},input,pause,resume,playScore,stopScore};\n'})
  })
  const shot=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:94})
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  await page.locator('[data-action="play"]').click()
  await page.waitForFunction(()=>tracks.length===1)
  await page.evaluate(()=>{
    const {game:g,input}=driver
    window.tick=dt=>g.update(dt,input)
    tick(.71)
    driver.pause()
  })
  assert.ok(await page.evaluate(()=>tracks[0].stopped))
  await page.evaluate(()=>driver.resume())
  await page.waitForFunction(()=>tracks.length===2)
  assert.ok(Math.abs(await page.evaluate(()=>tracks[1].offset)-(.02+.71*(5.84-.02)/5.95))<1e-6)
  await page.keyboard.press('Space')
  assert.ok(await page.evaluate(()=>{tick(.02);return !driver.game.transition&&tracks[1].stopped}))
  await page.evaluate(()=>{
    const g=driver.game
    g.run.hp=76
    g.pitch=-.31
    g.health.spawn({position:g.pos.clone().set(0,0,g.pos.z-7),aimHeight:1},0)
    for(let i=0;i<16;i++)tick(.05)
  })
  const radarPlus=()=>page.evaluate(()=>{
    const map=document.querySelector('#map')
    const pixels=map.getContext('2d').getImageData(0,0,map.width,map.height).data
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]===0x35&&pixels[i+1]===0xff&&pixels[i+2]===0x86)return true
    }
    return false
  })
  assert.ok(await radarPlus())
  await shot('health-drop')
  const hp=await page.evaluate(()=>{
    const g=driver.game
    g.pos.z-=7
    tick(.03)
    // Keep the player marker from covering an erroneously retained plus.
    g.pos.z+=7
    tick(.01)
    return [g.run.hp,document.querySelector('.healed')?.textContent]
  })
  assert.deepEqual(hp,[81,'+5 PZ'])
  assert.equal(await radarPlus(),false)
  await page.evaluate(()=>tick(.4))
  await shot('health-collected')
  await page.evaluate(()=>{
    const g=driver.game
    g.run.stage=10
    g.load()
  })
  await page.waitForFunction(()=>tracks.length===3)
  await page.evaluate(()=>tick(2.46))
  await shot('sultan')
  await page.evaluate(()=>tick(2.36))
  assert.ok(await page.evaluate(()=>tracks[2].stopped&&tracks[2].duration===4.8))
  const results=await page.evaluate(async()=>{
    const audio=driver
    for(let i=2;i<=10;i++)await audio.playScore({chapter:i,elapsed:0,duration:5.95})
    for(let i=2;i<=10;i++)await audio.playScore({chapter:i,elapsed:0,duration:4.8,scene:true})
    audio.stopScore()
    return tracks.slice(1).map(({source,stopped})=>{
      const buf=source.buffer,data=buf.getChannelData(0)
      const rms=Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length)
      return stopped&&buf.duration>4.8&&buf.numberOfChannels===2&&rms>.04&&rms<.28
    })
  })
  assert.deepEqual(results,Array(20).fill(true))
  await page.evaluate(()=>{
    const g=driver.game
    g.run.stage=2
    g.load()
  })
  await page.waitForFunction(()=>tracks.length===22)
  assert.ok(await page.evaluate(()=>{
    const short=tracks.at(-1)
    tick(1.48)
    return short.duration===1.43&&short.stopped&&!driver.game.transition
  }))
  assert.deepEqual(errors,[])
  console.log('20 stereo cues, pause, offset, skip, boss, health pickup and HUD OK')
}finally{await browser.close()}
