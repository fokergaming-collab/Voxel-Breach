// End-to-end smoke against a built site, without modifying campaign progress.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {vaultSounds} from '../src/vaultSounds.js'
import {WEAPONS} from '../src/arsenal.js'
import {rarityIndex} from '../src/rarity.js'

const url=process.argv[2]||'http://127.0.0.1:4173/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.addInitScript(()=>{
    window.clips=[]
    window.AudioContext=class extends AudioContext {
      createBufferSource(){
        const node=super.createBufferSource(),start=node.start.bind(node)
        node.start=(...args)=>{
          if(node.buffer)clips.push(Math.round(node.buffer.duration*1000))
          start(...args)
        }
        return node
      }
    }
  })
  const click=a=>page.click('[data-action="'+a+'"]')
  const admin=a=>page.click('[data-admin="'+a+'"]')
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(url,{waitUntil:'networkidle'})
  await click('slot1')
  assert.equal(await page.locator('footer small').textContent(),'V 3.0.2')
  const wav=await page.request.get(new URL('/audio/vault.wav',url).href)
  assert.ok(wav.ok()&&(await wav.body()).equals(await readFile('public/audio/vault.wav')))
  await click('skills')
  assert.equal(await page.locator('[data-node]').count(),60)
  await click('back')
  await click('arsenal')
  assert.equal(await page.locator('.catalog button').count(),46)
  assert.equal(await page.locator('#weaponSort').inputValue(),'rarity')
  assert.equal(await page.locator('.audition,[data-action=showcase]').count(),0)
  await click('back')
  await click('play')
  await page.waitForSelector('#hud:visible')
  assert.equal(await page.locator('#pauseHint').count(),0)
  await page.keyboard.press('F7')
  await admin('preview')
  for(const [tier,id] of ['rook','jackal','talon','phantom','dragon','quasar','judgement'].entries()){
    const index=WEAPONS.findIndex(w=>w.id===id)
    await page.click('[data-gun="'+index+'"]')
    await page.evaluate(()=>clips.length=0)
    await admin('showcase')
    await page.waitForSelector('.reel-track')
    let crossings
    if(tier!==6)await page.keyboard.press('Space')
    else{
      const data=await page.locator('.reel-track').evaluate(el=>[el.children.length-9,el.getAnimations()[0].effect.getTiming().duration])
      assert.ok(data[0]>=127&&data[0]<=130)
      crossings=data[0]
      assert.equal(data[1],6000)
      await page.waitForSelector('.reel.locked')
      assert.equal(await page.locator('.focus .drop-chance').textContent(),rarityIndex(id))
    }
    await page.waitForSelector('.prize-fx')
    assert.equal(await page.locator('.drop-medal svg').count(),tier+1)
    assert.equal(await page.locator('.drop-odds strong').textContent(),rarityIndex(id))
    const clips=await page.evaluate(()=>window.clips)
    assert.ok(clips.includes(vaultSounds['prize:'+tier]),id+' missing reward sound')
    if(tier===6){
      for(const key of ['reel','reelDrive','reelCharge','tick','tickAlt','lockIn'])assert.ok(clips.includes(vaultSounds[key]),key)
      assert.equal(clips.filter(ms=>ms===vaultSounds.tick||ms===vaultSounds.tickAlt).length,crossings)
    }
    await page.waitForTimeout(tier<4?700:1220)
    await page.screenshot({path:'test-results/prize-'+(tier+1)+'.jpg',quality:90})
    await click('catalog')
    assert.equal(await page.locator('.prize-fx').count(),0)
    console.log(id,rarityIndex(id),clips.at(-1)+' ms')
  }
  await admin('warp')
  await page.click('[data-chapter="0"]')
  await admin('chest')
  await admin('confirm')
  await page.keyboard.press('KeyE')
  await page.waitForSelector('.reel')
  await page.waitForSelector('.drop-panel')
  await page.keyboard.press('KeyE')
  await page.waitForSelector('.drop-panel',{state:'detached'})
  assert.deepEqual(errors,[])
  console.log('3.0.2 OK',url)
}finally{await browser.close()}
