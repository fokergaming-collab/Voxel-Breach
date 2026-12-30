import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Keep the lens, light direction, stage geometry and shadow paths identical
// to gameplay. Freeze between ticks to examine the magazine drop and sills.
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:2560,height:1272}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const source=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:source+'\nwindow.driver={get game(){return game},input};\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.argv[2]||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  assert.deepEqual(errors,[])
  await page.locator('[data-action="play"]').click()
  await page.evaluate(()=>{
    const {game:g,input}=driver
    g.seed=9831
    g.prefs.shadows=true
    g.load()
    g.update(12,input)
    g.enemies.update=()=>{}
    g.time=10
    g.update(.35,input)
    for(const node of document.querySelectorAll('#intro,#transition'))node.hidden=true
  })
  const shot=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:98})
  for(const [gun,progress,mobile] of [['pistol',.38],['pistol',.69],['minigun',.4],['revolver',.48],['pistol',.38,true]]){
    if(mobile)await page.setViewportSize({width:390,height:844})
    await page.evaluate(([gun,reload])=>{
      const {game:g,input}=driver
      g.resize()
      g.run.inventory=[{id:gun,rarity:0}]
      g.equip(0)
      g.item.ammo=g.gun.mag-1
      g.reload()
      g.update(g.gun.reload*reload,input)
      for(const id of ['gun','ammo','reload'])
        document.getElementById(id).getAnimations({subtree:true}).forEach(a=>a.finish())
    },[gun,progress])
    assert.ok(await page.locator('#reload').isVisible())
    await shot('reload-'+gun+'-'+Math.round(progress*100)+(mobile?'-mobile':''))
  }
  await page.setViewportSize({width:2048,height:1016})
  await page.evaluate(()=>{
    const {game:g}=driver
    g.resize()
    g.hands.visible=false
    document.getElementById('hud').hidden=true
    const [main]=g.arena.obstacles
    const low=g.arena.obstacles.find(o=>!o.kind&&o.w>o.d&&o.h>3&&o.h<4)
    window.study={
      kilim:[main.x-main.w/2-1.08,1.66,main.z-.13,main.x-main.w/2,1.72,main.z],
      sill:[low.x-.55,1.06,low.z-low.d/2-.62,low.x-(low.w-.58)/4,1.05,low.z-low.d/2],
      windows:[low.x,1.65,low.z-low.d/2-1.88,low.x,1.4,low.z-low.d/2],
      corner:[main.x+(main.w-.25)/4-.46,1.65,main.z-main.d/2-1.42,main.x+(main.w-.25)/4-.56,3.14,main.z-main.d/2]
    }
  })
  for(const name of ['kilim','sill','windows','corner']){
    await page.evaluate(name=>{
      const {game:g}=driver
      const [x,y,z,tx,ty,tz]=study[name]
      g.camera.position.set(x,y,z)
      g.camera.lookAt(tx,ty,tz)
      g.draw()
      if(name==='kilim'){
        // Inspect the top two rows spanning the gold joint. Even a
        // one-pixel seam exposes the much darker cloth through the gap.
        const canvas=g.render.domElement
        const gl=g.render.getContext()
        const x=Math.floor(canvas.width*.49),height=Math.floor(canvas.height*.16)
        const pixels=new Uint8Array(4*height)
        gl.readPixels(x,Math.floor(canvas.height*.64),1,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const values=pixels.filter((_,i)=>i%4===1)
        if(Math.max(...values)-Math.min(...values)>4)throw Error('Visible gold seam')
      }
    },name)
    await shot(name)
  }
  assert.deepEqual(errors,[])
  console.log('Reload animation and close-range geometry rendered without WebGL errors.')
}finally{await browser.close()}
