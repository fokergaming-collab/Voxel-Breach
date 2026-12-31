import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    window.players=[]
    window.gains=[]
    window.cues=[]
    window.AudioContext=class extends AudioContext {
      createGain(){
        const gain=super.createGain()
        gains.push(gain)
        return gain
      }
      createBufferSource(){
        const sound=super.createBufferSource()
        cues.push(sound)
        return sound
      }
    }
    window.Audio=class extends Audio {
      constructor(...args){super(...args);players.push(this)}
    }
  })
  const click=a=>page.locator('[data-action="'+a+'"]:visible').first().click()
  const playing=()=>page.waitForFunction(()=>players.length===1&&!players[0].paused&&players[0].currentTime>.2)
  const paused=()=>page.waitForFunction(()=>players[0].paused)
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  assert.equal(await page.evaluate(()=>players.length),0)
  await page.keyboard.press('1')
  await playing()
  assert.equal(await page.locator('footer small').textContent(),'V 3.2.1')
  assert.ok(await page.evaluate(()=>players[0].loop&&Math.abs(players[0].duration-96)<.05))
  assert.equal(await page.locator('#theme, [data-action="music"]').count(),0)
  assert.doesNotMatch(await page.locator('#menu').innerText(),/Sygnał z Bazaru/)
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vb1.settings')))
  const speaker=page.locator('#speaker'),slider=page.locator('#menuVolume')
  assert.equal(await slider.isVisible(),false)
  await page.evaluate(()=>{players[0].currentTime=95.7})
  await page.waitForFunction(()=>players[0].currentTime<2&&!players[0].paused)
  await click('sound')
  assert.equal(await speaker.getAttribute('aria-expanded'),'true')
  assert.equal(await slider.inputValue(),'65')
  assert.equal(await page.locator('#menuPercent').textContent(),'65%')
  await page.keyboard.press('ArrowLeft')
  assert.equal((await saved()).menuVolume,64)
  await page.keyboard.press('Home')
  await paused()
  assert.equal((await saved()).menuVolume,0)
  assert.equal((await saved()).scoreVolume,100)
  assert.equal((await saved()).scoreMuted,false)
  assert.equal(await speaker.getAttribute('data-silent'),'true')
  await page.keyboard.press('Escape')
  assert.equal(await slider.isVisible(),false)
  await page.reload({waitUntil:'networkidle'})
  await click('slot1')
  assert.equal(await page.evaluate(()=>players.length),0)
  await click('sound')
  assert.equal(await slider.inputValue(),'0')
  await slider.press('End')
  await slider.press('ArrowLeft')
  await playing()
  await page.mouse.click(640,350)
  assert.equal(await slider.isVisible(),false)
  await click('settings')
  assert.equal(await page.locator('.config #menuVolume').count(),0)
  await click('restore')
  assert.equal((await saved()).menuVolume,99)
  await page.locator('#scoreVolume').press('Home')
  await page.locator('#scoreVolume').press('ArrowRight')
  assert.deepEqual(await page.evaluate(()=>{
    const prefs=JSON.parse(localStorage.getItem('vb1.settings'))
    return [prefs.menuVolume,prefs.scoreVolume,prefs.volume]
  }),[99,1,62])
  await page.locator('#scoreVolume').press('End')
  await click('back')
  await click('sound')
  assert.equal(await slider.inputValue(),'99')
  await click('sound')
  assert.equal(await slider.isVisible(),false)
  const t=await page.evaluate(()=>players[0].currentTime)
  await page.waitForFunction(t=>players[0].currentTime>t,t)
  await click('play')
  await paused()
  await page.waitForFunction(()=>gains[1].gain.value>.98)
  await page.keyboard.press('p')
  await click('surrender')
  await click('abandon')
  await click('home')
  await playing()
  assert.ok(await page.evaluate(t=>players[0].currentTime>=t,t))
  // The retired 2.4 speaker preference must not silence gameplay.
  await page.evaluate(()=>localStorage.setItem('vb1.settings',JSON.stringify({muted:true,volume:44,scoreVolume:75})))
  await page.reload({waitUntil:'networkidle'})
  await click('slot2')
  assert.equal((await saved()).scoreMuted,true)
  assert.equal((await saved()).muted,false)
  assert.equal(await page.evaluate(()=>players.length),0)
  await click('sound')
  await slider.press('End')
  await playing()
  await click('settings')
  assert.ok(await page.locator('#scoreMuted').isChecked())
  await click('back')
  await click('play')
  // The long score is decoded on its own silent gain while the master
  // remains at the user's chosen level. Skip the intro and fire the pistol.
  await page.waitForFunction(()=>cues.some(c=>c.buffer?.duration>4))
  assert.ok(await page.evaluate(()=>Math.abs(gains[0].gain.value-.44)<.001&&gains[1].gain.value===0))
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>!document.querySelector('#hud').classList.contains('cinema'))
  // Weapon cooldown advances by at most 50 ms per frame on software WebGL.
  await page.waitForFunction(()=>document.pointerLockElement!==null)
  await page.evaluate(async()=>{
    const start=performance.now()
    for(let i=0;i<6||performance.now()-start<300;i++)await new Promise(requestAnimationFrame)
  })
  await page.mouse.click(640,360)
  await page.waitForFunction(()=>cues.some(c=>Math.abs(c.buffer?.duration-.4)<.001))
  await page.keyboard.press('p')
  await click('surrender')
  await click('abandon')
  await click('home')
  await playing()
  await click('settings')
  await page.locator('#scoreMuted').uncheck()
  await click('back')
  await click('sound')
  await slider.press('Home')
  await paused()
  // Once a score source has ended, browsers may suspend the gain node's
  // automation until it next receives a signal. Verify during a new cue.
  await click('slots')
  await click('slot3')
  await click('play')
  await page.waitForFunction(()=>gains[1].gain.value>.74,null,{timeout:10000})
  await page.keyboard.press('p')
  await click('save')
  assert.equal((await saved()).volume,44)
  assert.equal((await saved()).scoreVolume,75)
  await page.reload({waitUntil:'networkidle'})
  await click('slot3')
  assert.equal((await saved()).scoreMuted,false)
  assert.equal((await saved()).menuVolume,0)
  assert.equal(await page.evaluate(()=>players.length),0)
  for(const [legacy,muted] of [[{menuPaused:true},false],[{musicMuted:true},true]]){
    await page.evaluate(p=>localStorage.setItem('vb1.settings',JSON.stringify(p)),legacy)
    await page.reload({waitUntil:'networkidle'})
    await click('slot1')
    assert.equal((await saved()).menuVolume,0)
    assert.equal((await saved()).scoreMuted,muted)
    assert.equal(await page.evaluate(()=>players.length),0)
  }
  for(const [width,height] of [[320,568],[844,390],[1280,720]]){
    await page.setViewportSize({width,height})
    await click('sound')
    const box=await page.locator('#menuAudio').boundingBox()
    const button=await speaker.boundingBox()
    assert.ok(box.x>=0&&box.x+box.width<=width&&box.y>=button.y+button.height&&box.y+box.height<=height)
    await click('sound')
  }
  assert.deepEqual(errors,[])
  console.log('Menu speaker, independent gameplay music, looping, settings and migration OK')
}finally{await browser.close()}
