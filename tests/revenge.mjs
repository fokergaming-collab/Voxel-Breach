import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1152,height:648}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
const shot=name=>page.screenshot({path:'test-results/revenge-'+name+'.jpg',quality:92})
const click=a=>page.locator('[data-action="'+a+'"]:visible').first().click({timeout:8000})
try{
  await mkdir('test-results',{recursive:true})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replace('function loop(t){','function loop(t){if(window.manual)return;')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game}, get state(){return state},input,activate};\n'})
  })
  await page.addInitScript(()=>{
    window.manual=true
    localStorage.setItem('vb1.stats',JSON.stringify({classes:['assassin'],selectedClass:'assassin'}))
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await click('slot1')
  await click('play')
  const result=await page.evaluate(()=>{
    const {game:g,input}=driver
    g.transition.skipped=true
    g.update(.04,input)
    const e=g.enemies.list[0]
    e.position.set(g.pos.x,0,g.pos.z-4)
    e.timer=0
    g.run.hp=1
    g.useAbility()
    const draw=g.draw
    g.draw=()=>{}
    for(let i=0;i<100;i++)g.update(.04,input)
    const hidden=g.run.hp>0&&e.attack===''&&g.run.ability.left>0
    for(let i=0;i<100&&driver.state==='playing';i++)g.update(.04,input)
    g.draw=draw
    return {hidden,state:driver.state,key:g.lastKiller?.key}
  })
  assert.deepEqual(result,{hidden:true,state:'dead',key:'sentry'})
  await page.waitForTimeout(300)
  await shot('loss')
  await click('play')
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.transition.skipped=true
    g.update(.04,input)
    g.advance()
    const e=g.boss
    e.position.set(g.pos.x,0,g.pos.z-7)
    e.model.rotation.y=0
    e.timer=0
    g.update(.04,input)
    for(const animation of document.querySelector('.vendetta-banner').getAnimations({subtree:true})){
      animation.currentTime=780
      animation.pause()
    }
  })
  await page.waitForTimeout(450)
  await shot('duel')
  assert.match(await page.locator('.vendetta-banner').innerText(),/250/)
  for(const [width,height] of [[844,390],[390,844],[1152,648]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>driver.game.update(.04,driver.input))
    if(width!==1152)await shot('duel-'+width)
  }
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.enemies.injure(g.boss,g.pos,g.boss.position,10000,false,g.run)
    g.update(.04,input)
  })
  await page.waitForTimeout(300)
  await shot('reward')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('vb1.revenge')).balance),250)
  assert.deepEqual(errors,[])
  console.log('Revenge, stealth, replay and bounty verified')
}finally{
  await browser.close()
}
