import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

// Drive the actual FPS loop in a fixed arena. Capture the first volley
// before it expires instead of racing the browser's real-time animation.
const url=process.argv[2]||'http://127.0.0.1:5187/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const src=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:src+'\nwindow.driver={get game(){return game},input,WEAPONS}\n'})
  })
  await page.addInitScript(()=>localStorage.setItem('vb1.settings',JSON.stringify({menuVolume:0,scoreMuted:true})))
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(url,{waitUntil:'networkidle'})
  for(const a of ['slot1','play'])await page.locator('[data-action="'+a+'"]').first().click()
  await page.waitForFunction(()=>window.driver.game?.run)
  await page.evaluate(async()=>{
    const {game:g,WEAPONS,input}=driver
    const {weaponRarity}=await import('/src/rarity.js')
    g.seed=9831
    g.run.stage=2
    g.load(true)
    g.run.inventory=WEAPONS.map(w=>({id:w.id,rarity:weaponRarity(w.id),ammo:w.mag}))
    g.run.mods={barrel:2,grip:2,mag:2,scope:2}
    g.enemies.update=()=>{}
    const draw=g.draw.bind(g)
    g.draw=()=>{}
    window.advance=n=>{for(let i=0;i<n;i++)g.update(1/60,input);draw()}
    window.setupGun=id=>{
      g.equip(WEAPONS.findIndex(w=>w.id===id))
      g.pos.set(0,1.65,g.arena.spawn.z)
      const [a,b,c]=g.enemies.list
      for(const [i,e] of [a,b,c].entries()){
        e.hp=e.maxHp=5000
        e.position.x=[0,2.1,-2][i]
        e.position.z=g.pos.z-[10,11,12][i]
        e.shadow.position.set(e.position.x,.022,e.position.z)
      }
      // The launcher adds upward velocity. Account for the arc when targeting
      // a short enemy so random spread cannot carry the grenade over its head.
      const t=10/31,rise=id==='mortar'?3.8*t-8*t*t:0
      g.pitch=Math.atan2(a.position.y+a.aimHeight-g.pos.y-rise,10)
      advance(40)
      g.shoot()
    }
  })
  for(const [id,n] of [['tesla',2],['mortar',22],['saw',11],['vortex',25],
    ['quasar',3],['seraph',3],['judgement',4]]){
    await page.evaluate(([id,n])=>{setupGun(id);advance(n)},[id,n])
    await page.screenshot({path:'test-results/launcher-'+id+'.jpg',quality:92,animations:'disabled'})
    const hp=await page.evaluate(()=>{
      advance(140)
      return driver.game.enemies.list.map(e=>e.hp)
    })
    assert.ok(hp[0]<5000,id+' did not hit intended target '+hp)
    if(id!=='saw')assert.ok(hp[1]<5000,id+' did not reach adjacent target '+hp)
    console.log(id,hp)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
