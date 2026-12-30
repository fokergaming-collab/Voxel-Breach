import {chromium} from 'playwright'
import {mkdir, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Deterministic contact sheets, with the game's lighting and hand lens.
const url=process.argv[2] || 'http://127.0.0.1:5187/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  await page.route('**/src/main.js*',route=>route.fulfill({contentType:'text/javascript',body:''}))
  await page.route('**/src/weapons.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nexport { THREE }\n'})
  })
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(url,{waitUntil:'networkidle'})
  await page.evaluate(async()=>{
    const {WEAPONS,createViewmodel,createWeaponModel,THREE:T}=await import('/src/weapons.js')
    const {lighting}=await import('/src/objects.js')
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,16/9,.01,10)
    scene.background=new T.Color(0x9eb5cd)
    lighting(scene)
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(960,540)
    const vm=createViewmodel(scene)
    window.sheet=mode=>{
      const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
      const close=mode!=='models'
      const columns=5,width=close?364:332,height=close?244:165
      sheet.width=columns*width
      sheet.height=Math.ceil(WEAPONS.length/columns)*height
      ctx.font='bold 14px sans-serif'
      WEAPONS.forEach((gun,index)=>{
        const x=index%columns*width,y=Math.floor(index/columns)*height
        let model
        if(close){
          const mods=mode==='mod'?{grip:2,scope:3,barrel:2,mag:3}:{}
          vm.equip(gun.id,3,mods)
          vm.update(.48,{aim:mode==='ads'||mode==='mod'?1:0,reload:mode==='reload'?.69:0})
        }else{
          model=createWeaponModel(gun.id,3)
          model.rotation.set(.24,-1.34,.04)
          model.position.z=-.76
          scene.add(model)
        }
        renderer.render(scene,camera)
        if(close)ctx.drawImage(renderer.domElement,mode==='hip'||mode==='reload'?384:192,156,576,384,x,y,width-1,height-1)
        else ctx.drawImage(renderer.domElement,0,30,960,480,x,y,width-1,height-1)
        ctx.fillStyle='#15233e'
        ctx.fillText(gun.name,x+6,y+17)
        if(close)vm.dispose()
        else{
          model.removeFromParent()
          model.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
        }
        if(scene.children.length!==2)throw Error('Leftover mesh after '+gun.id)
      })
      return sheet.toDataURL('image/jpeg',.92)
    }
  })
  for(const mode of ['models','hip','ads','mod','reload']){
    const result=await page.evaluate(mode=>window.sheet(mode),mode)
    await writeFile('test-results/arsenal-'+mode+'.jpg',Buffer.from(result.split(',')[1],'base64'))
  }
  await page.unrouteAll()
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const src=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:src+'\nwindow.driver={get game(){return game},input,WEAPONS}\n'})
  })
  await page.reload({waitUntil:'networkidle'})
  await page.locator('[data-action="slot1"]').click()
  await page.locator('[data-action="settings"]').click()
  await page.locator('#scoreMuted').check()
  await page.locator('[data-action="back"]:visible').first().click()
  await page.locator('[data-action="play"]').click()
  await page.waitForFunction(()=>document.pointerLockElement)
  await page.evaluate(()=>{
    const {game:g,WEAPONS,input}=driver
    g.seed=9831
    g.run.stage=2
    g.load()
    g.enemies.update=()=>{}
    g.run.inventory=WEAPONS.map((w,i)=>({id:w.id,rarity:i?3:0,ammo:w.mag}))
    const draw=g.draw.bind(g)
    window.advance=()=>{
      g.draw=()=>{}
      for(let i=0;i<30;i++)g.update(.02,input)
      g.draw=draw
      g.draw()
      document.querySelector('#intro').getAnimations().forEach(a=>a.finish())
    }
    window.equip=(id,rank=0)=>{
      for (const key of Object.keys(g.run.mods))g.run.mods[key]=rank
      g.equip(WEAPONS.findIndex(w=>w.id===id))
      advance()
      document.getElementById('gun').getAnimations().forEach(a=>a.finish())
    }
  })
  for(const [id,rank] of [['pistol',0],['echo',2],['harpoon',3],['thunder',0],['nova',3],['samum',0],['mantis',0],['anvil',0],['frost',1],['shuriken',0],['eclipse',3],['tesla',0],['mortar',1],['saw',2],['vortex',3]]){
    await page.evaluate(([id,rank])=>equip(id,rank),[id,rank])
    await page.screenshot({path:'test-results/weapon-'+id+'.jpg',quality:94})
    await page.mouse.down({button:'right'})
    await page.evaluate(()=>advance())
    assert.ok(await page.evaluate(()=>driver.game.aim>.999))
    await page.screenshot({path:'test-results/weapon-'+id+'-ads.jpg',quality:94})
    await page.mouse.up({button:'right'})
  }
  for(const [width,height,id] of [[390,844,'pistol'],[390,844,'eclipse'],[1024,768,'harpoon'],[1720,720,'shuriken']]){
    await page.setViewportSize({width,height})
    await page.evaluate(id=>{driver.game.resize();equip(id,id==='pistol'?0:3)},id)
    await page.screenshot({path:'test-results/weapon-'+id+'-'+width+'.jpg',quality:94})
  }
  await page.evaluate(()=>{
    const {game:g,WEAPONS,input}=driver
    // Keep targets alive while exercising all projectile paths and effects.
    g.enemies.shoot=()=>null
    for (const w of WEAPONS){
      equip(w.id,1)
      const ammo=g.item.ammo
      input.tap=true
      g.update(.04,input)
      if(g.item.ammo!==ammo-1||!g.hands.getObjectByName('Rozbłysk').visible)
        throw Error('Shot failed for '+w.name)
    }
  })
  assert.deepEqual(errors,[])
  console.log('All weapon previews, hip fire, iron sights, upgrades and reloads rendered cleanly')
}finally{
  await browser.close()
}
