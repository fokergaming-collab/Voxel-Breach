import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    window.players=[]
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
  assert.equal(await page.locator('footer small').textContent(),'V 2.3.0')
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
  const t=await page.evaluate(()=>players[0].currentTime)
  await click('sound')
  await page.waitForFunction(t=>players[0].currentTime>t,t)
  await click('play')
  await paused()
  await page.keyboard.press('p')
  await click('leave')
  await playing()
  assert.ok(await page.evaluate(t=>players[0].currentTime>=t,t))
  assert.deepEqual(errors,[])
  console.log('2.3.0 menu music, loop, meter, saved settings, mute, combat and return OK')
}finally{await browser.close()}
