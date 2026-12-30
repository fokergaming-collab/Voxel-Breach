import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const src=(await response.text()).replaceAll('requestAnimationFrame(loop)','')
    await route.fulfill({response,body:src+'\nwindow.driver={get game(){return game},input,pause,resume};\n'})
  })
  await page.addInitScript(()=>localStorage.setItem('vb1.settings',JSON.stringify({menuVolume:0,scoreMuted:true})))
  await page.addInitScript(()=>sessionStorage.setItem('vb1.offline','1'))
  await page.goto(process.env.VB_URL||'http://127.0.0.1:5187/',{waitUntil:'networkidle'})
  for(const name of ['slot1','play'])await page.locator('[data-action="'+name+'"]').tap()
  await page.evaluate(async()=>{
    const {game:g,input}=driver
    const {display}=await import('/src/hud.js')
    window.captures=0
    const render=g.render.render.bind(g.render)
    g.render.render=(scene,camera)=>{
      if(camera.isOrthographicCamera&&scene.name==='Arena')captures++
      render(scene,camera)
    }
    window.refresh=()=>display(g,input)
    window.visit=stage=>{
      g.run.stage=stage
      g.seed=9831
      g.load()
      if(g.transition)g.update(6,input)
      refresh()
    }
    window.hasCross=()=>{
      const map=document.getElementById('map')
      const rgba=map.getContext('2d').getImageData(0,0,map.width,map.height).data
      for(let i=0;i<rgba.length;i+=4){
        if(rgba[i]===0x35&&rgba[i+1]===0xff&&rgba[i+2]===0x86)return true
      }
      return false
    }
    visit(1)
    await document.fonts.ready
  })
  const shot=name=>page.screenshot({path:'test-results/radar-'+name+'.png'})
  const key=()=>page.evaluate(()=>[
    document.getElementById('radarKey').dataset.goal,
    document.getElementById('medCount').textContent,hasCross()
  ])
  assert.deepEqual(await key(),['terrain','0',false])
  await page.evaluate(()=>{
    const g=driver.game
    g.health.spawn({position:g.pos.clone().set(0,0,g.pos.z-9),aimHeight:1},0)
    refresh()
  })
  assert.deepEqual(await key(),['terrain','1',true])
  for(const [width,height] of [[1280,720],[915,393],[844,390],[800,360],[568,320],[320,568],[390,844]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{driver.game.resize();refresh();driver.game.draw()})
    await shot(width)
    const issues=await page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const k=box('#radarKey')
      const problems=[]
      if(k.left<0||k.right>innerWidth||k.bottom>innerHeight)problems.push('clipped')
      for(const selector of ['.touch-top','#jump','#experience','#boss','.key-pickup','#map']){
        const b=box(selector)
        if(selector==='.key-pickup'){
          if(b.right>k.right||b.left<box('#radarKey .key-terrain').right)problems.push('overlap in key')
        }else if(k.left<b.right&&k.right>b.left&&k.top<b.bottom&&k.bottom>b.top)problems.push(selector)
      }
      return problems
    })
    assert.deepEqual(issues,[],'Key layout at '+width+'px: '+issues)
  }
  await page.evaluate(()=>driver.pause())
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.pauseBoard')).opacity==='1')
  await shot('pause')
  assert.equal(await page.locator('#pauseKey canvas').count(),4)
  assert.ok(await page.locator('#pauseKey canvas').evaluateAll(nodes=>nodes.every(c=>c.getContext('2d').getImageData(18,18,1,1).data[3])))
  await page.evaluate(()=>{
    driver.resume()
    const g=driver.game
    g.health.items[0].taken=.001
    g.clear=true
    g.drop={}
    refresh()
  })
  assert.deepEqual(await key(),['chest','0',false])
  await shot('chest')
  await page.evaluate(()=>{driver.game.drop=null;refresh()})
  assert.deepEqual(await key(),['portal','0',false])
  assert.equal(await page.evaluate(()=>captures),1,'No overhead redraw when moving, resizing or pausing')
  const landmarks=new Set()
  for(const n of [1,11,21,31,41,51,61,71,81,91]){
    const {icon,colors,restored}=await page.evaluate(n=>{
      visit(n)
      const map=document.getElementById('map')
      const data=map.getContext('2d').getImageData(32,32,288,320).data
      return {
        icon:document.querySelector('#radarKey .key-terrain canvas').toDataURL(),
        colors:new Set(new Uint32Array(data.buffer)).size,
        restored:driver.game.render.getRenderTarget()===null,
      }
    },n)
    landmarks.add(icon)
    assert.ok(colors>1000,'Detailed overhead terrain on level '+n)
    assert.ok(restored,'Return to player render target')
    assert.deepEqual(await key(),['terrain','0',false])
  }
  assert.equal(landmarks.size,10)
  assert.equal(await page.evaluate(()=>captures),11)
  assert.deepEqual(errors,[])
  console.log('Radar icons, pickup counts, objectives, pause key and mobile layouts OK')
}finally{await browser.close()}
