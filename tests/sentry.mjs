import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:1250,height:740}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const src=(await response.text()).replace('function loop(t){','function loop(t){if(window.manual)return;')
    await route.fulfill({response,body:src+'\nwindow.driver={get game(){return game},setClass,input};'})
  })
  await page.addInitScript(()=>localStorage.setItem('vb1.settings',JSON.stringify({flyovers:false})))
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.argv[2]??'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  for(const a of ['slot1','play'])await page.locator('[data-action="'+a+'"]:visible').first().click({timeout:8000})
  await page.waitForFunction(()=>driver.game?.time>.2,null,{timeout:16000})
  await page.evaluate(()=>{
    window.manual=true
    const {game:g,setClass,input}=driver
    const {x,z}=g.arena.spawn
    const enemy=g.enemies.list[0]
    enemy.hp=5000
    enemy.position.set(x+4,0,z-.7)
    window.pose=(id,repeat=false)=>{
      if(!repeat){
        g.pos.set(x,1.65,z)
        g.yaw=0
        g.pitch=id==='rift'?-.23:0
        setClass(g.run,id,true)
        g.applyWeapon()
        g.useAbility()
      }
      g.pos.set(x+1.89,1.65,z+.28)
      g.yaw=id==='rift'?.3:id==='medic'?.98:.692
      g.pitch=id==='medic'?-.41:-.205
      const step=()=>g.update(.02,input)
      if(repeat||id!=='engineer'){
        const draw=g.draw
        g.draw=()=>{}
        for(let i=0;i<13;i++)step()
        g.draw=draw
      }
      step()
      return g.run.ability.volley
    }
  })
  for(const [id,repeat] of [['engineer',false],['engineer',true],['medic',false],['rift',false]]){
    const volley=await page.evaluate(([id,repeat])=>window.pose(id,repeat),[id,repeat])
    if(id==='engineer')assert.equal(volley,repeat?2:1)
    await page.screenshot({path:'test-results/ability-'+id+(repeat?'-2':'')+'.jpg',quality:94})
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
