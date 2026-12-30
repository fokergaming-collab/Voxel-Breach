import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Shoot at the recessed side wall on a real arena through Game.shoot.
// Leave both the camera and the gun visible to catch offsets in first person.
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game},input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  await page.locator('[data-action="play"]').click()
  const shot=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:96})
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.seed=9831
    g.load()
    g.update(6,input)
    g.enemies.update=()=>{}
    g.update(.3,input)
    g.camera.rotation.x=.39
    g.draw()
  })
  await shot('sky')
  const result=await page.evaluate(()=>{
    const {game:g,input}=driver
    const o=g.arena.obstacles[0]
    g.pos.set(o.x+.3,1.65,o.z-o.d/2-1.1)
    g.yaw=Math.PI
    for(const [a,b] of [[.25,.04],[.18,.18],[.05,-.13],[-.12,.09],[-.3,-.08]]){
      g.yaw=Math.PI+a
      g.pitch=b
      input.tap=true
      g.update(.3,input)
    }
    g.yaw=Math.PI
    g.pitch=0
    g.update(.04,input)
    g.traces.update(180)
    g.draw()
    const root=g.world.getObjectByName('Przestrzeliny')
    const m=root.children[0]
    return {visible:root.visible,count:m?.count,
      offset:m?o.z-o.d/2-m.instanceMatrix.array[14]:null,
      fading:g.world.getObjectByName('Efekty strzałów').visible}
  })
  await shot('impacts')
  assert.equal(result.fading,false)
  assert.equal(result.count,5)
  assert.ok(result.visible&&Math.abs(result.offset+.073)<.002,JSON.stringify(result))
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.pos.x-=1
    g.yaw=Math.PI+.6
    g.update(.05,input)
  })
  await shot('impacts-side')
  const after=await page.evaluate(()=>{
    const g=driver.game,root=g.world.getObjectByName('Przestrzeliny')
    g.clear=true
    g.objects.clear()
    const kept=root.children[0].count
    g.pos.set(g.arena.exit.x,1.65,g.arena.exit.z+2)
    g.interact()
    return {kept,stage:g.run.stage,detached:!root.parent,fresh:g.world.getObjectByName('Przestrzeliny').children.length}
  })
  assert.deepEqual(after,{kept:5,stage:2,detached:true,fresh:0})
  assert.deepEqual(errors,[])
  console.log('Impacts on actual geometry persist until portal',result,after)
}finally{await browser.close()}
