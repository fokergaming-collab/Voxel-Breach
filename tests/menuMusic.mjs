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
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  assert.equal(await page.evaluate(()=>players.length),0)
  await page.keyboard.press('1')
  await playing()
  assert.equal(await page.locator('footer small').textContent(),'V 2.7.0')
  assert.ok(await page.evaluate(()=>players[0].loop&&Math.abs(players[0].duration-96)<.05))
  await page.waitForFunction(()=>[...document.querySelectorAll('.meter i')].some(i=>i.style.transform&&i.style.transform!=='scaleY(0.12)'))
  await page.evaluate(()=>{players[0].currentTime=95.7})
  await page.waitForFunction(()=>players[0].currentTime<2&&!players[0].paused)
  await click('music')
  await paused()
  await page.reload({waitUntil:'networkidle'})
  await click('slot1')
  assert.equal(await page.evaluate(()=>players.length),0)
  await click('music')
  await playing()
  await click('settings')
  await page.locator('#menuVolume').press('ArrowLeft')
  await page.locator('#scoreVolume').press('End')
  await page.locator('#scoreVolume').press('ArrowLeft')
  assert.deepEqual(await page.evaluate(()=>{
    const prefs=JSON.parse(localStorage.getItem('vb1.settings'))
    return [prefs.menuVolume,prefs.scoreVolume,prefs.volume]
  }),[64,99,62])
  await click('back')
  await click('sound')
  await paused()
  await page.waitForFunction(()=>gains[0].gain.value>.6&&gains[1].gain.value<.001)
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vb1.settings')))
  assert.equal((await saved()).musicMuted,true)
  assert.equal((await saved()).menuPaused,false)
  assert.equal((await saved()).muted,false)
  assert.equal(await page.locator('[data-action="sound"]').getAttribute('aria-label'),'Włącz muzykę')
  const t=await page.evaluate(()=>players[0].currentTime)
  await click('sound')
  await page.waitForFunction(t=>players[0].currentTime>t,t)
  await page.waitForFunction(()=>gains[1].gain.value>.98)
  await click('play')
  await paused()
  await page.keyboard.press('p')
  await click('leave')
  await playing()
  assert.ok(await page.evaluate(t=>players[0].currentTime>=t,t))
  // The retired 2.4 speaker preference must not silence gameplay.
  await page.evaluate(()=>localStorage.setItem('vb1.settings',JSON.stringify({muted:true,volume:44,scoreVolume:75})))
  await page.reload({waitUntil:'networkidle'})
  await click('slot2')
  assert.equal((await saved()).musicMuted,true)
  assert.equal((await saved()).muted,false)
  assert.equal(await page.evaluate(()=>players.length),0)
  await click('settings')
  assert.ok(await page.locator('#musicMuted').isChecked())
  await click('back')
  await click('play')
  // The long score is decoded on its own silent gain while the master
  // remains at the user's chosen level. Skip the intro and fire the pistol.
  await page.waitForFunction(()=>cues.some(c=>c.buffer?.duration>4))
  assert.ok(await page.evaluate(()=>Math.abs(gains[0].gain.value-.44)<.001&&gains[1].gain.value===0))
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>!document.querySelector('#hud').classList.contains('cinema'))
  await page.waitForTimeout(500)
  await page.mouse.click(640,360)
  await page.waitForFunction(()=>cues.some(c=>Math.abs(c.buffer?.duration-.4)<.001))
  await page.keyboard.press('p')
  await click('leave')
  await click('sound')
  await playing()
  // Once a score source has ended, browsers may suspend the gain node's
  // automation until it next receives a signal. Verify during a new cue.
  await click('slots')
  await click('slot3')
  await click('play')
  await page.waitForFunction(()=>gains[1].gain.value>.74,null,{timeout:10000})
  await page.keyboard.press('p')
  await click('leave')
  assert.equal((await saved()).volume,44)
  assert.equal((await saved()).scoreVolume,75)
  await click('sound')
  await page.reload({waitUntil:'networkidle'})
  await click('slot3')
  assert.equal((await saved()).musicMuted,true)
  assert.equal(await page.evaluate(()=>players.length),0)
  assert.deepEqual(errors,[])
  console.log('2.7.0 music, loop, meter, settings, migration and music-only mute during combat OK')
}finally{await browser.close()}
